
const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

// Permite identificar erros HTTP, como 401 e 409.
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// Redis: item do carrinho.
export interface CartItem {
  productId: string;
  quantity: number;
}

// Redis: resposta completa do carrinho.
export interface CartResponse {
  items: CartItem[];
  totalItems: number;
}

// MongoDB: informações do catálogo.
export interface CatalogProduct {
  _id: string;
  title: string;
  description: string;
  brand: string;
  price: number;
  image: string;
  availabilityStatus: "Em estoque" | "Esgotado";
  category: {
    slug: string;
    name: string;
  };
}

// MongoDB: categoria com a quantidade de produtos
export interface CategorySummary {
    _id: string;
    name: string;
    productCount: number;
  }

  // MongoDB: opções dos filtros do catálogo
  export interface FilterOptions {
    brands: string[];
    maxPrice: number;
  }

// PostgreSQL: estoque oficial.
export interface StockLevel {
  productId: string;
  quantityAvailable: number;
  updatedAt: string;
}

// PostgreSQL: endereço de entrega do usuário.
export interface Address {
  id: number;
  recipientName: string;
  street: string;
  streetNumber: string;
  complement: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  postalCode: string;
}

// PostgreSQL: item de um pedido.
export interface OrderItem {
  id: number;
  productId: string;
  productTitle: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

// PostgreSQL: pagamento simulado de um pedido.
export interface Payment {
  id: number;
  method: "Pix" | "Cartão" | "Boleto";
  amount: number;
  status: string;
  createdAt: string;
}

// PostgreSQL: pedido com seus itens e pagamentos.
export interface Order {
  id: number;
  status: string;
  totalAmount: number;
  addressId: number;
  shippingAddressSnapshot: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  payments: Payment[];
}

// Realiza requisições ao backend.
// Os cookies identificam visitantes e usuários logados.
export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store"
  });

  let data: unknown = null;

  try {
    data = await response.json();
  } catch {
    // Algumas respostas não possuem JSON.
  }

  if (!response.ok) {
    const message =
      data !== null &&
      typeof data === "object" &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : `Erro HTTP ${response.status}`;

    throw new ApiError(response.status, message);
  }

  return data as T;
}

// Consulta vários produtos ou estoques.
// Divide os IDs em grupos de até 100.
export async function fetchBatch<T>(
  path: string,
  ids: string[]
): Promise<T[]> {
  const results: T[] = [];

  for (let i = 0; i < ids.length; i += 100) {
    const batchIds = ids.slice(i, i + 100);

    const batch = await apiRequest<T[]>(path, {
      method: "POST",
      body: JSON.stringify({ ids: batchIds })
    });

    results.push(...batch);
  }

  return results;
}
