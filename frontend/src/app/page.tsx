"use client";

import { useEffect, useState, type SubmitEvent } from "react";
import styles from "./page.module.css";
import ProductCard from "@/components/ProductCard/ProductCard";
import {
  apiRequest,
  type CatalogProduct,
  type CategorySummary,
  type FilterOptions
} from "@/services/api";
import { formatarPreco } from "@/utils/formatarPreco";

export default function Catalogo() {
  const [produtos, setProdutos] = useState<CatalogProduct[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [categorias, setCategorias] = useState<CategorySummary[]>([]);
  const [erroCategorias, setErroCategorias] = useState<string | null>(null);
  const [categoriaSelecionada, setCategoriaSelecionada] = useState("");

  const [marcas, setMarcas] = useState<string[]>([]);
  const [erroFiltros, setErroFiltros] = useState<string | null>(null);
  const [marcaSelecionada, setMarcaSelecionada] = useState("");

  const [precoMaximoDoCatalogo, setPrecoMaximoDoCatalogo] = useState(0);
  const [precoMinimo, setPrecoMinimo] = useState<number | null>(null);
  const [precoMaximo, setPrecoMaximo] = useState<number | null>(null);

  const [ordemDePreco, setOrdemDePreco] = useState("");

  const [textoDaBusca, setTextoDaBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");

  useEffect(() => {
    async function carregarCategorias() {
      try {
        const resposta = await apiRequest<CategorySummary[]>("/api/categories");
        setCategorias(resposta);
      } catch {
        setErroCategorias("Não foi possível carregar as categorias.");
      }
    }

    void carregarCategorias();
  }, []);

  useEffect(() => {
    async function carregarFiltros() {
      try {
        const resposta = await apiRequest<FilterOptions>(
          "/api/products/filters"
        );
        setMarcas(resposta.brands);
        setPrecoMaximoDoCatalogo(Math.ceil(resposta.maxPrice));
      } catch {
        setErroFiltros("Não foi possível carregar os filtros.");
      }
    }

    void carregarFiltros();
  }, []);

  useEffect(() => {
    let ativo = true;

    async function carregarProdutos() {
      const parametros = new URLSearchParams();

      if (categoriaSelecionada) {
        parametros.set("category", categoriaSelecionada);
      }

      if (marcaSelecionada) {
        parametros.set("brand", marcaSelecionada);
      }

      if (precoMinimo !== null) {
        parametros.set("minPrice", String(precoMinimo));
      }

      if (precoMaximo !== null) {
        parametros.set("maxPrice", String(precoMaximo));
      }

      if (buscaAplicada) {
        parametros.set("search", buscaAplicada);
      }

      if (ordemDePreco) {
        parametros.set("priceOrder", ordemDePreco);
      }

      try {
        const resposta = await apiRequest<CatalogProduct[]>(
          `/api/products?${parametros}`
        );

        if (ativo) {
          setProdutos(resposta);
        }
      } catch (error) {
        if (ativo) {
          setErro(
            error instanceof Error
              ? error.message
              : "Não foi possível carregar os produtos."
          );
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    void carregarProdutos();

    return () => {
      ativo = false;
    };
  }, [
    categoriaSelecionada,
    marcaSelecionada,
    precoMinimo,
    precoMaximo,
    ordemDePreco,
    buscaAplicada
  ]);

  function iniciarNovaBusca() {
    setCarregando(true);
    setErro(null);
  }

  function selecionarCategoria(slug: string) {
    if (slug === categoriaSelecionada) {
      return;
    }

    setCategoriaSelecionada(slug);
    iniciarNovaBusca();
  }

  function selecionarMarca(marca: string) {
    setMarcaSelecionada(marca);
    iniciarNovaBusca();
  }

  function selecionarOrdem(ordem: string) {
    setOrdemDePreco(ordem);
    iniciarNovaBusca();
  }

  function pesquisar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();

    const termo = textoDaBusca.trim();

    if (termo === buscaAplicada) {
      return;
    }

    setBuscaAplicada(termo);
    iniciarNovaBusca();
  }

  const minimoNaRegua = precoMinimo ?? 0;
  const maximoNaRegua = precoMaximo ?? precoMaximoDoCatalogo;

  function selecionarPrecoMinimo(valor: number) {
    const novoMinimo = Math.min(valor, maximoNaRegua);

    if (novoMinimo === precoMinimo) {
      return;
    }

    setPrecoMinimo(novoMinimo);
    iniciarNovaBusca();
  }

  function selecionarPrecoMaximo(valor: number) {
    const novoMaximo = Math.max(valor, minimoNaRegua);

    if (novoMaximo === precoMaximo) {
      return;
    }

    setPrecoMaximo(novoMaximo);
    iniciarNovaBusca();
  }

  let totalDeProdutos = 0;

  for (const categoria of categorias) {
    totalDeProdutos += categoria.productCount;
  }

  return (
    <div>
      <form onSubmit={pesquisar}>
        <input
          className="campoBusca"
          placeholder="Buscar produtos, marcas..."
          value={textoDaBusca}
          onChange={(evento) => setTextoDaBusca(evento.target.value)}
        />
      </form>

      <div className={styles.conteudo}>
        <aside className={`card ${styles.lateral}`}>
          <h4 className={styles.tituloSecao}>Categorias</h4>

          <button
            className={
              categoriaSelecionada === ""
                ? styles.categoriaSelecionada
                : styles.categoria
            }
            onClick={() => selecionarCategoria("")}
          >
            Todas <span>{totalDeProdutos}</span>
          </button>

          {categorias.map((categoria) => (
            <button
              key={categoria._id}
              className={
                categoriaSelecionada === categoria._id
                  ? styles.categoriaSelecionada
                  : styles.categoria
              }
              onClick={() => selecionarCategoria(categoria._id)}
            >
              {categoria.name} <span>{categoria.productCount}</span>
            </button>
          ))}

          {erroCategorias && <p role="alert">{erroCategorias}</p>}

          <hr className={styles.divisoria} />

          <h4 className={styles.tituloSecao}>Filtros</h4>

          <label className={styles.rotulo}>
            Marca
            <select
              className="campoBusca"
              value={marcaSelecionada}
              onChange={(evento) => selecionarMarca(evento.target.value)}
            >
              <option value="">Todas</option>
              {marcas.map((marca) => (
                <option key={marca} value={marca}>
                  {marca}
                </option>
              ))}
            </select>
          </label>

          <div className={styles.rotulo}>
            <span>Preço</span>
            <span>
              {formatarPreco(minimoNaRegua)} – {formatarPreco(maximoNaRegua)}
            </span>

            <div className={styles.faixaPreco}>
              <input
                type="range"
                aria-label="Preço mínimo"
                className={
                  minimoNaRegua > precoMaximoDoCatalogo / 2
                    ? styles.alcaAcima
                    : ""
                }
                min={0}
                max={precoMaximoDoCatalogo}
                value={minimoNaRegua}
                disabled={precoMaximoDoCatalogo === 0}
                onChange={(evento) =>
                  selecionarPrecoMinimo(Number(evento.target.value))
                }
              />

              <input
                type="range"
                aria-label="Preço máximo"
                min={0}
                max={precoMaximoDoCatalogo}
                value={maximoNaRegua}
                disabled={precoMaximoDoCatalogo === 0}
                onChange={(evento) =>
                  selecionarPrecoMaximo(Number(evento.target.value))
                }
              />
            </div>
          </div>

          {erroFiltros && <p role="alert">{erroFiltros}</p>}

          <label className={styles.rotulo}>
            Ordenar
            <select
              className="campoBusca"
              value={ordemDePreco}
              onChange={(evento) => selecionarOrdem(evento.target.value)}
            >
              <option value="">Padrão</option>
              <option value="asc">Menor preço</option>
              <option value="desc">Maior preço</option>
            </select>
          </label>
        </aside>

        <section>
          <p className={styles.contagem}>
            {carregando
              ? "Carregando produtos..."
              : `${produtos.length} produto(s)`}
          </p>

          {erro && <p role="alert">{erro}</p>}

          {!carregando && !erro && produtos.length === 0 && (
            <p>Nenhum produto encontrado.</p>
          )}

          {!erro && (
            <div className={styles.grade}>
              {produtos.map((produto) => (
                <ProductCard key={produto._id} produto={produto} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
