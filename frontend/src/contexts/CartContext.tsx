//considera mudanças de usuário: quando alguém faz login ou logout, 
//o carrinho precisa ser consultado novamente, porque a chave utilizada no Redis pode mudar

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode
} from "react";

import {
  apiRequest,
  type CartResponse
} from "@/services/api";

import { useAuth } from "@/contexts/AuthContext";

interface CartSnapshot {
  scope: string;
  cart: CartResponse | null;
  error: string | null;
}

interface CartContextValue {
  cart: CartResponse | null;
  loading: boolean;
  error: string | null;
  refreshCart: () => Promise<CartResponse>;
  applyCart: (cart: CartResponse) => void;
}

const CartContext = createContext<CartContextValue | null>(
  null
);

export function CartProvider({
  children
}: {
  children: ReactNode;
}) {
  const {
    user,
    loading: authLoading,
    authError
  } = useAuth();

  // Diferencia visitante, usuário logado
  // e autenticação ainda não verificada.
  const scope = authLoading
    ? "checking"
    : authError
      ? "unavailable"
      : user
        ? `user:${user.id}`
        : "guest";

  const [snapshot, setSnapshot] = useState<CartSnapshot>({
    scope: "initial",
    cart: null,
    error: null
  });

  // Impede respostas antigas de sobrescrever
  // operações mais recentes.
  const requestId = useRef(0);

  const refreshCart = useCallback(async () => {
    const currentRequest = ++requestId.current;

    try {
      const result = await apiRequest<CartResponse>(
        "/api/cart"
      );

      if (currentRequest === requestId.current) {
        setSnapshot({
          scope,
          cart: result,
          error: null
        });
      }

      return result;
    } catch (error) {
      if (currentRequest === requestId.current) {
        setSnapshot({
          scope,
          cart: null,
          error:
            error instanceof Error
              ? error.message
              : "Falha ao consultar o carrinho."
        });
      }

      throw error;
    }
  }, [scope]);

  // Consulta o carrinho inicialmente e quando
  // o usuário faz login ou logout.
  useEffect(() => {
    if (
      scope === "checking" ||
      scope === "unavailable"
    ) {
      return;
    }

    let active = true;
    const currentRequest = ++requestId.current;

    void apiRequest<CartResponse>("/api/cart")
      .then((result) => {
        if (
          !active ||
          currentRequest !== requestId.current
        ) {
          return;
        }

        setSnapshot({
          scope,
          cart: result,
          error: null
        });
      })
      .catch((error: unknown) => {
        if (
          !active ||
          currentRequest !== requestId.current
        ) {
          return;
        }

        setSnapshot({
          scope,
          cart: null,
          error:
            error instanceof Error
              ? error.message
              : "Falha ao consultar o carrinho."
        });
      });

    return () => {
      active = false;
    };
  }, [scope]);

  // Atualiza o estado com a resposta já devolvida
  // por POST, PATCH ou DELETE.
  const applyCart = useCallback(
    (updatedCart: CartResponse) => {
      ++requestId.current;

      setSnapshot({
        scope,
        cart: updatedCart,
        error: null
      });
    },
    [scope]
  );

  // Só exibe dados pertencentes ao usuário atual.
  const current =
    snapshot.scope === scope ? snapshot : null;

  const cart = current?.cart ?? null;

  const loading =
    scope === "checking" ||
    (scope !== "unavailable" && current === null);

  const error =
    scope === "unavailable"
      ? authError
      : current?.error ?? null;

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        error,
        refreshCart,
        applyCart
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error(
      "useCart deve estar dentro de CartProvider."
    );
  }

  return context;
}
