
"use client";

import {
  useState,
  type FormEvent
} from "react";

import { useRouter } from "next/navigation";

import styles from "./page.module.css";

import { useAuth } from "@/contexts/AuthContext";

export default function Entrar() {
  const router = useRouter();

  const {
    user,
    loading: authLoading,
    login,
    register
  } = useAuth();

  const [estaCadastrando, setEstaCadastrando] =
    useState(false);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [success, setSuccess] =
    useState<string | null>(null);

  // ==========================================
  // DESTINO APÓS O LOGIN
  // ==========================================

  function getRedirectPath(): string {
    const params = new URLSearchParams(
      window.location.search
    );

    const next = params.get("next");

    // Login necessário para finalizar a compra.
    if (next === "/checkout") {
      return "/checkout";
    }

    // Login necessário para consultar pedidos.
    if (next === "/pedidos") {
      return "/pedidos";
    }

    // Login pelo menu superior:
    // retorna ao catálogo, conforme o fluxograma.
    return "/";
  }

  // ==========================================
  // ALTERNAR LOGIN E CADASTRO
  // ==========================================

  function trocarModo(cadastro: boolean) {
    setEstaCadastrando(cadastro);
    setError(null);
    setSuccess(null);
  }

  // ==========================================
  // ENVIAR O FORMULÁRIO
  // ==========================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      // Cadastro de novo usuário.
      if (estaCadastrando) {
        await register({
          name,
          username,
          email,
          password
        });

        // O cadastro não autentica automaticamente.
        setEstaCadastrando(false);
        setPassword("");

        setSuccess(
          "Conta criada com sucesso. Agora faça login."
        );

        return;
      }

      // Login real no backend:
      // PostgreSQL + sessão Redis.
      await login(email, password);

      // O CartProvider consultará automaticamente
      // o carrinho depois da mudança de usuário.
      router.replace(getRedirectPath());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível concluir a operação."
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ==========================================
  // CARREGAMENTO
  // ==========================================

  if (authLoading) {
    return <p>Verificando sua sessão...</p>;
  }

  // ==========================================
  // USUÁRIO JÁ LOGADO
  // ==========================================

  if (user) {
    return (
      <div className={`card ${styles.formulario}`}>
        <h2>Você já está logado</h2>

        <p>Olá, {user.name}.</p>

        <button
          type="button"
          className="botao"
          onClick={() =>
            router.replace(getRedirectPath())
          }
        >
          Continuar
        </button>
      </div>
    );
  }

  // ==========================================
  // LOGIN / CADASTRO
  // ==========================================

  return (
    <form
      className={`card ${styles.formulario}`}
      onSubmit={(event) => void handleSubmit(event)}
    >
      <div className={styles.abas}>
        <button
          type="button"
          className={
            estaCadastrando
              ? styles.aba
              : styles.abaSelecionada
          }
          onClick={() => trocarModo(false)}
        >
          Entrar
        </button>

        <button
          type="button"
          className={
            estaCadastrando
              ? styles.abaSelecionada
              : styles.aba
          }
          onClick={() => trocarModo(true)}
        >
          Cadastrar
        </button>
      </div>

      {estaCadastrando && (
        <>
          <input
            className="campoBusca"
            type="text"
            placeholder="Nome completo"
            aria-label="Nome completo"
            autoComplete="name"
            maxLength={150}
            required
            value={name}
            onChange={(event) =>
              setName(event.target.value)
            }
          />

          <input
            className="campoBusca"
            type="text"
            placeholder="Nome de usuário"
            aria-label="Nome de usuário"
            autoComplete="username"
            minLength={3}
            maxLength={80}
            pattern="[A-Za-z0-9_.]{3,80}"
            title="Use de 3 a 80 caracteres: letras, números, ponto ou underline."
            required
            value={username}
            onChange={(event) =>
              setUsername(event.target.value)
            }
          />
        </>
      )}

      <input
        className="campoBusca"
        type="email"
        placeholder="E-mail"
        aria-label="E-mail"
        autoComplete="email"
        maxLength={255}
        required
        value={email}
        onChange={(event) =>
          setEmail(event.target.value)
        }
      />

      <input
        className="campoBusca"
        type="password"
        placeholder="Senha"
        aria-label="Senha"
        autoComplete={
          estaCadastrando
            ? "new-password"
            : "current-password"
        }
        minLength={
          estaCadastrando ? 6 : undefined
        }
        maxLength={
          estaCadastrando ? 72 : undefined
        }
        required
        value={password}
        onChange={(event) =>
          setPassword(event.target.value)
        }
      />

      {error && (
        <p className={styles.erro} role="alert">
          {error}
        </p>
      )}

      {success && (
        <p className={styles.sucesso} role="status">
          {success}
        </p>
      )}

      <button
        type="submit"
        className="botao"
        disabled={submitting}
      >
        {submitting
          ? "Processando..."
          : estaCadastrando
            ? "Criar conta"
            : "Entrar"}
      </button>
    </form>
  );
}
