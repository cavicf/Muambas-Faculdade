"use client";

import { useEffect, useState, type SubmitEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./page.module.css";
import PaymentOptions from "@/components/PaymentOptions/PaymentOptions";
import { useCart } from "@/contexts/CartContext";
import {
  apiRequest,
  fetchBatch,
  type Address,
  type CartResponse,
  type CatalogProduct,
  type Order
} from "@/services/api";
import { formatarPreco } from "@/utils/formatarPreco";

type ItemDoResumo = {
  produto: CatalogProduct;
  quantidade: number;
  subtotal: number;
};

function formatarEndereco(endereco: Address) {
  return `${endereco.recipientName} - ${endereco.street}, ${endereco.streetNumber} - ${endereco.city}/${endereco.state} - CEP ${endereco.postalCode}`;
}

export default function Checkout() {
  const router = useRouter();
  const { refreshCart } = useCart();

  const [itensDoResumo, setItensDoResumo] = useState<ItemDoResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [enderecos, setEnderecos] = useState<Address[]>([]);
  const [enderecoSelecionado, setEnderecoSelecionado] = useState<number | null>(
    null
  );
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [salvandoEndereco, setSalvandoEndereco] = useState(false);
  const [erroEndereco, setErroEndereco] = useState<string | null>(null);

  const [formaDePagamento, setFormaDePagamento] = useState("Pix");
  const [confirmando, setConfirmando] = useState(false);
  const [erroPedido, setErroPedido] = useState<string | null>(null);

  useEffect(() => {
    async function carregarCheckout() {
      try {
        const carrinho = await apiRequest<CartResponse>("/api/cart");
        const ids = carrinho.items.map((item) => item.productId);
        const produtos = await fetchBatch<CatalogProduct>(
          "/api/products/batch",
          ids
        );

        const itens: ItemDoResumo[] = [];

        for (const item of carrinho.items) {
          const produto = produtos.find(
            (produto) => produto._id === item.productId
          );

          if (produto) {
            itens.push({
              produto,
              quantidade: item.quantity,
              subtotal: produto.price * item.quantity
            });
          }
        }

        setItensDoResumo(itens);

        const listaDeEnderecos = await apiRequest<Address[]>("/api/addresses");
        setEnderecos(listaDeEnderecos);

        if (listaDeEnderecos.length > 0) {
          setEnderecoSelecionado(listaDeEnderecos[0].id);
        }
      } catch (error) {
        setErro(
          error instanceof Error
            ? error.message
            : "Não foi possível carregar o carrinho."
        );
      } finally {
        setCarregando(false);
      }
    }

    void carregarCheckout();
  }, []);

  let total = 0;

  for (const item of itensDoResumo) {
    total += item.subtotal;
  }

  async function salvarEndereco(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();

    const formulario = evento.currentTarget;
    const dados = Object.fromEntries(new FormData(formulario));

    setSalvandoEndereco(true);
    setErroEndereco(null);

    try {
      const novoEndereco = await apiRequest<Address>("/api/addresses", {
        method: "POST",
        body: JSON.stringify(dados)
      });

      setEnderecos([...enderecos, novoEndereco]);
      setEnderecoSelecionado(novoEndereco.id);
      setMostrarFormulario(false);
      formulario.reset();
    } catch (error) {
      setErroEndereco(
        error instanceof Error
          ? error.message
          : "Não foi possível salvar o endereço."
      );
    } finally {
      setSalvandoEndereco(false);
    }
  }

  async function confirmarPedido() {
    if (enderecoSelecionado === null) {
      return;
    }

    setConfirmando(true);
    setErroPedido(null);

    try {
      await apiRequest<Order>("/api/orders/checkout", {
        method: "POST",
        body: JSON.stringify({
          addressId: enderecoSelecionado,
          paymentMethod: formaDePagamento
        })
      });

      // O backend esvaziou o carrinho: atualiza o contador do Header.
      void refreshCart().catch(() => {});

      router.push("/pedidos");
    } catch (error) {
      setErroPedido(
        error instanceof Error
          ? error.message
          : "Não foi possível confirmar o pedido."
      );
      setConfirmando(false);
    }
  }

  if (carregando) {
    return <p>Carregando checkout...</p>;
  }

  if (erro) {
    return (
      <div className="card">
        <h2>Checkout</h2>
        <p role="alert">{erro}</p>
      </div>
    );
  }

  if (itensDoResumo.length === 0) {
    return (
      <div className="card">
        <h2>Checkout</h2>
        <p>Seu carrinho está vazio.</p>
        <Link href="/">Ver produtos</Link>
      </div>
    );
  }

  return (
    <div className={styles.conteudo}>
      <div className={`card ${styles.formulario}`}>
        <h2>Checkout</h2>

        <div className={styles.rotulo}>
          Endereço de entrega
          {enderecos.map((endereco) => (
            <label key={endereco.id} className={styles.opcaoEndereco}>
              <input
                type="radio"
                name="endereco"
                checked={enderecoSelecionado === endereco.id}
                onChange={() => setEnderecoSelecionado(endereco.id)}
              />
              {formatarEndereco(endereco)}
            </label>
          ))}
          {enderecos.length > 0 && !mostrarFormulario && (
            <button
              type="button"
              className={styles.linkNovoEndereco}
              onClick={() => setMostrarFormulario(true)}
            >
              + Cadastrar novo endereço
            </button>
          )}
          {(enderecos.length === 0 || mostrarFormulario) && (
            <form className={styles.camposEndereco} onSubmit={salvarEndereco}>
              <input
                className="campoBusca"
                name="recipientName"
                placeholder="Nome do destinatário"
                required
              />
              <input
                className="campoBusca"
                name="postalCode"
                placeholder="CEP (37500-903)"
                required
              />
              <input
                className="campoBusca"
                name="street"
                placeholder="Rua"
                required
              />
              <input
                className="campoBusca"
                name="streetNumber"
                placeholder="Número"
                required
              />
              <input
                className="campoBusca"
                name="complement"
                placeholder="Complemento (opcional)"
              />
              <input
                className="campoBusca"
                name="neighborhood"
                placeholder="Bairro (opcional)"
              />
              <input
                className="campoBusca"
                name="city"
                placeholder="Cidade"
                required
              />
              <input
                className="campoBusca"
                name="state"
                placeholder="UF (MG)"
                maxLength={2}
                required
              />

              {erroEndereco && (
                <p className={styles.erro} role="alert">
                  {erroEndereco}
                </p>
              )}

              <button
                type="submit"
                className="botao"
                disabled={salvandoEndereco}
              >
                {salvandoEndereco ? "Salvando..." : "Salvar endereço"}
              </button>
            </form>
          )}
        </div>

        <div className={styles.rotulo}>
          Pagamento (simulado)
          <PaymentOptions
            formaSelecionada={formaDePagamento}
            onSelecionar={setFormaDePagamento}
          />
        </div>

        {erroPedido && (
          <p className={styles.erro} role="alert">
            {erroPedido} <Link href="/carrinho">Revisar carrinho</Link>
          </p>
        )}

        <button
          type="button"
          className="botao"
          disabled={confirmando || enderecoSelecionado === null}
          onClick={() => void confirmarPedido()}
        >
          {confirmando ? "Confirmando..." : "Confirmar pedido"}
        </button>
      </div>

      <div className={`card ${styles.resumo}`}>
        <h4>Resumo</h4>

        {itensDoResumo.map((item) => (
          <div key={item.produto._id} className={styles.linha}>
            <span>
              {item.quantidade}× {item.produto.title}
            </span>
            <span>{formatarPreco(item.subtotal)}</span>
          </div>
        ))}

        <div className={`${styles.linha} ${styles.total}`}>
          <span>Total</span>
          <span>{formatarPreco(total)}</span>
        </div>
      </div>
    </div>
  );
}
