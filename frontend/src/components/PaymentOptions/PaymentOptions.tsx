"use client";

import styles from "./PaymentOptions.module.css";

const formasDePagamento = ["Pix", "Cartão", "Boleto"];

type PaymentOptionsProps = {
  formaSelecionada: string;
  onSelecionar: (forma: string) => void;
};

export default function PaymentOptions({
  formaSelecionada,
  onSelecionar
}: PaymentOptionsProps) {
  return (
    <div className={styles.opcoes}>
      {formasDePagamento.map((forma) => (
        <button
          key={forma}
          type="button"
          className={
            forma === formaSelecionada ? styles.opcaoSelecionada : styles.opcao
          }
          onClick={() => onSelecionar(forma)}
        >
          {forma}
        </button>
      ))}
    </div>
  );
}
