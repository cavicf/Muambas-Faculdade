import type { Db, Collection, Filter, Sort } from "mongodb";

import type { Product, ProductFilters, CategorySummary, PaginatedProducts } from "./product.types";

function escapeRegex(search: string): string {
  return search.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

export class ProductRepository {
  private collection: Collection<Product>;

  constructor(db: Db) {
    this.collection = db.collection<Product>("products");
  }

  private buildFilterQuery(filters: ProductFilters): Filter<Product> {
    const query: Filter<Product> = {};

    // Filtro por categoria
    if (filters.category) {
      query["category.slug"] = filters.category;
    }

    // Filtro por marca
    if (filters.brand) {
      query.brand = filters.brand;
    }

    // Filtro por faixa de preço
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      const priceFilter: {
        $gte?: number;
        $lte?: number;
      } = {};

      if (filters.minPrice !== undefined) {
        priceFilter.$gte = filters.minPrice;
      }

      if (filters.maxPrice !== undefined) {
        priceFilter.$lte = filters.maxPrice;
      }

      query.price = priceFilter;
    }

    return query;
  }

  //Listar, pesquisar e filtrar produtos com paginação.
  async findProducts(
    filters: ProductFilters = {},
    page = 1,
    limit = 24
  ): Promise<PaginatedProducts> {
    let query: Filter<Product> = this.buildFilterQuery(filters);

    //Ordenação padrão por ID.
    let sort: Sort = { _id: 1 };

    if (filters.priceOrder === "asc") {
      sort = { price: 1, _id: 1 };
    } else if (filters.priceOrder === "desc") {
      sort = { price: -1, _id: 1 };
    }

    const search = filters.search?.trim();

    //Pesquisa textual mantendo os filtros aplicados.
    if (search) {
      const textQuery: Filter<Product> = {
        ...query,
        $text: {
          $search: search
        }
      };

      const textCount =
        await this.collection.countDocuments(textQuery);

      if (textCount > 0) {
        query = textQuery;

        if (!filters.priceOrder) {
          sort = {
            score: { $meta: "textScore" },
            _id: 1
          };
        }
      } else {
        //Pesquisa alternativa por expressões regulares.
        const pattern = escapeRegex(search);

        query = {
          ...query,
          $or: [
            { title: { $regex: pattern, $options: "i" } },
            { description: { $regex: pattern, $options: "i" } },
            { brand: { $regex: pattern, $options: "i" } },
            { productType: { $regex: pattern, $options: "i" } },
            { tags: { $regex: pattern, $options: "i" } }
          ]
        };
      }
    }

    //Conta todos os produtos correspondentes aos filtros.
    const total = await this.collection.countDocuments(query);

    //Calcula o deslocamento da página solicitada.
    const skip = (page - 1) * limit;

    //Recupera somente os produtos da página atual.
    const items = await this.collection
      .find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .toArray();

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    };
  }

  // Buscar até cinco títulos que contenham o trecho digitado
  async findSuggestions(search: string, filters: ProductFilters) {
    const query = this.buildFilterQuery(filters);
    query.title = { $regex: escapeRegex(search), $options: "i" };

    return this.collection
      .find(query)
      .project<Pick<Product, "_id" | "title">>({ _id: 1, title: 1 })
      .sort({ title: 1, _id: 1 })
      .limit(5)
      .toArray();
  }

  // Buscar um produto pelo ID
  async findProductById(id: string): Promise<Product | null> {
    return this.collection.findOne({
      _id: id
    });
  }

  // Listar categorias e contar produtos
  async findCategories(): Promise<CategorySummary[]> {
    return this.collection
      .aggregate<CategorySummary>([
        {
          $group: {
            _id: "$category.slug",
            name: { $first: "$category.name" },
            productCount: { $count: {} }
          }
        },
        {
          $sort: { name: 1 }
        }
      ])
      .toArray();
  }

  // Listar marcas disponíveis
  async findBrands(): Promise<string[]> {
    return this.collection.distinct("brand");
  }

  // Buscar o maior preço do catálogo
  async findMaxPrice(): Promise<number> {
    const result = await this.collection
      .aggregate([
        {
          $group: {
            _id: null,
            maxPrice: { $max: "$price" }
          }
        }
      ])
      .toArray();

    return result[0]?.maxPrice ?? 0;
  }

  // Buscar vários produtos pelos IDs
  async findProductsByIds(ids: string[]): Promise<Product[]> {
    return this.collection
      .find({
        _id: { $in: ids }
      })
      .toArray();
  }

  // Atualiza o espelho de disponibilidade do produto.
  //
  // Chamado somente pelo OutboxProcessor: o estoque oficial
  // fica no PostgreSQL (tabela inventory).
  //
  // Retorna false se o produto não existir no catálogo.
  async updateAvailability(
    id: string,
    availabilityStatus: Product["availabilityStatus"]
  ): Promise<boolean> {
    const result = await this.collection.updateOne(
      { _id: id },
      { $set: { availabilityStatus } }
    );

    return result.matchedCount > 0;
  }
}
