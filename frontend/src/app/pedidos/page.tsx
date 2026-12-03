"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "./page.module.css";
import { apiRequest, type Order } from "@/services/api";
import { formatarData } from "@/utils/formatarData";
import { formatarPreco } from "@/utils/formatarPreco";

export default function MeusPedidos() {
  const [pedidos, setPedidos] = useState<Order[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    async function carregarPedidos() {
      try {
        const resposta = await apiRequest<Order[]>("/api/orders");
        setPedidos(resposta);
      } catch (error) {
        setErro(
          error instanceof Error
            ? error.message
            : "Não foi possível carregar os pedidos."
        );
      } finally {
        setCarregando(false);
      }
    }

    void carregarPedidos();
  }, []);

  if (carregando) {
    return (
      <div>
        <h2 className={styles.titulo}>Meus pedidos</h2>
        <p>Carregando pedidos...</p>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="card">
        <h2>Meus pedidos</h2>
        <p role="alert">{erro}</p>
      </div>
    );
  }

  if (pedidos.length === 0) {
    return (
      <div className="card">
        <h2>Meus pedidos</h2>
        <p>Você ainda não fez nenhum pedido.</p>
        <Link href="/" className={styles.linkCatalogo}>
          Ver produtos
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h2 className={styles.titulo}>Meus pedidos</h2>

      <div className={styles.lista}>
        {pedidos.map((pedido, posicao) => {
          const pagamento = pedido.payments[0];
          const numeroDoPedido = String(pedido.id).padStart(3, "0");
          const statusFormatado =
            pedido.status[0].toUpperCase() + pedido.status.slice(1);
          const ehOMaisRecente = posicao === 0;

          return (
            <details key={pedido.id} className="card" open={ehOMaisRecente}>
              <summary className={styles.cabecalho}>
                <strong>Pedido #{numeroDoPedido}</strong>
                <span className={styles.data}>
                  {formatarData(pedido.createdAt)}
                </span>
                <span className={styles.status}>{statusFormatado}</span>
                <strong className={styles.total}>
                  {formatarPreco(pedido.totalAmount)}
                </strong>
              </summary>

              <table className={styles.tabela}>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qtd</th>
                    <th>Preço un.</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {pedido.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.productTitle}</td>
                      <td>{item.quantity}</td>
                      <td>{formatarPreco(item.unitPrice)}</td>
                      <td>{formatarPreco(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <p className={styles.entrega}>
                Entrega: {pedido.shippingAddressSnapshot} · Pagamento:{" "}
                {pagamento?.method}
              </p>
            </details>
          );
        })}
      </div>
    </div>
  );
}
