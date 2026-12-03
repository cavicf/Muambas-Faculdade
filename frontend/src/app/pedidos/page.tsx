
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import styles from "./page.module.css";

import { apiRequest } from "@/services/api";
import type { Order } from "@/services/checkout";

import { formatarData } from "@/utils/formatarData";
import { formatarPreco } from "@/utils/formatarPreco";

export default function MeusPedidos() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [retryCount, setRetryCount] = useState(0);

  // ==========================================
  // 1. CONSULTAR PEDIDOS NO POSTGRESQL
  // ==========================================

  useEffect(() => {
    let active = true;

    void apiRequest<Order[]>("/api/orders")
      .then((result) => {
        if (!active) return;

        setOrders(result);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar seus pedidos."
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [retryCount]);

  // ==========================================
  // 2. ESTADO DE CARREGAMENTO
  // ==========================================

  if (loading) {
    return (
      <div>
        <h2 className={styles.titulo}>
          Meus pedidos
        </h2>

        <p>Carregando histórico de pedidos...</p>
      </div>
    );
  }

  // ==========================================
  // 3. TRATAMENTO DE ERROS
  // ==========================================

  if (error) {
    return (
      <div className="card">
        <h2>Meus pedidos</h2>

        <p
          role="alert"
          style={{
            color: "var(--vermelho)",
            marginTop: 12
          }}
        >
          {error}
        </p>

        <button
          type="button"
          className="botao"
          style={{ marginTop: 16 }}
          onClick={() => {
            setLoading(true);
            setError(null);
            setRetryCount((current) => current + 1);
          }}
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  // ==========================================
  // 4. USUÁRIO SEM PEDIDOS
  // ==========================================

  if (orders.length === 0) {
    return (
      <div className="card">
        <h2>Meus pedidos</h2>

        <p style={{ marginTop: 12 }}>
          Você ainda não fez nenhum pedido.
        </p>

        <Link
          href="/"
          className={styles.linkCatalogo}
        >
          Ver produtos
        </Link>
      </div>
    );
  }

  // Exibir pedidos mais recentes primeiro.
  const sortedOrders = [...orders].sort(
    (a, b) => b.id - a.id
  );

  // ==========================================
  // 5. HISTÓRICO REAL DE PEDIDOS
  // ==========================================

  return (
    <div>
      <h2 className={styles.titulo}>
        Meus pedidos
      </h2>

      <div className={styles.lista}>
        {sortedOrders.map((order, index) => {
          const numero = String(order.id).padStart(
            3,
            "0"
          );

          const statusFormatado =
            order.status.charAt(0).toUpperCase() +
            order.status.slice(1);

          const paymentMethods = order.payments
            .map((payment) => payment.method)
            .join(", ");

          return (
            <details
              key={order.id}
              className="card"
              open={index === 0}
            >
              <summary className={styles.cabecalho}>
                <strong>
                  Pedido #{numero}
                </strong>

                <span className={styles.data}>
                  {formatarData(order.createdAt)}
                </span>

                <span className={styles.status}>
                  {statusFormatado}
                </span>

                <strong className={styles.total}>
                  {formatarPreco(order.totalAmount)}
                </strong>
              </summary>

              <table className={styles.tabela}>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qtd.</th>
                    <th>Preço un.</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>

                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.productTitle}</td>

                      <td>{item.quantity}</td>

                      <td>
                        {formatarPreco(item.unitPrice)}
                      </td>

                      <td>
                        {formatarPreco(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <p className={styles.entrega}>
                Entrega:{" "}
                {order.shippingAddressSnapshot}
              </p>

              <p className={styles.entrega}>
                Pagamento:{" "}
                {paymentMethods || "Não informado"}
              </p>

              {order.payments.map((payment) => (
                <p
                  key={payment.id}
                  className={styles.entrega}
                >
                  {payment.method}: {payment.status}
                </p>
              ))}
            </details>
          );
        })}
      </div>
    </div>
  );
}
