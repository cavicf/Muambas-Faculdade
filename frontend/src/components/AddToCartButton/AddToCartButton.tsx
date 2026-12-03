"use client";

import { useState } from "react";
import styles from "./AddToCartButton.module.css";
import { useCart } from "@/contexts/CartContext";
import { apiRequest, type CartResponse } from "@/services/api";

type AddToCartButtonProps = {
  productId: string;
  esgotado: boolean;
  quantidadeMaxima?: number;
};

export default function AddToCartButton({
  productId,
  esgotado,
  quantidadeMaxima
}: AddToCartButtonProps) {
  const { applyCart } = useCart();

  const [quantidade, setQuantidade] = useState(1);
  const [adicionando, setAdicionando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const mostrarQuantidade = quantidadeMaxima !== undefined;

  function alterarQuantidade(valor: number) {
    const limite = quantidadeMaxima ?? 1;
    setQuantidade(Math.min(Math.max(valor, 1), limite));
  }

  async function adicionar() {
    setAdicionando(true);
    setMensagem(null);
    setErro(null);

    try {
      const carrinho = await apiRequest<CartResponse>("/api/cart/items", {
        method: "POST",
        body: JSON.stringify({ productId, quantity: quantidade })
      });

      applyCart(carrinho);
      setMensagem("Adicionado ao carrinho!");
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível adicionar ao carrinho."
      );
    } finally {
      setAdicionando(false);
    }
  }

  return (
    <div className={styles.areaCompra}>
      <div className={styles.compra}>
        {mostrarQuantidade && (
          <input
            type="number"
            aria-label="Quantidade"
            className={`campoBusca ${styles.quantidade}`}
            min={1}
            max={quantidadeMaxima}
            value={quantidade}
            disabled={esgotado || adicionando}
            onChange={(evento) =>
              alterarQuantidade(Number(evento.target.value))
            }
          />
        )}

        <button
          type="button"
          className={mostrarQuantidade ? "botao" : `botao ${styles.botaoLargo}`}
          disabled={esgotado || adicionando}
          onClick={() => void adicionar()}
        >
          {adicionando
            ? "Adicionando..."
            : mostrarQuantidade
              ? "Adicionar ao carrinho"
              : "Adicionar"}
        </button>
      </div>

      {mensagem && <p className={styles.mensagem}>{mensagem}</p>}

      {erro && (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}
