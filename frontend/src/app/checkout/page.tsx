
"use client";

import {
  useEffect,
  useRef,
  useState
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import styles from "./page.module.css";

import CheckoutAddress from "@/components/CheckoutAddress/CheckoutAddress";
import PaymentOptions from "@/components/PaymentOptions/PaymentOptions";

import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";

import {
  apiRequest,
  ApiError
} from "@/services/api";

import {
  loadCartDetails,
  calculateCartTotal,
  hasCartStockProblem,
  type CartDetails
} from "@/services/cartDetails";

import type {
  Order,
  PaymentMethod
} from "@/services/checkout";

import { formatarPreco } from "@/utils/formatarPreco";

interface LoadedDetails {
  key: string;
  data: CartDetails;
}

interface StockIssue {
  productTitle: string;
  requested: number;
  available: number;
}

// Recupera informações adicionais dos erros de estoque.
function extractStockIssues(
  details: unknown
): StockIssue[] {
  if (
    !details ||
    typeof details !== "object" ||
    !("items" in details) ||
    !Array.isArray(details.items)
  ) {
    return [];
  }

  return details.items.flatMap(
    (item: unknown): StockIssue[] => {
      if (
        !item ||
        typeof item !== "object" ||
        !("productTitle" in item) ||
        !("requested" in item) ||
        !("available" in item) ||
        typeof item.productTitle !== "string" ||
        typeof item.requested !== "number" ||
        typeof item.available !== "number"
      ) {
        return [];
      }

      return [
        {
          productTitle: item.productTitle,
          requested: item.requested,
          available: item.available
        }
      ];
    }
  );
}

export default function Checkout() {
  const router = useRouter();

  const {
    user,
    refreshAuth
  } = useAuth();

  const {
    cart,
    loading: cartLoading,
    error: cartError,
    refreshCart
  } = useCart();

  // Endereço escolhido no PostgreSQL.
  const [addressId, setAddressId] =
    useState<number | null>(null);

  // Método aceito pelo backend.
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("Pix");

  // Informações do MongoDB e PostgreSQL.
  const [details, setDetails] =
    useState<LoadedDetails | null>(null);

  const [detailsError, setDetailsError] =
    useState<{
      key: string;
      message: string;
    } | null>(null);

  // Controle da confirmação do pedido.
  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [stockIssues, setStockIssues] =
    useState<StockIssue[]>([]);

  // Uma falha de rede pode deixar o resultado incerto.
  const [uncertainResult, setUncertainResult] =
    useState(false);

  // Pedido retornado após HTTP 201.
  const [createdOrder, setCreatedOrder] =
    useState<Order | null>(null);

  const [refreshWarning, setRefreshWarning] =
    useState<string | null>(null);

  // Bloqueio adicional contra cliques duplicados.
  const submittingRef = useRef(false);

  // Identifica o carrinho do usuário atual.
  const cartKey = [
    user ? `user:${user.id}` : "guest",
    ...(cart?.items.map(
      (item) => `${item.productId}:${item.quantity}`
    ) ?? [])
  ].join("|");

  // Recupera os preços e estoques atuais.
  useEffect(() => {
    if (!cart || cart.items.length === 0) {
      return;
    }

    let active = true;
    const currentKey = cartKey;

    void loadCartDetails(cart)
      .then((data) => {
        if (!active) return;

        setDetails({
          key: currentKey,
          data
        });

        setDetailsError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;

        setDetailsError({
          key: currentKey,
          message:
            err instanceof Error
              ? err.message
              : "Não foi possível consultar os produtos."
        });
      });

    return () => {
      active = false;
    };
  }, [cart, cartKey]);

  const currentDetails =
    details?.key === cartKey
      ? details.data
      : null;

  const currentDetailsError =
    detailsError?.key === cartKey
      ? detailsError.message
      : null;

  const total =
    cart && currentDetails
      ? calculateCartTotal(cart, currentDetails)
      : 0;

  const hasStockProblem =
    cart && currentDetails
      ? hasCartStockProblem(cart, currentDetails)
      : false;

  const canConfirm = Boolean(
    cart &&
    cart.items.length > 0 &&
    currentDetails &&
    !hasStockProblem &&
    addressId !== null &&
    !submitting &&
    !uncertainResult &&
    !createdOrder
  );

  // ==========================================
  // CONFIRMAÇÃO REAL DO PEDIDO
  // ==========================================

  async function handleConfirmOrder() {
    if (
      submittingRef.current ||
      !canConfirm ||
      addressId === null
    ) {
      return;
    }

    submittingRef.current = true;

    setSubmitting(true);
    setError(null);
    setStockIssues([]);

    try {
      // O backend consulta o carrinho diretamente
      // no Redis e recalcula o preço no MongoDB.
      const order = await apiRequest<Order>(
        "/api/orders/checkout",
        {
          method: "POST",
          body: JSON.stringify({
            addressId,
            paymentMethod
          })
        }
      );

      // HTTP 201: pedido confirmado no PostgreSQL.
      setCreatedOrder(order);

      // O backend já tentou limpar o carrinho.
      // Atualizamos o cabeçalho com o estado atual.
      try {
        await refreshCart();
      } catch {
        setRefreshWarning(
          "Pedido confirmado, mas não foi possível atualizar o carrinho na tela."
        );
      }
    } catch (err) {
      if (err instanceof ApiError) {
        // Sessão expirada.
        if (err.status === 401) {
          void refreshAuth().catch(() => {});

          router.replace(
            "/entrar?next=/checkout"
          );

          return;
        }

        // Erros conhecidos do backend:
        // validação, endereço e estoque.
        if (
          err.status === 400 ||
          err.status === 403 ||
          err.status === 404 ||
          err.status === 409
        ) {
          setError(err.message);

          if (err.status === 409) {
            setStockIssues(
              extractStockIssues(err.details)
            );

            // Reconsulta o carrinho e seus estoques.
            void refreshCart().catch(() => {});
          }

          return;
        }
      }

      // Erros de rede ou falhas internas podem
      // ocorrer depois de o backend ter criado
      // o pedido. Não repetir automaticamente.
      setUncertainResult(true);

      setError(
        "Não foi possível confirmar o resultado da operação. " +
        "Verifique Meus pedidos antes de tentar novamente."
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  // ==========================================
  // PEDIDO CONFIRMADO
  // ==========================================

  if (createdOrder) {
    return (
      <div className={`card ${styles.resultado}`}>
        <h2>Pedido realizado!</h2>

        <p className={styles.sucesso}>
          Seu pedido foi registrado com sucesso.
          O pagamento foi aprovado na simulação.
        </p>

        <p>
          <strong>
            Pedido #{String(createdOrder.id).padStart(3, "0")}
          </strong>
        </p>

        <p>
          Status: {createdOrder.status}
        </p>

        <p>
          Total:{" "}
          <strong>
            {formatarPreco(createdOrder.totalAmount)}
          </strong>
        </p>

        <div className={styles.detalhesPedido}>
          <h3>Itens do pedido</h3>

          {createdOrder.items.map((item) => (
            <p key={item.id}>
              {item.quantity}× {item.productTitle}
              {" — "}
              {formatarPreco(item.subtotal)}
            </p>
          ))}
        </div>

        {refreshWarning && (
          <p className={styles.aviso} role="alert">
            {refreshWarning}
          </p>
        )}

        <div className={styles.acoes}>
          <Link href="/pedidos" className="botao">
            Ver meus pedidos
          </Link>

          <Link href="/">
            Voltar ao catálogo
          </Link>
        </div>
      </div>
    );
  }

  // ==========================================
  // CARREGAMENTO E CARRINHO VAZIO
  // ==========================================

  if (cartLoading) {
    return <p>Carregando checkout...</p>;
  }

  if (!cart) {
    return (
      <div className="card">
        <h2>Checkout</h2>

        <p className={styles.erro} role="alert">
          {cartError ?? "Não foi possível carregar o carrinho."}
        </p>

        <button
          type="button"
          className="botao"
          onClick={() => {
            void refreshCart().catch(() => {});
          }}
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="card">
        <h2>Checkout</h2>

        <p>Seu carrinho está vazio.</p>

        <Link
          href="/"
          className="botao"
          style={{
            display: "inline-block",
            marginTop: 16
          }}
        >
          Ver produtos
        </Link>
      </div>
    );
  }

  // ==========================================
  // INTERFACE DO CHECKOUT
  // ==========================================

  return (
    <div className={styles.conteudo}>
      <div className={`card ${styles.formulario}`}>
        <h2>Finalização da compra</h2>

        <CheckoutAddress
          selectedId={addressId}
          onSelect={setAddressId}
          disabled={submitting || uncertainResult}
        />

        <div className={styles.rotulo}>
          <h3>Pagamento (simulado)</h3>

          <PaymentOptions
            value={paymentMethod}
            onChange={setPaymentMethod}
            disabled={submitting || uncertainResult}
          />
        </div>

        <p className={styles.aviso}>
          O pagamento é apenas uma simulação acadêmica.
          Nenhuma cobrança real será realizada.
        </p>

        {currentDetailsError && (
          <p className={styles.erro} role="alert">
            {currentDetailsError}
          </p>
        )}

        {hasStockProblem && (
          <p className={styles.erro} role="alert">
            Existem produtos indisponíveis ou
            com estoque insuficiente.
            Revise seu carrinho antes de continuar.
          </p>
        )}

        {error && (
          <div className={styles.erro} role="alert">
            <p>{error}</p>

            {stockIssues.length > 0 && (
              <ul className={styles.listaProblemas}>
                {stockIssues.map((item, index) => (
                  <li key={index}>
                    {item.productTitle}: solicitado{" "}
                    {item.requested},
                    disponível {item.available}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {uncertainResult && (
          <p className={styles.aviso}>
            Não envie a compra novamente sem
            verificar seu histórico de pedidos.
          </p>
        )}

        <button
          type="button"
          className="botao"
          disabled={!canConfirm}
          onClick={() => {
            void handleConfirmOrder();
          }}
        >
          {submitting
            ? "Confirmando pedido..."
            : "Confirmar pedido"}
        </button>

        <div className={styles.acoes}>
          <Link href="/carrinho">
            Revisar carrinho
          </Link>

          {uncertainResult && (
            <Link href="/pedidos">
              Verificar meus pedidos
            </Link>
          )}
        </div>
      </div>

      <aside className={`card ${styles.resumo}`}>
        <h3>Resumo do pedido</h3>

        {!currentDetails ? (
          <p>
            {currentDetailsError
              ? "Resumo indisponível."
              : "Carregando produtos e preços..."}
          </p>
        ) : (
          <>
            {cart.items.map((item) => {
              const product =
                currentDetails.products[item.productId];

              return (
                <div
                  key={item.productId}
                  className={styles.linha}
                >
                  <span>
                    {item.quantity}×{" "}
                    {product?.title ??
                      "Produto indisponível"}
                  </span>

                  <span>
                    {product
                      ? formatarPreco(
                          product.price * item.quantity
                        )
                      : "—"}
                  </span>
                </div>
              );
            })}

            <div className={`${styles.linha} ${styles.total}`}>
              <strong>Total</strong>
              <strong>{formatarPreco(total)}</strong>
            </div>

            <p className={styles.aviso}>
              O valor definitivo é validado
              pelo backend ao confirmar o pedido.
            </p>
          </>
        )}
      </aside>
    </div>
  );
}
