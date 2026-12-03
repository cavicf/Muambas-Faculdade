import Link from "next/link";
import Image from "next/image";
import styles from "./ProductCard.module.css";
import ProductThumbnail from "@/components/ProductThumbnail/ProductThumbnail";
import AddToCartButton from "@/components/AddToCartButton/AddToCartButton";
import type { CatalogProduct } from "@/services/api";
import { formatarPreco } from "@/utils/formatarPreco";

type ProductCardProps = {
  produto: CatalogProduct;
};

export default function ProductCard({ produto }: ProductCardProps) {
  const estaEsgotado = produto.availabilityStatus === "Esgotado";

  return (
    <div className={`card ${styles.produto}`}>
      <Link href={`/produto/${produto._id}`}>
        {produto.image ? (
          <Image
            src={produto.image}
            alt={produto.title}
            width={300}
            height={300}
            unoptimized
            className={styles.imagem}
          />
        ) : (
          <ProductThumbnail
            title={produto.title}
            categoryId={produto.category.slug}
          />
        )}
        <p className={styles.marca}>{produto.brand}</p>
        <p className={styles.titulo}>{produto.title}</p>
      </Link>

      <p className={styles.preco}>{formatarPreco(produto.price)}</p>

      <p className={estaEsgotado ? styles.esgotado : styles.disponibilidade}>
        {produto.availabilityStatus}
      </p>

      <AddToCartButton productId={produto._id} esgotado={estaEsgotado} />
    </div>
  );
}

