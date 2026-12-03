import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import styles from "./page.module.css";
import ProductThumbnail from "@/components/ProductThumbnail/ProductThumbnail";
import AddToCartButton from "@/components/AddToCartButton/AddToCartButton";
import {
  apiRequest,
  ApiError,
  type CatalogProduct,
  type StockLevel
} from "@/services/api";
import { formatarPreco } from "@/utils/formatarPreco";

type DetalheProdutoProps = {
  params: Promise<{ id: string }>;
};

export default async function DetalheProduto({ params }: DetalheProdutoProps) {
  const { id } = await params;

  let produto: CatalogProduct;

  try {
    produto = await apiRequest<CatalogProduct>(
      `/api/products/${encodeURIComponent(id)}`
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }

    return (
      <p className={styles.esgotado} role="alert">
        Não foi possível carregar o produto.
      </p>
    );
  }

  let quantidadeDisponivel = 0;
  let estoqueConsultado = true;

  try {
    const estoque = await apiRequest<StockLevel>(
      `/api/inventory/${encodeURIComponent(id)}`
    );
    quantidadeDisponivel = estoque.quantityAvailable;
  } catch {
    estoqueConsultado = false;
  }

  const estaEsgotado = quantidadeDisponivel === 0;

  return (
    <div>
      <Link href="/" className={styles.voltar}>
        ← Voltar ao catálogo
      </Link>

      <div className={styles.conteudo}>
        {produto.image ? (
          <Image
            src={produto.image}
            alt={produto.title}
            width={600}
            height={600}
            unoptimized
            className={styles.imagem}
          />
        ) : (
          <ProductThumbnail
            title={produto.title}
            categoryId={produto.category.slug}
          />
        )}

        <div className={styles.informacoes}>
          <p className={styles.marcaECategoria}>
            {produto.brand} · {produto.category.name}
          </p>

          <h1>{produto.title}</h1>

          <p className={styles.preco}>{formatarPreco(produto.price)}</p>

          {!estoqueConsultado ? (
            <p className={styles.esgotado}>Estoque indisponível no momento</p>
          ) : estaEsgotado ? (
            <p className={styles.esgotado}>Esgotado</p>
          ) : (
            <p className={styles.disponibilidade}>
              Em estoque ({quantidadeDisponivel} disponíveis)
            </p>
          )}

          <p>{produto.description}</p>

          <AddToCartButton
            productId={produto._id}
            esgotado={estaEsgotado}
            quantidadeMaxima={quantidadeDisponivel}
          />
        </div>
      </div>
    </div>
  );
}

