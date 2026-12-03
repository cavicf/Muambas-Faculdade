//Utilizado pelo carrinho e pelo checkout.

import {
  fetchBatch,
  type CartResponse,
  type CatalogProduct,
  type StockLevel
} from "@/services/api";

export interface CartDetails {
  products: Record<string, CatalogProduct>;
  inventory: Record<string, number>;
}

// Busca títulos e preços no MongoDB,
// além do estoque oficial no PostgreSQL.
export async function loadCartDetails(
  cart: CartResponse
): Promise<CartDetails> {
  const ids = cart.items.map((item) => item.productId);

  if (ids.length === 0) {
    return {
      products: {},
      inventory: {}
    };
  }

  const [products, stocks] = await Promise.all([
    fetchBatch<CatalogProduct>(
      "/api/products/batch",
      ids
    ),
    fetchBatch<StockLevel>(
      "/api/inventory/batch",
      ids
    )
  ]);

  return {
    products: Object.fromEntries(
      products.map((product) => [
        product._id,
        product
      ])
    ),
    inventory: Object.fromEntries(
      stocks.map((stock) => [
        stock.productId,
        stock.quantityAvailable
      ])
    )
  };
}

// Calcula o total apresentado na interface.
// O backend recalcula o valor ao confirmar a compra.
export function calculateCartTotal(
  cart: CartResponse,
  details: CartDetails
): number {
  return cart.items.reduce((total, item) => {
    const product = details.products[item.productId];

    if (!product) {
      return total;
    }

    return total + product.price * item.quantity;
  }, 0);
}

// Identifica produtos inexistentes ou estoque insuficiente.
export function hasCartStockProblem(
  cart: CartResponse,
  details: CartDetails
): boolean {
  return cart.items.some((item) => {
    const product = details.products[item.productId];
    const available = details.inventory[item.productId];

    return (
      !product ||
      available === undefined ||
      item.quantity > available
    );
  });
}
