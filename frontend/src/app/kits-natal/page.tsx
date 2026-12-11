"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Header from "@/components/Header/Header";
import Footer from "@/components/Footer/Footer";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/components/Toast/Toast";
import {
    CATEGORY_LABEL,
    CATEGORY_ORDER,
    KIT_RECIPES,
    KitCategory,
    KitCounts,
    classifyForKit,
    countUnits,
    fits,
    recipesThatFit,
} from "@/lib/kitRules";
import { Gift, Minus, Plus, ShoppingBag, Check, AlertTriangle, Leaf, Sparkles, PackageCheck, Ban } from "lucide-react";
import styles from "./page.module.css";

interface KitProduct {
    id: number;
    name: string;
    price: number;
    image_url?: string;
    is_on_sale?: boolean;
    sale_price?: number | null;
    stock?: number;
    category: KitCategory;
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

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

const BAG_PRICE = 7.99; // valor adicional fixo da sacolinha (o servidor cobra no checkout)

const unitPrice = (p: KitProduct) =>
    p.is_on_sale && p.sale_price && p.sale_price > 0 && p.sale_price < p.price ? Number(p.sale_price) : Number(p.price || 0);

export default function KitsNatalPage() {
    const { addKitToCart } = useCart();
    const { showToast } = useToast();
    const [products, setProducts] = useState<KitProduct[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [tab, setTab] = useState<KitCategory | "TODOS">("TODOS");
    const [sel, setSel] = useState<Record<number, number>>({});
    const [kitQty, setKitQty] = useState(1);
    const panelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let alive = true;
        (async () => {
            try {
                const res = await fetch("/api/products");
                if (!res.ok) throw new Error("http " + res.status);
                const list = await res.json();
                if (!alive) return;
                const usable: KitProduct[] = [];
                for (const p of Array.isArray(list) ? list : []) {
                    if (!p || p.is_active === false) continue;
                    if (typeof p.stock === "number" && p.stock <= 0) continue;
                    const category = classifyForKit(p.name);
                    if (!category) continue;
                    usable.push({
                        id: p.id,
                        name: p.name,
                        price: Number(p.original_price && p.original_price > p.price ? p.original_price : p.price) || 0,
                        image_url: p.image_url,
                        is_on_sale: p.is_on_sale,
                        sale_price: p.sale_price,
                        stock: p.stock,
                        category,
                    });
                }
                setProducts(usable);
            } catch {
                if (alive) setError(true);
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => {
            alive = false;
        };
    }, []);

    const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

    const counts: KitCounts = useMemo(() => {
        const c: KitCounts = {};
        for (const [id, q] of Object.entries(sel)) {
            const p = byId.get(Number(id));
            if (p && q > 0) c[p.category] = (c[p.category] || 0) + q;
        }
        return c;
    }, [sel, byId]);

    const units = countUnits(counts);
    const valid = units > 0 && fits(counts);
    const kitTotal = useMemo(
        () => Object.entries(sel).reduce((acc, [id, q]) => acc + (byId.get(Number(id)) ? unitPrice(byId.get(Number(id))!) * q : 0), 0),
        [sel, byId]
    );
    const matching = recipesThatFit(counts);

    const canAdd = (p: KitProduct) => fits({ ...counts, [p.category]: (counts[p.category] || 0) + 1 });

    const change = (p: KitProduct, delta: number) => {
        setSel((prev) => {
            const cur = prev[p.id] || 0;
            const next = Math.max(0, cur + delta);
            if (delta > 0 && !canAdd(p)) return prev;
            const copy = { ...prev };
            if (next === 0) delete copy[p.id];
            else copy[p.id] = next;
            return copy;
        });
    };

    const tabs: (KitCategory | "TODOS")[] = ["TODOS", ...CATEGORY_ORDER.filter((c) => products.some((p) => p.category === c))];
    const visible = products.filter((p) => tab === "TODOS" || p.category === tab);

    const handleAdd = () => {
        if (!valid) {
            showToast("Essa combinação não cabe na sacolinha. Ajuste os itens.", "error");
            return;
        }
        const label = `Kit Natal #${Date.now().toString(36).slice(-4).toUpperCase()}`;
        const lines = Object.entries(sel)
            .filter(([, q]) => q > 0)
            .map(([id, q]) => {
                const p = byId.get(Number(id))!;
                const price = unitPrice(p);
                return {
                    product: {
                        id: p.id,
                        name: p.name,
                        price,
                        image_url: p.image_url,
                        is_on_sale: price < p.price,
                        sale_price: price < p.price ? price : null,
                        original_price: p.price,
                    },
                    quantity: q * kitQty,
                };
            });
        addKitToCart(lines, kitQty > 1 ? `${label} (${kitQty} kits)` : label, kitQty);
        setSel({});
        setKitQty(1);
    };

    return (
        <main className={styles.page}>
            <Header />
            <div className={styles.snow} aria-hidden="true">
                {Array.from({ length: 18 }).map((_, i) => (
                    <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 9) * -1.7}s`, animationDuration: `${9 + (i % 5) * 2}s` }} />
                ))}
            </div>

            <section className={styles.hero}>
                <div className={`container ${styles.heroGrid}`}>
                    <div className={styles.heroText}>
                        <span className={styles.eyebrow}>
                            <Sparkles size={14} /> Natal Ecosopis Naturals
                        </span>
                        <h1>
                            Monte seu <em>kit de Natal</em>
                        </h1>
                        <p>
                            Escolha os cosméticos naturais, confira se cabem na nossa sacolinha de algodão cru e leve tudo pronto para presentear.
                        </p>
                        <a href="#montar" className={styles.cta}>
                            <Gift size={18} /> Montar meu kit
                        </a>
                        <ul className={styles.heroTags}>
                            <li><Leaf size={14} /> 100% vegano</li>
                            <li><PackageCheck size={14} /> Sacolinha estampada</li>
                        </ul>
                    </div>
                    <div className={styles.heroImageWrap}>
                        <div className={styles.bagFrame}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/kits-natal/sacola-natal.jpg" alt="Sacolinha de algodão cru com a árvore de Natal Ecosopis" />
                        </div>
                        <span className={styles.star} aria-hidden="true">★</span>
                    </div>
                </div>
            </section>

            <section className={styles.steps}>
                <div className="container">
                    <div className={styles.stepsGrid}>
                        <div><b>1</b><h3>Escolha os produtos</h3><p>Sabonetes, óleos, desodorantes e cremes selecionados para a sacolinha.</p></div>
                        <div><b>2</b><h3>Confira se cabe</h3><p>O sistema só deixa montar combinações que já testamos na sacolinha.</p></div>
                        <div><b>3</b><h3>Adicione ao carrinho</h3><p>O pedido chega até nós identificado como kit, para montarmos com carinho.</p></div>
                    </div>
                </div>
            </section>

            <section id="montar" className={styles.builder}>
                <div className="container">
                    <h2 className={styles.sectionTitle}>Monte o seu kit</h2>
                    <p className={styles.sectionSub}>Toque em + nos produtos que quer colocar na sacolinha.</p>

                    <div className={styles.builderGrid}>
                        <div>
                            <div className={styles.tabs} role="tablist">
                                {tabs.map((t) => (
                                    <button
                                        key={t}
                                        role="tab"
                                        aria-selected={tab === t}
                                        className={`${styles.tab} ${tab === t ? styles.tabActive : ""}`}
                                        onClick={() => setTab(t)}
                                    >
                                        {t === "TODOS" ? "Todos" : CATEGORY_LABEL[t]}
                                    </button>
                                ))}
                            </div>

                            {loading && <p className={styles.state}>Carregando produtos…</p>}
                            {error && <p className={styles.state}>Não foi possível carregar os produtos agora. Tente novamente em instantes.</p>}
                            {!loading && !error && visible.length === 0 && <p className={styles.state}>Nenhum produto disponível nesta categoria.</p>}

                            <div className={styles.grid}>
                                {visible.map((p) => {
                                    const q = sel[p.id] || 0;
                                    const addable = canAdd(p);
                                    const price = unitPrice(p);
                                    return (
                                        <article key={p.id} className={`${styles.card} ${q > 0 ? styles.cardSel : ""}`}>
                                            <div className={styles.cardImg}>
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img src={getImageUrl(p.image_url)} alt={p.name} loading="lazy" />
                                                {q > 0 && <span className={styles.qtyBadge}>{q}</span>}
                                            </div>
                                            <h3>{p.name}</h3>
                                            <span className={styles.cat}>{CATEGORY_LABEL[p.category]}</span>
                                            <div className={styles.cardFoot}>
                                                <strong>{brl(price)}</strong>
                                                <div className={styles.stepper}>
                                                    <button aria-label={`Remover ${p.name}`} onClick={() => change(p, -1)} disabled={q === 0}><Minus size={16} /></button>
                                                    <span>{q}</span>
                                                    <button
                                                        aria-label={`Adicionar ${p.name}`}
                                                        onClick={() => change(p, 1)}
                                                        disabled={!addable}
                                                        title={addable ? "" : "Não cabe com o que já está na sacolinha"}
                                                    >
                                                        <Plus size={16} />
                                                    </button>
                                                </div>
                                            </div>
                                            {!addable && <p className={styles.noFit}>Não cabe com a seleção atual</p>}
                                        </article>
                                    );
                                })}
                            </div>
                        </div>

                        <aside className={styles.panel} ref={panelRef} id="sacolinha">
                            <h3><ShoppingBag size={18} /> Sua sacolinha</h3>
                            {units === 0 ? (
                                <p className={styles.empty}>Ainda vazia. Escolha ao menos um produto.</p>
                            ) : (
                                <>
                                    <ul className={styles.lines}>
                                        {Object.entries(sel).filter(([, q]) => q > 0).map(([id, q]) => {
                                            const p = byId.get(Number(id));
                                            if (!p) return null;
                                            return (
                                                <li key={id}>
                                                    <span>{q}× {p.name}</span>
                                                    <span>{brl(unitPrice(p) * q)}</span>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                    <div className={`${styles.status} ${valid ? styles.ok : styles.bad}`}>
                                        {valid ? <Check size={16} /> : <AlertTriangle size={16} />}
                                        <span>{valid ? "Cabe na sacolinha" : "Essa combinação não cabe"}</span>
                                    </div>
                                    {valid && matching.length > 0 && (
                                        <p className={styles.hint}>Encaixa em: {matching.map((m) => m.label.toLowerCase()).join(" · ")}</p>
                                    )}
                                    <div className={styles.kitQty}>
                                        <span>Quantidade de kits iguais</span>
                                        <div className={styles.stepper}>
                                            <button aria-label="Menos um kit" onClick={() => setKitQty((n) => Math.max(1, n - 1))} disabled={kitQty <= 1}><Minus size={16} /></button>
                                            <span>{kitQty}</span>
                                            <button aria-label="Mais um kit" onClick={() => setKitQty((n) => Math.min(50, n + 1))}><Plus size={16} /></button>
                                        </div>
                                    </div>
                                    <ul className={styles.lines}>
                                        <li><span>Produtos{kitQty > 1 ? ` (${kitQty}×)` : ""}</span><span>{brl(kitTotal * kitQty)}</span></li>
                                        <li><span>Sacolinha de Natal ({kitQty}×)</span><span>{brl(BAG_PRICE * kitQty)}</span></li>
                                    </ul>
                                    <div className={styles.total}>
                                        <span>Total do kit{kitQty > 1 ? ` (${kitQty}×)` : ""}</span>
                                        <strong>{brl(kitTotal * kitQty + BAG_PRICE * kitQty)}</strong>
                                    </div>
                                    <button className={styles.addBtn} onClick={handleAdd} disabled={!valid}>
                                        <Gift size={18} /> Adicionar kit ao carrinho
                                    </button>
                                    <button className={styles.clearBtn} onClick={() => setSel({})}>Esvaziar sacolinha</button>
                                </>
                            )}
                        </aside>
                    </div>
                </div>
            </section>

            <section className={styles.rules}>
                <div className="container">
                    <h2 className={styles.sectionTitle}>O que cabe na sacolinha</h2>
                    <p className={styles.sectionSub}>Combinações que a equipe Ecosopis já testou na prática.</p>
                    <div className={styles.recipeGrid}>
                        {KIT_RECIPES.map((r) => (
                            <div key={r.label} className={styles.recipe}><Check size={16} /> {r.label}</div>
                        ))}
                    </div>
                    <div className={styles.notFit}>
                        <Ban size={18} />
                        <p>
                            <b>Não cabem na sacolinha:</b> tônicos e sabonete líquido. O sabonete de açafrão vai na caixinha e ocupa mais espaço,
                            por isso o limite de 3 por kit.
                        </p>
                    </div>
                </div>
            </section>

            {units > 0 && (
                <a href="#sacolinha" className={styles.mobileBar}>
                    <span><ShoppingBag size={16} /> {units} {units === 1 ? "item" : "itens"} · {brl(kitTotal * kitQty)}</span>
                    <b className={valid ? styles.okTxt : styles.badTxt}>{valid ? "Ver sacolinha" : "Não cabe"}</b>
                </a>
            )}
            <Footer />
        </main>
    );
}
