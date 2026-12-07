import type { MockShopProduct, MockShopResponse } from "./mockshop.types";

import type { Store } from "./store.config";

// Consulta de extração de dados dos endpoints da Shopify em GraphQL
const PRODUCTS_QUERY = `
  query GetProducts($first: Int!, $after: String) {
    products(first: $first, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }

      nodes {
        id
        title
        description
        vendor
        productType
        tags
        availableForSale

        priceRange {
          minVariantPrice {
            amount
            currencyCode
          }
        }

        images(first: 1) {
          nodes {
            url
          }
        }
      }
    }
  }
`;

export async function fetchProducts(store: Store): Promise<MockShopProduct[]> {
  const products: MockShopProduct[] = [];
  const cursors = new Set<string>();
  let after: string | null = null;

  while (true) {
    const response = await fetch(store.url, {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        query: PRODUCTS_QUERY,
        variables: { first: 100, after }
      })
    });

    if (!response.ok) {
      throw new Error(`Erro HTTP ${response.status} na loja ${store.id}`);
    }

    const result = (await response.json()) as MockShopResponse;

    if (result.errors?.length || !result.data) {
      throw new Error(
        `Erro GraphQL na loja ${store.id}: ${JSON.stringify(result.errors)}`
      );
    }

    const { nodes, pageInfo } = result.data.products;
    products.push(...nodes);

    if (!pageInfo.hasNextPage) {
      console.log(`[${store.id}] ${products.length} produtos extraídos`);
      return products;
    }

    const nextCursor = pageInfo.endCursor;

    if (!nextCursor || cursors.has(nextCursor)) {
      throw new Error(`Cursor de paginação inválido na loja ${store.id}`);
    }

    cursors.add(nextCursor);
    after = nextCursor;
  }
}
