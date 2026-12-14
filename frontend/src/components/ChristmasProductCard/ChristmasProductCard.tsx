"use client";
import Link from "next/link";
import styles from "./ChristmasProductCard.module.css";
import { useCart } from "@/context/CartContext";

interface Props {
    product: any;
    index: number;
}

const getImageUrl = (url?: string) => {
    if (!url) return "/static/attached_assets/generated_images/natural_soap_bars_photography_lifestyle.png";
    if (url.startsWith("http") || url.startsWith("/api/") || url.startsWith("/static/")) return url;
    if (url.startsWith("/images/")) return `/api${url}`;
    if (url.startsWith("images/")) return `/api/${url}`;
    if (url.startsWith("/attached_assets/")) return `/static${url}`;
    if (url.startsWith("attached_assets/")) return `/static/${url}`;
    if (url.startsWith("/uploads/")) return `/static${url}`;
    if (url.startsWith("uploads/")) return `/static/${url}`;
    return url;
};

const brl = (n: number) => `R$ ${n.toFixed(2).replace(".", ",")}`;

/** Produto como enfeite de Natal pendurado na guirlanda (tema "natal" em /produtos). */
export default function ChristmasProductCard({ product, index }: Props) {
    const { addToCart } = useCart();

    const base = product.original_price ?? product.price ?? 0;
    const current = product.is_on_sale && product.sale_price ? product.sale_price : (product.price || 0);
    const onSale = base > 0 && current > 0 && current < base;
    const pct = onSale ? Math.round((1 - current / base) * 100) : 0;
    const href = `/produtos/${product.slug}`;

    const add = () => {
        addToCart({ id: product.id, name: product.name, price: current, image_url: product.image_url });
        try {
            fetch("/api/metrics/log/click", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ product_id: product.id, click_type: "site" }),
            }).catch(() => {});
        } catch { /* métrica é opcional */ }
    };

    return (
        <article className={`${styles.card} ${styles[`v${index % 4}`]} ${index % 2 ? styles.garB : styles.garA}`}>
            <span className={styles.garland} aria-hidden="true" />
            <div className={styles.swing} style={{ animationDelay: `${(index % 7) * -0.9}s` }}>
                <span className={styles.string} aria-hidden="true" />
                <div className={styles.ornament}>
                    <div className={styles.body}>
                        <span className={styles.ring} aria-hidden="true" />
                        <Link href={href} className={styles.imgLink} aria-label={product.name}>
                            <div className={styles.img}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={getImageUrl(product.image_url)} alt={product.name} loading="lazy" />
                                {onSale && <span className={styles.seal}>{pct > 0 ? `-${pct}%` : "OFERTA"}</span>}
                            </div>
                        </Link>
                        <Link href={href} className={styles.nameLink}>
                            <h3>{product.name}</h3>
                        </Link>
                        {current > 0 && (
                            <div className={styles.price}>
                                {onSale && <s>{brl(base)}</s>}
                                <strong>{brl(current)}</strong>
                            </div>
                        )}
                        {product.buy_on_site ? (
                            <button type="button" className={styles.btn} onClick={add}>Adicionar</button>
                        ) : (
                            <Link href={href} className={styles.btn}>Ver produto</Link>
                        )}
                    </div>
                </div>
            </div>
        </article>
    );
}
