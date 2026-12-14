"use client";
import React from "react";
import Header from "@/components/Header/Header";
import Footer from "@/components/Footer/Footer";
import KitNatalBuilder from "@/components/KitNatalBuilder/KitNatalBuilder";
import styles from "./page.module.css";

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

            <KitNatalBuilder />

            <section className={styles.rules}>
                <div className="container">
                    <p className={styles.note}>
                        Na sacolinha cabem uns 6 itens pequenos, como óleos e sabonetes. Desodorante, cremes e sabonete de açafrão
                        ocupam mais espaço. Tônicos e sabonete líquido não cabem.
                    </p>
                </div>
            </section>

            <Footer />
        </main>
    );
}
