import { ProductRepository } from "./product.repository";
import type { ProductFilters } from "./product.types";

export class CatalogService {
  constructor(private repository: ProductRepository) {}


  //Listar produtos com filtros e paginação.
  async getProducts(
    filters: ProductFilters = {},
    page = 1,
    limit = 24
  ) {
    this.validatePriceRange(filters);

    const { priceOrder } = filters;

    if (
      priceOrder !== undefined &&
      priceOrder !== "asc" &&
      priceOrder !== "desc"
    ) {
      throw new Error("Ordenação inválida.");
    }

    return this.repository.findProducts(
      filters,
      page,
      limit
    );
  }

  async getSuggestions(filters: ProductFilters) {
    this.validatePriceRange(filters);
    const search = filters.search?.trim() ?? "";

    if (search.length < 3) {
      return [];
    }

    return this.repository.findSuggestions(search, filters);
  }

  private validatePriceRange({ minPrice, maxPrice }: ProductFilters) {
    if (
      minPrice !== undefined &&
      (!Number.isFinite(minPrice) || minPrice < 0)
    ) {
      throw new Error("Preço mínimo inválido.");
    }

    if (
      maxPrice !== undefined &&
      (!Number.isFinite(maxPrice) || maxPrice < 0)
    ) {
      throw new Error("Preço máximo inválido.");
    }

    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      throw new Error("O preço mínimo não pode superar o máximo.");
    }
  }

  // Buscar um produto específico
  async getProductById(id: string) {
    return this.repository.findProductById(id);
  }

  // Listar categorias
  async getCategories() {
    return this.repository.findCategories();
  }

  // Buscar informações dos filtros do catálogo
  async getFilterOptions() {
    const brands = await this.repository.findBrands();
    const maxPrice = await this.repository.findMaxPrice();

    return {
      brands,
      maxPrice
    };
  }

  // Buscar vários produtos
  async getProductsByIds(ids: string[]) {
    return this.repository.findProductsByIds(ids);
  }
}
