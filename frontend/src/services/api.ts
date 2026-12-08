
const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:3001";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface CartResponse {
  items: CartItem[];
  totalItems: number;
}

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

export interface PaginatedProducts {
  items: CatalogProduct[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface StockLevel {
  productId: string;
  quantityAvailable: number;
  updatedAt: string;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);

  if (
    options.body &&
    !headers.has("Content-Type")
  ) {
    headers.set(
      "Content-Type",
      "application/json"
    );
  }

  const response = await fetch(
    `${API_URL}${path}`,
    {
      ...options,
      headers,
      credentials: "include",
      cache: "no-store"
    }
  );

  let data: unknown = null;

  try {
    data = await response.json();
  } catch {
    // Resposta sem corpo JSON, como HTTP 204.
  }

  
  if (!response.ok) {
    let message = `Erro HTTP ${response.status}`;
    let details: unknown = undefined;

    if (
      data !== null &&
      typeof data === "object" &&
      !Array.isArray(data)
    ) {
      const errorData = data as Record<string, unknown>;

      if (typeof errorData.error === "string") {
        message = errorData.error;
      }

      details = errorData.details;
    }

    throw new ApiError(
      response.status,
      message,
      details
    );
  }


  return data as T;
}

export async function fetchBatch<T>(
  path: string,
  ids: string[]
): Promise<T[]> {
  const results: T[] = [];

  for (
    let index = 0;
    index < ids.length;
    index += 100
  ) {
    const batchIds = ids.slice(
      index,
      index + 100
    );

    const batch = await apiRequest<T[]>(
      path,
      {
        method: "POST",
        body: JSON.stringify({
          ids: batchIds
        })
      }
    );

    results.push(...batch);
  }

  return results;
}

// MongoDB: categorias do catálogo.
export interface CategorySummary {
  _id: string;
  name: string;
  productCount: number;
}

// MongoDB: opções de filtragem dos produtos.
export interface FilterOptions {
  brands: string[];
  maxPrice: number;
}
