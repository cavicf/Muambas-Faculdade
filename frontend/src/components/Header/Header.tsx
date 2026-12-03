
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import styles from "./Header.module.css";

import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";

export default function Header() {
  const router = useRouter();

  const {
    user,
    loading: authLoading,
    authError,
    logout,
    refreshAuth
  } = useAuth();

  const {
    cart,
    loading: cartLoading
  } = useCart();

  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Agora a quantidade vem do Redis.
  const quantidadeCarrinho = cart?.totalItems ?? 0;

  // Exibe apenas o primeiro nome do usuário.
  const primeiroNome = user?.name.split(" ")[0] ?? "";

  async function handleLogout() {
    if (signingOut) {
      return;
    }

    setSigningOut(true);
    setError(null);

    try {
      // Encerra a sessão no backend.
      await logout();

      // O CartProvider identificará a mudança
      // de usuário e consultará o carrinho visitante.
      router.replace("/");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível sair da conta."
      );
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className={styles.header}>
      <div className={styles.faixa}></div>

      <div className={styles.conteudo}>
        <Link href="/" className={styles.logo}>
          MUAMBAS{" "}
          <span className={styles.logoDestaque}>
            UNIFEI
          </span>
        </Link>

        <nav className={styles.menu}>
          <Link href="/">
            Catálogo
          </Link>

          <Link href="/pedidos">
            Meus pedidos
          </Link>

          <Link href="/carrinho">
            {cartLoading
              ? "Carrinho"
              : quantidadeCarrinho > 0
                ? `Carrinho (${quantidadeCarrinho})`
                : "Carrinho"}
          </Link>

          {authLoading ? (
            <span className={styles.usuario}>
              Verificando sessão...
            </span>
          ) : authError ? (
            <span className={styles.usuario}>
              Sessão indisponível

              <button
                type="button"
                className={styles.sair}
                onClick={() =>
                  void refreshAuth().catch(() => {})
                }
              >
                tentar novamente
              </button>
            </span>
          ) : user ? (
            <span className={styles.usuario}>
              Olá, {primeiroNome}

              <button
                type="button"
                className={styles.sair}
                disabled={signingOut}
                onClick={() => void handleLogout()}
              >
                {signingOut ? "Saindo..." : "sair"}
              </button>
            </span>
          ) : (
            <Link href="/entrar" className="botao">
              Entrar
            </Link>
          )}

          {error && (
            <span
              className={styles.usuario}
              role="alert"
            >
              {error}
            </span>
          )}
        </nav>
      </div>
    </header>
  );
}
