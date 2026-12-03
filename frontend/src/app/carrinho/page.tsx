//A página:
//Consulta o carrinho real no Redis ao ser aberta.
//Utiliza os IDs do carrinho para buscar os produtos no MongoDB.
//Exibe as imagens, os nomes e os preços reais.
//Consulta o estoque atual no PostgreSQL.
//Atualiza a quantidade ao clicar em + e −.
//Remove produtos do Redis.
//Calcula os subtotais e o total com os preços do catálogo.
//Impede o aumento de quantidade quando o estoque consultado não permite.


"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";

import styles from "./page.module.css";

import ProductThumbnail from "@/components/ProductThumbnail/ProductThumbnail";
import { formatarPreco } from "@/utils/formatarPreco";

import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";

import {
  apiRequest,
  type CartResponse
} from "@/services/api";

import {
  loadCartDetails,
  calculateCartTotal,
  hasCartStockProblem,
  type CartDetails
} from "@/services/cartDetails";

interface LoadedDetails {
  signature: string;
  data: CartDetails;
}

export default function Carrinho() {
  const {
    cart,
    loading: cartLoading,
    error: cartError,
    refreshCart,
    applyCart
  } = useCart();

  const {
    user,
    loading: authLoading,
    authError
  } = useAuth();

  const [details, setDetails] =
    useState<LoadedDetails | null>(null);

  const [detailsError, setDetailsError] =
    useState<{
      signature: string;
      message: string;
    } | null>(null);

  const [busyId, setBusyId] =
    useState<string | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  // Diferencia dados de visitantes e usuários autenticados.
  const ownerKey = user ? `user:${user.id}` : "guest";

  const signature = [
    ownerKey,
    ...(cart?.items.map(
      (item) => `${item.productId}:${item.quantity}`
    ) ?? [])
  ].join("|");

  // Atualiza as informações de produtos e estoque
  // quando o carrinho compartilhado muda.
  useEffect(() => {
    if (!cart || cart.items.length === 0) {
      return;
    }

    let active = true;
    const currentSignature = signature;

    void loadCartDetails(cart)
      .then((data) => {
        if (!active) return;

        setDetails({
          signature: currentSignature,
          data
        });

        setDetailsError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;

        setDetailsError({
          signature: currentSignature,
          message:
            err instanceof Error
              ? err.message
              : "Falha ao consultar produtos e estoque."
        });
      });

    return () => {
      active = false;
    };
  }, [cart, signature]);

  // Altera quantidade no Redis.
  async function updateQuantity(
    productId: string,
    quantity: number
  ) {
    if (busyId !== null) return;

    setBusyId(productId);
    setError(null);

    try {
      const updatedCart =
        await apiRequest<CartResponse>(
          `/api/cart/items/${encodeURIComponent(productId)}`,
          {
            method: "PATCH",
            body: JSON.stringify({ quantity })
          }
        );

      // Atualiza página e cabeçalho simultaneamente.
      applyCart(updatedCart);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível alterar a quantidade."
      );
    } finally {
      setBusyId(null);
    }
  }

  // Remove produto no Redis.
  async function removeItem(productId: string) {
    if (busyId !== null) return;

    setBusyId(productId);
    setError(null);

    try {
      const updatedCart =
        await apiRequest<CartResponse>(
          `/api/cart/items/${encodeURIComponent(productId)}`,
          { method: "DELETE" }
        );

      applyCart(updatedCart);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível remover o produto."
      );
    } finally {
      setBusyId(null);
    }
  }

  if (cartLoading) {
    return (
      <div>
        <h2 className={styles.titulo}>Meu carrinho</h2>
        <p>Carregando seu carrinho...</p>
      </div>
    );
  }

  if (!cart) {
    return (
      <div>
        <h2 className={styles.titulo}>Meu carrinho</h2>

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
      <div>
        <h2 className={styles.titulo}>Meu carrinho</h2>
        <p>Seu carrinho está vazio.</p>

        <Link href="/" className={styles.linkCatalogo}>
          Ver produtos
        </Link>
      </div>
    );
  }

  if (
    detailsError &&
    detailsError.signature === signature
  ) {
    return (
      <div>
        <h2 className={styles.titulo}>Meu carrinho</h2>

        <p className={styles.erro} role="alert">
          {detailsError.message}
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

  if (!details || details.signature !== signature) {
    return (
      <div>
        <h2 className={styles.titulo}>Meu carrinho</h2>
        <p>Carregando produtos e estoque...</p>
      </div>
    );
  }

  const { products, inventory } = details.data;

  const total = calculateCartTotal(
    cart,
    details.data
  );

  const hasStockProblem = hasCartStockProblem(
    cart,
    details.data
  );

  const canCheckout =
    !authLoading &&
    !authError &&
    !hasStockProblem &&
    busyId === null;

  return (
    <div>
      <h2 className={styles.titulo}>Meu carrinho</h2>

      {error && (
        <p className={styles.erro} role="alert">
          {error}
        </p>
      )}

      <div className={styles.conteudo}>
        <div className={styles.lista}>
          {cart.items.map((item) => {
            const product = products[item.productId];
            const available = inventory[item.productId];

            const subtotal = product
              ? product.price * item.quantity
              : 0;

            const canIncrease =
              Boolean(product) &&
              available !== undefined &&
              item.quantity < Math.min(99, available);

            const insufficientStock =
              available !== undefined &&
              item.quantity > available;

            return (
              <div
                key={item.productId}
                className={`card ${styles.item}`}
              >
                <div className={styles.miniatura}>
                  {product?.image ? (
                    <Image
                      src={product.image}
                      alt={product.title}
                      width={52}
                      height={52}
                      unoptimized
                      className={styles.imagemProduto}
                    />
                  ) : (
                    <ProductThumbnail
                      title={
                        product?.title ?? item.productId
                      }
                      categoryId={
                        product?.category.slug ?? ""
                      }
                    />
                  )}
                </div>

                <div className={styles.nome}>
                  <p>
                    {product?.title ??
                      "Produto indisponível"}
                  </p>

                  <p className={styles.precoUnitario}>
                    {product
                      ? `${formatarPreco(product.price)} un.`
                      : item.productId}
                  </p>

                  <p className={styles.disponibilidade}>
                    {available === undefined
                      ? "Estoque não cadastrado"
                      : `Disponíveis: ${available}`}
                  </p>

                  {insufficientStock && (
                    <p className={styles.avisoEstoque}>
                      Quantidade acima do estoque disponível.
                    </p>
                  )}
                </div>

                <div className={styles.quantidade}>
                  <button
                    type="button"
                    className={styles.botaoQuantidade}
                    disabled={busyId !== null}
                    aria-label={`Diminuir ${
                      product?.title ?? item.productId
                    }`}
                    onClick={() => {
                      void updateQuantity(
                        item.productId,
                        item.quantity - 1
                      );
                    }}
                  >
                    −
                  </button>

                  <span>{item.quantity}</span>

                  <button
                    type="button"
                    className={styles.botaoQuantidade}
                    disabled={
                      busyId !== null || !canIncrease
                    }
                    aria-label={`Aumentar ${
                      product?.title ?? item.productId
                    }`}
                    onClick={() => {
                      void updateQuantity(
                        item.productId,
                        item.quantity + 1
                      );
                    }}
                  >
                    +
                  </button>
                </div>

                <p className={styles.subtotal}>
                  {product
                    ? formatarPreco(subtotal)
                    : "—"}
                </p>

                <button
                  type="button"
                  className={styles.remover}
                  disabled={busyId !== null}
                  onClick={() => {
                    void removeItem(item.productId);
                  }}
                >
                  Remover
                </button>
              </div>
            );
          })}
        </div>

        <div className={`card ${styles.resumo}`}>
          <div className={styles.total}>
            <span>Total</span>
            <strong>{formatarPreco(total)}</strong>
          </div>

          {hasStockProblem && (
            <p className={styles.avisoEstoque}>
              Revise os produtos sem estoque suficiente.
            </p>
          )}

          {canCheckout ? (
            <Link
              href={
                user
                  ? "/checkout"
                  : "/entrar?next=/checkout"
              }
              className={`botao ${styles.finalizar}`}
            >
              Finalizar compra
            </Link>
          ) : (
            <button
              type="button"
              className={`botao ${styles.finalizar}`}
              disabled
            >
              {authLoading
                ? "Verificando sessão..."
                : hasStockProblem
                  ? "Revise o estoque"
                  : "Finalizar compra"}
            </button>
          )}

          {authError && (
            <p className={styles.avisoEstoque}>
              Não foi possível verificar sua sessão.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
