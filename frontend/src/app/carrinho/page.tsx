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

import {
  apiRequest,
  fetchBatch,
  type CartResponse,
  type CatalogProduct,
  type StockLevel
} from "@/services/api";

type CartDetails = {
  products: Record<string, CatalogProduct>;
  inventory: Record<string, number>;
};

// Recupera os detalhes dos itens armazenados no Redis.
async function getCartDetails(
  cart: CartResponse
): Promise<CartDetails> {
  const ids = cart.items.map((item) => item.productId);

  if (ids.length === 0) {
    return {
      products: {},
      inventory: {}
    };
  }

  // MongoDB: nomes, preços e imagens.
  // PostgreSQL: quantidades disponíveis.
  const [products, stocks] = await Promise.all([
    fetchBatch<CatalogProduct>("/api/products/batch", ids),
    fetchBatch<StockLevel>("/api/inventory/batch", ids)
  ]);

  return {
    products: Object.fromEntries(
      products.map((product) => [product._id, product])
    ),
    inventory: Object.fromEntries(
      stocks.map((stock) => [
        stock.productId,
        stock.quantityAvailable
      ])
    )
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Ocorreu um erro inesperado.";
}

export default function Carrinho() {
  const [cart, setCart] = useState<CartResponse | null>(null);

  const [products, setProducts] = useState<
    Record<string, CatalogProduct>
  >({});

  const [inventory, setInventory] = useState<
    Record<string, number>
  >({});

  const [loading, setLoading] = useState(true);

  const [busyId, setBusyId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);

  // ==========================================
  // 1. CARREGAR O CARRINHO AO ABRIR A PÁGINA
  // ==========================================

  useEffect(() => {
    let active = true;

    async function loadCart() {
      try {
        const currentCart = await apiRequest<CartResponse>(
          "/api/cart"
        );

        const details = await getCartDetails(currentCart);

        if (!active) {
          return;
        }

        setCart(currentCart);
        setProducts(details.products);
        setInventory(details.inventory);
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadCart();

    return () => {
      active = false;
    };
  }, []);

  // ==========================================
  // 2. ATUALIZAR A QUANTIDADE NO REDIS
  // ==========================================

  async function updateQuantity(
    productId: string,
    quantity: number
  ) {
    if (busyId !== null) {
      return;
    }

    setBusyId(productId);
    setError(null);

    try {
      const updatedCart = await apiRequest<CartResponse>(
        `/api/cart/items/${encodeURIComponent(productId)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ quantity })
        }
      );

      const details = await getCartDetails(updatedCart);

      setCart(updatedCart);
      setProducts(details.products);
      setInventory(details.inventory);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  // ==========================================
  // 3. REMOVER UM PRODUTO DO REDIS
  // ==========================================

  async function removeItem(productId: string) {
    if (busyId !== null) {
      return;
    }

    setBusyId(productId);
    setError(null);

    try {
      const updatedCart = await apiRequest<CartResponse>(
        `/api/cart/items/${encodeURIComponent(productId)}`,
        {
          method: "DELETE"
        }
      );

      const details = await getCartDetails(updatedCart);

      setCart(updatedCart);
      setProducts(details.products);
      setInventory(details.inventory);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  // ==========================================
  // 4. ESTADOS DE CARREGAMENTO E ERRO
  // ==========================================

  if (loading) {
    return (
      <div>
        <h2 className={styles.titulo}>Meu carrinho</h2>
        <p>Carregando seu carrinho...</p>
      </div>
    );
  }

  if (cart === null) {
    return (
      <div>
        <h2 className={styles.titulo}>Meu carrinho</h2>

        <p className={styles.erro} role="alert">
          {error ?? "Não foi possível carregar o carrinho."}
        </p>

        <button
          type="button"
          className="botao"
          onClick={() => window.location.reload()}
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

  // ==========================================
  // 5. CALCULAR O TOTAL
  // ==========================================

  const total = cart.items.reduce((sum, item) => {
    const product = products[item.productId];

    if (!product) {
      return sum;
    }

    return sum + product.price * item.quantity;
  }, 0);

  // Verifica se há produtos ausentes ou sem estoque.
  // A verificação definitiva ocorre no checkout.
  const hasStockProblem = cart.items.some((item) => {
    const product = products[item.productId];
    const available = inventory[item.productId];

    return (
      !product ||
      available === undefined ||
      item.quantity > available
    );
  });

  // ==========================================
  // 6. EXIBIR O CARRINHO
  // ==========================================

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
                      title={product?.title ?? item.productId}
                      categoryId={product?.category.slug ?? ""}
                    />
                  )}
                </div>

                <div className={styles.nome}>
                  <p>
                    {product?.title ?? "Produto indisponível"}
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
                    onClick={() =>
                      void updateQuantity(
                        item.productId,
                        item.quantity - 1
                      )
                    }
                    aria-label={`Diminuir quantidade de ${
                      product?.title ?? item.productId
                    }`}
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
                    onClick={() =>
                      void updateQuantity(
                        item.productId,
                        item.quantity + 1
                      )
                    }
                    aria-label={`Aumentar quantidade de ${
                      product?.title ?? item.productId
                    }`}
                  >
                    +
                  </button>
                </div>

                <p className={styles.subtotal}>
                  {product ? formatarPreco(subtotal) : "—"}
                </p>

                <button
                  type="button"
                  className={styles.remover}
                  disabled={busyId !== null}
                  onClick={() =>
                    void removeItem(item.productId)
                  }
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

          {hasStockProblem ? (
            <button
              type="button"
              className={`botao ${styles.finalizar}`}
              disabled
            >
              Finalizar compra
            </button>
          ) : (
            <Link href="/checkout" className={`botao ${styles.finalizar}`}>
              Finalizar compra
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
