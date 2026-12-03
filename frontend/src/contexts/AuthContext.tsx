//Permitirá que o cabeçalho saiba quem está logado, que a tela /entrar altere 
//o estado após o login e que o checkout confira se o usuário está autenticado.

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from "react";

import { apiRequest, ApiError } from "@/services/api";

// Usuário público retornado pelo PostgreSQL.
export interface AuthUser {
  id: number;
  name: string;
  username: string;
  email: string;
  createdAt: string;
}

interface RegisterInput {
  name: string;
  username: string;
  email: string;
  password: string;
}

interface LoginResponse {
  user: AuthUser;
  expiresAt: string;
  mergedCartItems: number;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  authError: string | null;

  login: (
    email: string,
    password: string
  ) => Promise<LoginResponse>;

  register: (data: RegisterInput) => Promise<AuthUser>;

  logout: () => Promise<void>;

  refreshAuth: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(
  null
);

export function AuthProvider({
  children
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(
    null
  );

  // Verifica o cookie de sessão existente.
  const refreshAuth = useCallback(async () => {
    try {
      const currentUser = await apiRequest<AuthUser>(
        "/api/auth/me"
      );

      setUser(currentUser);
      setAuthError(null);

      return currentUser;
    } catch (error) {
      // 401: visitante sem login.
      if (
        error instanceof ApiError &&
        error.status === 401
      ) {
        setUser(null);
        setAuthError(null);
        return null;
      }

      const message =
        error instanceof Error
          ? error.message
          : "Não foi possível verificar a sessão.";

      setAuthError(message);
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  // Verifica a sessão quando a aplicação é aberta.
  useEffect(() => {
    let active = true;

    void apiRequest<AuthUser>("/api/auth/me")
      .then((currentUser) => {
        if (!active) return;

        setUser(currentUser);
        setAuthError(null);
      })
      .catch((error: unknown) => {
        if (!active) return;

        if (
          error instanceof ApiError &&
          error.status === 401
        ) {
          setUser(null);
          setAuthError(null);
          return;
        }

        setAuthError(
          error instanceof Error
            ? error.message
            : "Não foi possível verificar a sessão."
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
  }, []);

  // Login real: PostgreSQL + sessão Redis.
  const login = useCallback(
    async (email: string, password: string) => {
      const result = await apiRequest<LoginResponse>(
        "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ email, password })
        }
      );

      setUser(result.user);
      setAuthError(null);

      return result;
    },
    []
  );

  // Cadastro real no PostgreSQL.
  // Não realiza login automaticamente.
  const register = useCallback(
    async (data: RegisterInput) => {
      return apiRequest<AuthUser>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(data)
      });
    },
    []
  );

  // Encerra a sessão Redis e limpa o usuário.
  const logout = useCallback(async () => {
    await apiRequest<void>("/api/auth/logout", {
      method: "POST"
    });

    setUser(null);
    setAuthError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        login,
        register,
        logout,
        refreshAuth
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Permite acessar o estado de autenticação
// de qualquer componente dentro do AuthProvider.
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth deve estar dentro de AuthProvider."
    );
  }

  return context;
}
