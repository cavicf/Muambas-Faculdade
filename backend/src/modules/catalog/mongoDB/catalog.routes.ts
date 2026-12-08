import { Router, type Request } from "express";
import { CatalogService } from "./catalog.service";
import type { ProductFilters } from "./product.types";

// ==============================================
// VALIDAÇÃO DOS PARÂMETROS DA API
// ==============================================

//Erros de parâmetros recebidos pela API.
class InvalidRequestError extends Error {}

//Valida parâmetros opcionais de texto.
function validateOptionalString(
  value: unknown,
  field: string
): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new InvalidRequestError(`${field} inválido.`);
  }

  return value.trim() || undefined;
}

//Valida parâmetros opcionais numéricos.
function validateOptionalNumber(
  value: unknown,
  field: string
): number | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string" || !value.trim()) {
    throw new InvalidRequestError(`${field} inválido.`);
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    throw new InvalidRequestError(`${field} inválido.`);
  }

  return number;
}

// ==============================================
// VALIDAÇÃO DOS PARÂMETROS DE PAGINAÇÃO
// ==============================================

//Quantidade fixa de produtos exibidos por página.
const PAGE_LIMIT = 24;

//Valida o número da página solicitado.
function validateOptionalInteger(
  value: unknown,
  field: string,
  min: number,
  max: number
): number | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (
    typeof value !== "string" ||
    !/^\d+$/.test(value)
  ) {
    throw new InvalidRequestError(`${field} inválido.`);
  }

  const number = Number(value);

  if (
    !Number.isSafeInteger(number) ||
    number < min ||
    number > max
  ) {
    throw new InvalidRequestError(`${field} inválido.`);
  }

  return number;
}

// ==============================================
// VALIDAÇÃO DOS FILTROS DO CATÁLOGO
// ==============================================

function readProductFilters(
  query: Request["query"]
): ProductFilters {
  const filters: ProductFilters = {
    category: validateOptionalString(
      query.category,
      "category"
    ),
    brand: validateOptionalString(
      query.brand,
      "brand"
    ),
    search: validateOptionalString(
      query.search,
      "search"
    ),
    minPrice: validateOptionalNumber(
      query.minPrice,
      "minPrice"
    ),
    maxPrice: validateOptionalNumber(
      query.maxPrice,
      "maxPrice"
    )
  };

  if (
    (filters.minPrice !== undefined &&
      filters.minPrice < 0) ||
    (filters.maxPrice !== undefined &&
      filters.maxPrice < 0) ||
    (filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice)
  ) {
    throw new InvalidRequestError(
      "Faixa de preço inválida."
    );
  }

  return filters;
}

// ==============================================
// ROTAS DO CATÁLOGO
// ==============================================

export function createCatalogRoutes(
  service: CatalogService
) {
  const router = Router();

  // ==========================================
  // LISTAR PRODUTOS COM PAGINAÇÃO
  // ==========================================

  //GET /api/products
  //Permite pesquisar, filtrar, ordenar e navegar pelas páginas do catálogo.
  //Parâmetro de paginação: page = página solicitada (padrão: 1).
  //Cada página retorna no máximo 24 produtos.
  //A paginação é executada no MongoDB.
  //A resposta contém os produtos da página e as informações necessárias para navegação.
  router.get("/products", async (req, res) => {
    try {
      //Valida a ordenação solicitada.
      const priceOrder = validateOptionalString(
        req.query.priceOrder,
        "priceOrder"
      );

      if (
        priceOrder !== undefined &&
        priceOrder !== "asc" &&
        priceOrder !== "desc"
      ) {
        throw new InvalidRequestError(
          "Ordenação inválida."
        );
      }

      //Número da página solicitada.
      const page = validateOptionalInteger(
        req.query.page,
        "page",
        1,
        1000000
      ) ?? 1;

      //Quantidade fixa de produtos por página.
      const limit = PAGE_LIMIT;

      //Filtros de pesquisa, categoria, marca e preço.
      const filters: ProductFilters = {
        ...readProductFilters(req.query),
        priceOrder
      };

      //Busca somente os produtos da página solicitada e retorna os metadados.
      const result = await service.getProducts(
        filters,
        page,
        limit
      );

      res.json(result);
    } catch (error) {
      if (error instanceof InvalidRequestError) {
        res.status(400).json({
          error: error.message
        });
        return;
      }

      console.error(error);

      res.status(500).json({
        error: "Erro ao consultar produtos."
      });
    }
  });

  // ==========================================
  // BUSCAR PRODUTOS PELOS IDs
  // ==========================================

  //POST /api/products/batch
  //Recupera os detalhes dos produtos utilizados no carrinho e no checkout.
  router.post("/products/batch", async (req, res) => {
    try {
      const ids = req.body?.ids;

      if (
        !Array.isArray(ids) ||
        ids.length > 100 ||
        !ids.every(
          (id) =>
            typeof id === "string" &&
            id.trim().length > 0
        )
      ) {
        res.status(400).json({
          error: "Informe um array válido de IDs."
        });

        return;
      }

      const products = await service.getProductsByIds(
        ids
      );

      res.json(products);
    } catch (error) {
      console.error(error);

      res.status(500).json({
        error: "Erro ao consultar produtos."
      });
    }
  });

  // ==========================================
  // FILTROS DISPONÍVEIS
  // ==========================================

  //GET /api/products/filters
  //Retorna as marcas e o preço máximo encontrados no catálogo.
  router.get("/products/filters", async (req, res) => {
    try {
      const options = await service.getFilterOptions();

      res.json(options);
    } catch (error) {
      console.error(error);

      res.status(500).json({
        error: "Erro ao consultar opções de filtros."
      });
    }
  });

  // ==========================================
  // SUGESTÕES DE PESQUISA
  // ==========================================

  //GET /api/products/suggestions
  //Sugere títulos para o campo de pesquisa.
  router.get("/products/suggestions", async (req, res) => {
    try {
      const suggestions = await service.getSuggestions(
        readProductFilters(req.query)
      );

      res.json(suggestions);
    } catch (error) {
      if (error instanceof InvalidRequestError) {
        res.status(400).json({
          error: error.message
        });
        return;
      }

      console.error(error);

      res.status(500).json({
        error: "Erro ao consultar sugestões."
      });
    }
  });

  // ==========================================
  // BUSCAR PRODUTO POR ID
  // ==========================================

  //GET /api/products/:id
  //Busca os detalhes de um único produto.
  router.get("/products/:id", async (req, res) => {
    try {
      const product = await service.getProductById(
        req.params.id
      );

      if (!product) {
        res.status(404).json({
          error: "Produto não encontrado."
        });
        return;
      }

      res.json(product);
    } catch (error) {
      console.error(error);

      res.status(500).json({
        error: "Erro ao consultar produto."
      });
    }
  });

  // ==========================================
  // LISTAR CATEGORIAS
  // ==========================================

  //GET /api/categories
  //Retorna as categorias e a quantidade total de produtos cadastrados em cada uma.
  router.get("/categories", async (req, res) => {
    try {
      const categories = await service.getCategories();

      res.json(categories);
    } catch (error) {
      console.error(error);

      res.status(500).json({
        error: "Erro ao consultar categorias."
      });
    }
  });

  return router;
}