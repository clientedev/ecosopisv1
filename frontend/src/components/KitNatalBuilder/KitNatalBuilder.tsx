"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/components/Toast/Toast";
import {
    CATEGORY_LABEL,
    CATEGORY_ORDER,
    KIT_CAPACITY,
    usedSpace,
    KitCategory,
    KitCounts,
    classifyForKit,
    countUnits,
    fits,
} from "@/lib/kitRules";
import { Minus, Plus } from "lucide-react";
import styles from "./KitNatalBuilder.module.css";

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


interface Props {
    /** id da âncora da seção (o botão "Montar meu kit" da página aponta para ela) */
    id?: string;
    /** "page" = página /kits-natal; "home" = seção da home, com guirlanda no topo */
    variant?: "page" | "home";
}

export default function KitNatalBuilder({ id = "montar", variant = "page" }: Props) {
    const { addKitToCart } = useCart();
    const { showToast } = useToast();
    const [products, setProducts] = useState<KitProduct[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [tab, setTab] = useState<KitCategory | "TODOS">("TODOS");
    const [sel, setSel] = useState<Record<number, number>>({});
    const [kitQty, setKitQty] = useState(1);
    const panelRef = useRef<HTMLDivElement>(null);
    const rootRef = useRef<HTMLElement>(null);
    const [inView, setInView] = useState(true);

    // a barra fixa do celular só aparece enquanto o montador está na tela
    useEffect(() => {
        const el = rootRef.current;
        if (!el || typeof IntersectionObserver === "undefined") return;
        const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.02 });
        io.observe(el);
        return () => io.disconnect();
    }, []);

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
        <section ref={rootRef} className={`${styles.root} ${variant === "home" ? styles.home : ""}`}>
            <div id={id} className={styles.builder}>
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
                                    <div className={styles.slots} role="img" aria-label={left > 0 ? "Ainda cabem mais itens na sacolinha" : "Sacolinha cheia"}>
                                        {Array.from({ length: KIT_CAPACITY }).map((_, i) => (
                                            <span key={i}><i style={{ width: `${Math.max(0, Math.min(1, used - i)) * 100}%` }} /></span>
                                        ))}
                                    </div>
                                    <p className={styles.slotsText}>{left > 0 ? "Ainda cabem mais itens" : "Sacolinha cheinha, pode fechar o kit!"}</p>
                                    <div className={styles.kitQty}>
                                        <span>Quantos kits iguais?</span>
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
            </div>
            {units > 0 && inView && (
                <a href="#sacolinha" className={styles.mobileBar}>
                    <span>{units} {units === 1 ? "item" : "itens"} · {brl(kitTotal * kitQty + BAG_PRICE * kitQty)}</span>
                    <b className={valid ? styles.okTxt : styles.badTxt}>{valid ? "Ver sacolinha" : "Não cabe"}</b>
                </a>
            )}
        </section>
    );
}
