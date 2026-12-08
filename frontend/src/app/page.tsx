"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import styles from "./page.module.css";
import ProductCard from "@/components/ProductCard/ProductCard";
import {
  apiRequest,
  type CatalogProduct,
  type PaginatedProducts,
  type CategorySummary,
  type FilterOptions
} from "@/services/api";
import { formatarPreco } from "@/utils/formatarPreco";

type Sugestao = Pick<CatalogProduct, "_id" | "title">;

//Quantidade fixa de produtos por página.
const TAMANHO_PAGINA = 24;

const filtrosIniciais = {
  categoria: "",
  marca: "",
  precoMinimo: null as number | null,
  precoMaximo: null as number | null,
  ordem: "",
  busca: ""
};

export default function Catalogo() {
  // ==============================================
  // PRODUTOS E PAGINAÇÃO
  // ==============================================

  const [produtos, setProdutos] = useState<CatalogProduct[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [pagina, setPagina] = useState(1);
  const [totalResultados, setTotalResultados] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(0);

  // ==============================================
  // CATEGORIAS E FILTROS
  // ==============================================

  const [categorias, setCategorias] = useState<CategorySummary[]>([]);
  const [erroCategorias, setErroCategorias] = useState<string | null>(null);

  const [marcas, setMarcas] = useState<string[]>([]);
  const [erroFiltros, setErroFiltros] = useState<string | null>(null);

  const [precoMaximoDoCatalogo, setPrecoMaximoDoCatalogo] = useState(0);

  const [filtros, setFiltros] = useState(filtrosIniciais);

  const {
    categoria,
    marca,
    precoMinimo,
    precoMaximo,
    ordem,
    busca
  } = filtros;

  const termo = busca.trim();

  // ==============================================
  // SUGESTÕES DE PESQUISA
  // ==============================================

  const [sugestoesAbertas, setSugestoesAbertas] = useState(false);
  const [indiceSugestao, setIndiceSugestao] = useState(-1);

  const [respostaSugestoes, setRespostaSugestoes] = useState<{
    consulta: string;
    itens: Sugestao[];
  } | null>(null);

  // ==============================================
  // PARÂMETROS DOS FILTROS
  // ==============================================

  const parametros = new URLSearchParams();

  if (categoria) {
    parametros.set("category", categoria);
  }

  if (marca) {
    parametros.set("brand", marca);
  }

  if (precoMinimo !== null) {
    parametros.set("minPrice", String(precoMinimo));
  }

  if (precoMaximo !== null) {
    parametros.set("maxPrice", String(precoMaximo));
  }

  if (termo) {
    parametros.set("search", termo);
  }

  const consulta = parametros.toString();

  const sugestoes =
    sugestoesAbertas &&
    termo.length >= 3 &&
    respostaSugestoes?.consulta === consulta
      ? respostaSugestoes.itens
      : [];

  // ==============================================
  // CARREGAR CATEGORIAS
  // ==============================================

  useEffect(() => {
    async function carregarCategorias() {
      try {
        const resposta = await apiRequest<CategorySummary[]>(
          "/api/categories"
        );

        setCategorias(resposta);
      } catch {
        setErroCategorias(
          "Não foi possível carregar as categorias."
        );
      }
    }

    void carregarCategorias();
  }, []);

  // ==============================================
  // CARREGAR FILTROS DISPONÍVEIS
  // ==============================================

  useEffect(() => {
    async function carregarFiltros() {
      try {
        const resposta = await apiRequest<FilterOptions>(
          "/api/products/filters"
        );

        setMarcas(resposta.brands);
        setPrecoMaximoDoCatalogo(
          Math.ceil(resposta.maxPrice)
        );
      } catch {
        setErroFiltros(
          "Não foi possível carregar os filtros."
        );
      }
    }

    void carregarFiltros();
  }, []);

  // ==============================================
  // CARREGAR PRODUTOS COM PAGINAÇÃO
  // ==============================================

  useEffect(() => {
    const controller = new AbortController();

    async function carregarProdutos() {
      const parametros = new URLSearchParams(consulta);

      if (ordem) {
        parametros.set("priceOrder", ordem);
      }

      //Solicita somente a página atual.
      //O backend utiliza um limite fixo de 24 produtos.
      parametros.set("page", String(pagina));

      try {
        const resposta = await apiRequest<PaginatedProducts>(
          `/api/products?${parametros.toString()}`,
          { signal: controller.signal }
        );

        if (!controller.signal.aborted) {
          setProdutos(resposta.items);
          setTotalResultados(resposta.total);
          setTotalPaginas(resposta.totalPages);
          setErro(null);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setProdutos([]);
          setTotalResultados(0);
          setTotalPaginas(0);

          setErro(
            error instanceof Error
              ? error.message
              : "Não foi possível carregar os produtos."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setCarregando(false);
        }
      }
    }

    //Mantém o intervalo para evitar consultas excessivas enquanto o usuário digita.
    const espera = setTimeout(() => {
      void carregarProdutos();
    }, 250);

    return () => {
      clearTimeout(espera);
      controller.abort();
    };
  }, [consulta, ordem, pagina]);

  // ==============================================
  // CARREGAR SUGESTÕES DE PESQUISA
  // ==============================================

  useEffect(() => {
    if (!sugestoesAbertas || termo.length < 3) {
      return;
    }

    const controller = new AbortController();

    const espera = setTimeout(async () => {
      try {
        const itens = await apiRequest<Sugestao[]>(
          `/api/products/suggestions?${consulta}`,
          { signal: controller.signal }
        );

        if (!controller.signal.aborted) {
          setRespostaSugestoes({
            consulta,
            itens
          });

          setIndiceSugestao(-1);
        }
      } catch {
        if (!controller.signal.aborted) {
          setRespostaSugestoes(null);
        }
      }
    }, 250);

    return () => {
      clearTimeout(espera);
      controller.abort();
    };
  }, [consulta, sugestoesAbertas, termo.length]);

  // ==============================================
  // ATUALIZAR FILTROS
  // ==============================================

  function atualizarFiltros(
    alteracoes: Partial<typeof filtrosIniciais>
  ) {
    const novosFiltros = {
      ...filtros,
      ...alteracoes
    };

    if (
      novosFiltros.categoria !== categoria ||
      novosFiltros.marca !== marca ||
      novosFiltros.precoMinimo !== precoMinimo ||
      novosFiltros.precoMaximo !== precoMaximo ||
      novosFiltros.ordem !== ordem ||
      novosFiltros.busca.trim() !== termo
    ) {
      //Sempre volta para a primeira página quando os filtros forem modificados.
      setPagina(1);
      setCarregando(true);
      setErro(null);
    }

    setFiltros(novosFiltros);
  }

  // ==============================================
  // CONTROLE DAS SUGESTÕES
  // ==============================================

  function fecharSugestoes() {
    setSugestoesAbertas(false);
    setIndiceSugestao(-1);
    setRespostaSugestoes(null);
  }

  function selecionarSugestao(sugestao: Sugestao) {
    atualizarFiltros({
      busca: sugestao.title
    });

    fecharSugestoes();
  }

  function navegarSugestoes(
    evento: KeyboardEvent<HTMLInputElement>
  ) {
    if (
      evento.key === "Escape" &&
      sugestoesAbertas
    ) {
      evento.preventDefault();
      fecharSugestoes();
    }

    if (evento.key === "Enter") {
      const sugestao = sugestoes[indiceSugestao];

      if (sugestao) {
        evento.preventDefault();
        selecionarSugestao(sugestao);
      } else {
        fecharSugestoes();
      }
    }

    if (sugestoes.length === 0) {
      if (evento.key === "ArrowDown") {
        setSugestoesAbertas(true);
      }

      return;
    }

    if (evento.key === "ArrowDown") {
      evento.preventDefault();

      setIndiceSugestao(
        Math.min(
          indiceSugestao + 1,
          sugestoes.length - 1
        )
      );
    } else if (evento.key === "ArrowUp") {
      evento.preventDefault();

      setIndiceSugestao(
        Math.max(indiceSugestao - 1, -1)
      );
    }
  }

  // ==============================================
  // FILTRO POR PREÇO
  // ==============================================

  const minimoNaRegua = precoMinimo ?? 0;

  const maximoNaRegua =
    precoMaximo ?? precoMaximoDoCatalogo;

  function selecionarPrecoMinimo(valor: number) {
    const minimo = Math.min(
      valor,
      maximoNaRegua
    );

    atualizarFiltros({
      precoMinimo: minimo === 0 ? null : minimo
    });
  }

  function selecionarPrecoMaximo(valor: number) {
    const maximo = Math.max(
      valor,
      minimoNaRegua
    );

    atualizarFiltros({
      precoMaximo:
        maximo === precoMaximoDoCatalogo
          ? null
          : maximo
    });
  }

  // ==============================================
  // CONTAGEM TOTAL DO CATÁLOGO
  // ==============================================

  let totalDeProdutos = 0;

  for (const categoria of categorias) {
    totalDeProdutos += categoria.productCount;
  }

  // ==============================================
  // NAVEGAÇÃO ENTRE PÁGINAS
  // ==============================================

  function irParaPagina(novaPagina: number) {
    if (
      novaPagina < 1 ||
      novaPagina > totalPaginas ||
      novaPagina === pagina ||
      carregando
    ) {
      return;
    }

    setPagina(novaPagina);
    setCarregando(true);
    setErro(null);

    // Ao trocar de página, retorna ao início
    // da seção de resultados.
    document
      .getElementById("resultados-catalogo")
      ?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
  }

  //Exibe no máximo cinco botões numéricos de paginação por vez.
  const inicioPaginas = Math.max(
    1,
    Math.min(
      pagina - 2,
      totalPaginas - 4
    )
  );

  const paginasVisiveis = Array.from(
    {
      length: Math.min(5, totalPaginas)
    },
    (_, indice) => inicioPaginas + indice
  );

  //Intervalo de produtos exibidos na página atual.
  const primeiroProduto =
    totalResultados === 0
      ? 0
      : (pagina - 1) * TAMANHO_PAGINA + 1;

  const ultimoProduto = Math.min(
    pagina * TAMANHO_PAGINA,
    totalResultados
  );

  // ==============================================
  // INTERFACE DO CATÁLOGO
  // ==============================================

  return (
    <div>
      {/* ==========================================
          CAMPO DE PESQUISA
          ========================================== */}

      <div className={styles.busca}>
        <input
          type="search"
          role="combobox"
          aria-label="Buscar produtos e marcas"
          aria-autocomplete="list"
          aria-expanded={sugestoes.length > 0}
          aria-controls={
            sugestoes.length > 0
              ? "sugestoes-produtos"
              : undefined
          }
          aria-activedescendant={
            sugestoes[indiceSugestao]
              ? `sugestao-produto-${indiceSugestao}`
              : undefined
          }
          autoComplete="off"
          className="campoBusca"
          placeholder="Buscar produtos, marcas..."
          value={busca}
          onChange={(evento) => {
            atualizarFiltros({
              busca: evento.target.value
            });

            setSugestoesAbertas(true);
            setIndiceSugestao(-1);
          }}
          onFocus={() => setSugestoesAbertas(true)}
          onBlur={fecharSugestoes}
          onKeyDown={navegarSugestoes}
        />

        {sugestoes.length > 0 && (
          <ul
            id="sugestoes-produtos"
            role="listbox"
            aria-label="Sugestões de produtos"
            className={styles.sugestoes}
          >
            {sugestoes.map((sugestao, indice) => (
              <li
                key={sugestao._id}
                id={`sugestao-produto-${indice}`}
                role="option"
                aria-selected={
                  indice === indiceSugestao
                }
                onMouseDown={(evento) =>
                  evento.preventDefault()
                }
                onClick={() =>
                  selecionarSugestao(sugestao)
                }
              >
                {sugestao.title}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={styles.conteudo}>
        {/* ==========================================
            BARRA LATERAL
            ========================================== */}

        <aside className={`card ${styles.lateral}`}>
          <h4 className={styles.tituloSecao}>
            Categorias
          </h4>

          <button
            className={
              categoria === ""
                ? styles.categoriaSelecionada
                : styles.categoria
            }
            onClick={() =>
              atualizarFiltros({
                categoria: ""
              })
            }
          >
            Todas <span>{totalDeProdutos}</span>
          </button>

          {categorias.map((opcao) => (
            <button
              key={opcao._id}
              className={
                categoria === opcao._id
                  ? styles.categoriaSelecionada
                  : styles.categoria
              }
              onClick={() =>
                atualizarFiltros({
                  categoria: opcao._id
                })
              }
            >
              {opcao.name}
              <span>{opcao.productCount}</span>
            </button>
          ))}

          {erroCategorias && (
            <p role="alert">
              {erroCategorias}
            </p>
          )}

          <hr className={styles.divisoria} />

          {/* ==========================================
              FILTROS
              ========================================== */}

          <h4 className={styles.tituloSecao}>
            Filtros
          </h4>

          <label className={styles.rotulo}>
            Marca

            <select
              className="campoBusca"
              value={marca}
              onChange={(evento) =>
                atualizarFiltros({
                  marca: evento.target.value
                })
              }
            >
              <option value="">Todas</option>

              {marcas.map((marca) => (
                <option
                  key={marca}
                  value={marca}
                >
                  {marca}
                </option>
              ))}
            </select>
          </label>

          {/* ==========================================
              FILTRO POR PREÇO
              ========================================== */}

          <div className={styles.rotulo}>
            <span>Preço</span>

            <span>
              {formatarPreco(minimoNaRegua)}
              {" – "}
              {formatarPreco(maximoNaRegua)}
            </span>

            <div className={styles.faixaPreco}>
              <input
                type="range"
                aria-label="Preço mínimo"
                className={
                  minimoNaRegua >
                  precoMaximoDoCatalogo / 2
                    ? styles.alcaAcima
                    : ""
                }
                min={0}
                max={precoMaximoDoCatalogo}
                value={minimoNaRegua}
                disabled={
                  precoMaximoDoCatalogo === 0
                }
                onChange={(evento) =>
                  selecionarPrecoMinimo(
                    Number(evento.target.value)
                  )
                }
              />

              <input
                type="range"
                aria-label="Preço máximo"
                min={0}
                max={precoMaximoDoCatalogo}
                value={maximoNaRegua}
                disabled={
                  precoMaximoDoCatalogo === 0
                }
                onChange={(evento) =>
                  selecionarPrecoMaximo(
                    Number(evento.target.value)
                  )
                }
              />
            </div>
          </div>

          {erroFiltros && (
            <p role="alert">
              {erroFiltros}
            </p>
          )}

          {/* ==========================================
              ORDENAÇÃO
              ========================================== */}

          <label className={styles.rotulo}>
            Ordenar

            <select
              className="campoBusca"
              value={ordem}
              onChange={(evento) =>
                atualizarFiltros({
                  ordem: evento.target.value
                })
              }
            >
              <option value="">
                Padrão
              </option>

              <option value="asc">
                Menor preço
              </option>

              <option value="desc">
                Maior preço
              </option>
            </select>
          </label>

          <button
            type="button"
            className="botao"
            onClick={() =>
              atualizarFiltros(filtrosIniciais)
            }
          >
            Limpar filtros
          </button>
        </aside>

        {/* ==========================================
            RESULTADOS DO CATÁLOGO
            ========================================== */}

        <section id="resultados-catalogo">
          <p className={styles.contagem}>
            {carregando
              ? "Carregando produtos..."
              : totalResultados === 0
                ? "0 produtos encontrados"
                : `Exibindo ${primeiroProduto}–${ultimoProduto} de ${totalResultados} produto(s)`}
          </p>

          {erro && (
            <p role="alert">
              {erro}
            </p>
          )}

          {!carregando &&
            !erro &&
            produtos.length === 0 && (
              <p>
                Nenhum produto encontrado.
              </p>
            )}

          {/* ==========================================
              GRADE DE PRODUTOS
              ========================================== */}

          {!carregando && !erro && (
            <div className={styles.grade}>
              {produtos.map((produto) => (
                <ProductCard
                  key={produto._id}
                  produto={produto}
                />
              ))}
            </div>
          )}

          {/* ==========================================
              CONTROLES DE PAGINAÇÃO
              ========================================== */}

          {!carregando &&
            !erro &&
            totalPaginas > 1 && (
              <nav
                className={styles.paginacao}
                aria-label="Paginação de produtos"
              >
                <button
                  type="button"
                  onClick={() =>
                    irParaPagina(1)
                  }
                  disabled={pagina === 1}
                >
                  Primeira
                </button>

                <button
                  type="button"
                  onClick={() =>
                    irParaPagina(pagina - 1)
                  }
                  disabled={pagina === 1}
                >
                  Anterior
                </button>

                {paginasVisiveis.map((numero) => (
                  <button
                    key={numero}
                    type="button"
                    onClick={() =>
                      irParaPagina(numero)
                    }
                    className={
                      numero === pagina
                        ? styles.paginaAtiva
                        : ""
                    }
                    aria-current={
                      numero === pagina
                        ? "page"
                        : undefined
                    }
                    aria-label={`Página ${numero}`}
                  >
                    {numero}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    irParaPagina(pagina + 1)
                  }
                  disabled={
                    pagina === totalPaginas
                  }
                >
                  Próxima
                </button>

                <button
                  type="button"
                  onClick={() =>
                    irParaPagina(totalPaginas)
                  }
                  disabled={
                    pagina === totalPaginas
                  }
                >
                  Última
                </button>

                <span className={styles.infoPagina}>
                  Página {pagina} de {totalPaginas}
                </span>
              </nav>
            )}
        </section>
      </div>
    </div>
  );
}
