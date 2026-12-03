
"use client";

import styles from "./PaymentOptions.module.css";

import type {
  PaymentMethod
} from "@/services/checkout";

interface PaymentOptionsProps {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  disabled?: boolean;
}

const formasDePagamento: PaymentMethod[] = [
  "Pix",
  "Cartão",
  "Boleto"
];

export default function PaymentOptions({
  value,
  onChange,
  disabled = false
}: PaymentOptionsProps) {
  return (
    <div
      className={styles.opcoes}
      role="group"
      aria-label="Forma de pagamento"
    >
      {formasDePagamento.map((forma) => (
        <button
          key={forma}
          type="button"
          disabled={disabled}
          aria-pressed={value === forma}
          className={
            value === forma
              ? styles.opcaoSelecionada
              : styles.opcao
          }
          onClick={() => onChange(forma)}
        >
          {forma}
        </button>
      ))}
    </div>
  );
}
