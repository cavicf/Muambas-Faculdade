
"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@/contexts/AuthContext";

type ProtectedDestination = "/checkout" | "/pedidos";

interface RequireAuthProps {
  children: ReactNode;
  next: ProtectedDestination;
}

export default function RequireAuth({
  children,
  next
}: RequireAuthProps) {
  const router = useRouter();

  const {
    user,
    loading,
    authError,
    refreshAuth
  } = useAuth();

  // Redireciona visitantes para o login.
  useEffect(() => {
    if (!loading && !authError && !user) {
      router.replace(
        `/entrar?next=${encodeURIComponent(next)}`
      );
    }
  }, [loading, authError, user, next, router]);

  if (loading) {
    return <p>Verificando autenticação...</p>;
  }

  if (authError) {
    return (
      <div className="card">
        <p role="alert">
          Não foi possível verificar sua sessão.
        </p>

        <button
          type="button"
          className="botao"
          style={{ marginTop: 12 }}
          onClick={() =>
            void refreshAuth().catch(() => {})
          }
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!user) {
    return <p>Redirecionando para o login...</p>;
  }

  return <>{children}</>;
}
