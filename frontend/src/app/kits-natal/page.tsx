"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Header from "@/components/Header/Header";
import Footer from "@/components/Footer/Footer";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/components/Toast/Toast";
import {
    CATEGORY_LABEL,
    CATEGORY_ORDER,
    KIT_CAPACITY,
    CATEGORY_SIZE,
    usedSpace,
    KitCategory,
    KitCounts,
    classifyForKit,
    countUnits,
    fits,
} from "@/lib/kitRules";
import { Minus, Plus } from "lucide-react";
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


function Holly({ className = "" }: { className?: string }) {
    return (
        <svg className={`${styles.holly} ${className}`} viewBox="0 0 120 40" aria-hidden="true">
            <path d="M60 22 C 44 4, 20 6, 10 20 C 26 30, 46 32, 60 22 Z" fill="#4f6420" />
            <path d="M60 22 C 76 4, 100 6, 110 20 C 94 30, 74 32, 60 22 Z" fill="#6b7b2e" />
            <circle cx="55" cy="26" r="6" fill="#b3262d" />
            <circle cx="66" cy="27" r="6" fill="#c0302f" />
            <circle cx="60" cy="19" r="6" fill="#a31f26" />
        </svg>
    );
}

function Bow() {
    return (
        <svg className={styles.bow} viewBox="0 0 100 70" aria-hidden="true">
            <path d="M50 36 C 28 4, 2 8, 6 32 C 10 52, 38 46, 50 36 Z" fill="#b3262d" />
            <path d="M50 36 C 72 4, 98 8, 94 32 C 90 52, 62 46, 50 36 Z" fill="#a31f26" />
            <path d="M44 42 L 28 68 L 42 62 L 48 46 Z" fill="#8f1b21" />
            <path d="M56 42 L 72 68 L 58 62 L 52 46 Z" fill="#8f1b21" />
            <circle cx="50" cy="36" r="8" fill="#c0302f" />
        </svg>
    );
}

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
    const used = usedSpace(counts);
    const left = Math.max(0, KIT_CAPACITY - used);
    const fmt = (n: number) => String(n).replace(".", ",");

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
                <div className={styles.heroSpacer} aria-hidden="true" />
                <div className={`container ${styles.heroGrid}`}>
                    <div className={styles.heroText}>
                        <p className={styles.kicker}>Natal Ecosopis</p>
                        <h1>
                            Monte seu <em>kit de Natal</em>
                        </h1>
                        <Holly className={styles.hollyHero} />
                        <p className={styles.lead}>
                            Sabonetes, óleos e cremes naturais dentro da nossa sacolinha de algodão cru, com a árvore da Ecosopis
                            estampada. Escolha o que vai dentro e a gente confere se tudo cabe direitinho.
                        </p>
                        <a href="#montar" className={styles.cta}>Montar meu kit</a>
                    </div>
                    <div className={styles.heroImageWrap}>
                        <div className={styles.bagFrame}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/kits-natal/sacola-natal.jpg" alt="Sacolinha de algodão cru com a árvore de Natal Ecosopis" />
                        </div>
                        <Bow />
                        <span className={styles.star} aria-hidden="true">★</span>
                    </div>
                </div>
            </section>

            <div className={styles.ribbon}>
                <p>
                    Escolha os produtos <i>✦</i> confira se cabem na sacolinha <i>✦</i> leve o kit para o carrinho
                </p>
            </div>

            <section id="montar" className={styles.builder}>
                <div className="container">
                    <h2 className={styles.sectionTitle}>Monte o seu kit</h2>
                    <Holly className={styles.hollyCenter} />
                    <p className={styles.sectionSub}>Toque em + nos produtos que você quer colocar na sacolinha.</p>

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
                                {visible.map((p, i) => {
                                    const q = sel[p.id] || 0;
                                    const addable = canAdd(p);
                                    const price = unitPrice(p);
                                    const variant = styles[`v${i % 4}`];
                                    return (
                                        <article key={p.id} className={`${styles.card} ${variant} ${q > 0 ? styles.cardSel : ""} ${!addable && q === 0 ? styles.cardOff : ""}`}>
                                            <div className={styles.swing} style={{ animationDelay: `${(i % 7) * -0.9}s` }}>
                                                <span className={styles.string} aria-hidden="true" />
                                                <div className={styles.ornament}>
                                                    <div className={styles.body}>
                                                        <span className={styles.ring} aria-hidden="true" />
                                                        <div className={styles.cardImg}>
                                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                                            <img src={getImageUrl(p.image_url)} alt={p.name} loading="lazy" />
                                                        </div>
                                                        <h3>{p.name}</h3>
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
                                                    </div>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        </div>

                        <aside className={styles.panel} ref={panelRef} id="sacolinha">
                            <span className={styles.hole} aria-hidden="true" />
                            <h3>Sua sacolinha</h3>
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
                                        <span>{valid ? "Cabe na sacolinha" : "Essa combinação não cabe"}</span>
                                    </div>
                                    <div className={styles.meter} aria-label={`Espaço usado: ${fmt(used)} de ${KIT_CAPACITY}`}>
                                        <div className={styles.meterBar}>
                                            <span style={{ width: `${Math.min(100, (used / KIT_CAPACITY) * 100)}%` }} className={valid ? styles.meterOk : styles.meterBad} />
                                        </div>
                                        <small>
                                            {valid ? `Espaço usado: ${fmt(used)} de ${KIT_CAPACITY}${left > 0 ? ` · sobra ${fmt(left)}` : " · sacolinha cheia"}` : `Passou ${fmt(used - KIT_CAPACITY > 0 ? used - KIT_CAPACITY : 0)} do espaço da sacolinha`}
                                        </small>
                                    </div>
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
                                        Adicionar kit ao carrinho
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
                    <h2 className={styles.sectionTitle}>Quanto cabe na sacolinha</h2>
                    <Holly className={styles.hollyCenter} />
                    <p className={styles.sectionSub}>A sacolinha comporta {KIT_CAPACITY} de espaço. Cada item ocupa um pouquinho:</p>
                    <ul className={styles.menu}>
                        <li><span>Óleo (vegetal ou essencial)</span><b>{CATEGORY_SIZE.OLEO_VEGETAL}</b></li>
                        <li><span>Sabonete em barra</span><b>{CATEGORY_SIZE.SABONETE_BARRA}</b></li>
                        <li><span>Sabonete de açafrão (vai na caixinha, máx. 3)</span><b>{fmt(CATEGORY_SIZE.SABONETE_ACAFRAO)}</b></li>
                        <li><span>Desodorante</span><b>{CATEGORY_SIZE.DESODORANTE}</b></li>
                        <li><span>Creme facial ou creme para os pés</span><b>{CATEGORY_SIZE.CREME_FACIAL}</b></li>
                    </ul>
                    <p className={styles.example}>
                        Por exemplo: 2 sabonetes de açafrão + 3 óleos · 6 óleos · desodorante + creme facial + creme para os pés ·
                        3 sabonetes em barra + 1 de açafrão.
                    </p>
                    <p className={styles.note}>
                        Tônicos e sabonete líquido não cabem na sacolinha.
                    </p>
                </div>
            </section>

            {units > 0 && (
                <a href="#sacolinha" className={styles.mobileBar}>
                    <span>{units} {units === 1 ? "item" : "itens"} · {brl(kitTotal * kitQty + BAG_PRICE * kitQty)}</span>
                    <b className={valid ? styles.okTxt : styles.badTxt}>{valid ? "Ver sacolinha" : "Não cabe"}</b>
                </a>
            )}
            <Footer />
        </main>
    );
}
