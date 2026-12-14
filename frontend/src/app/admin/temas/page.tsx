"use client";

import { useEffect, useState } from "react";
import styles from "../dashboard/dashboard.module.css";
import AdminLayout from "@/components/AdminLayout/AdminLayout";
import AdminSidebar from "@/components/AdminSidebar/AdminSidebar";
import { useTheme, ThemeId } from "@/context/ThemeContext";

const getCountryCode = (name: string): string => {
    if (!name) return "un";
    const normalized = name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const codeMap: Record<string, string> = {
        brasil: "br",
        brazil: "br",
        alemanha: "de",
        germany: "de",
        argentina: "ar",
        franca: "fr",
        france: "fr",
        italia: "it",
        italy: "it",
        espanha: "es",
        spain: "es",
        inglaterra: "gb",
        england: "gb",
        belgica: "be",
        belgium: "be",
        holanda: "nl",
        netherlands: "nl",
        "paises baixos": "nl",
        portugal: "pt",
        uruguai: "uy",
        uruguay: "uy",
        croacia: "hr",
        croatia: "hr",
        japao: "jp",
        japan: "jp",
        marrocos: "ma",
        morocco: "ma",
        senegal: "sn",
        "estados unidos": "us",
        usa: "us",
        eua: "us",
        mexico: "mx",
        canada: "ca",
        colombia: "co",
        escocia: "gb-sct",
        scotland: "gb-sct",
        chile: "cl",
        equador: "ec",
        ecuador: "ec",
        paraguai: "py",
        paraguay: "py",
        peru: "pe",
        venezuela: "ve",
        bolivia: "bo",
        "costa rica": "cr",
        camaroes: "cm",
        cameroon: "cm",
        gana: "gh",
        ghana: "gh",
        suica: "ch",
        switzerland: "ch",
        "coreia do sul": "kr",
        "south korea": "kr",
        coreia: "kr",
        "arabia saudita": "sa",
        "saudi arabia": "sa",
        polonia: "pl",
        poland: "pl",
        suecia: "se",
        sweden: "se",
        dinamarca: "dk",
        denmark: "dk",
        australia: "au",
        servia: "rs",
        serbia: "rs",
        tunisia: "tn",
        ira: "ir",
        iran: "ir",
        gales: "gb-wls",
        wales: "gb-wls",
        ucrania: "ua",
        ukraine: "ua",
        turquia: "tr",
        turkey: "tr",
        austria: "at",
        grecia: "gr",
        greece: "gr",
        egito: "eg",
        egypt: "eg",
        nigeria: "ng",
        china: "cn",
        russia: "ru",
        catar: "qa",
        qatar: "qa",
    };
    return codeMap[normalized] || "un";
};

interface ThemeDefinition {
    id: ThemeId;
    name: string;
    description: string;
    emoji: string;
    primary: string;
    primaryDark: string;
    bg: string;
    accent: string;
    tags: string[];
    features: string[];
}

const THEME_DEFINITIONS: ThemeDefinition[] = [
    {
        id: "default",
        name: "Tema Padrão",
        description: "O tema verde natural da Ecosopis. Transmite saúde, natureza e ciência botânica.",
        emoji: "🌿",
        primary: "#4B8411",
        primaryDark: "#3a660d",
        bg: "#fdfcf9",
        accent: "#c8e6a0",
        tags: ["Padrão", "Verde", "Natural"],
        features: ["Cores da marca", "Design limpo", "Foco em conversão"],
    },
    {
        id: "valentines_day",
        name: "Dia dos Namorados",
        description: "Tema romântico em tons de rosa e vermelho. Perfeito para campanhas de Dia dos Namorados.",
        emoji: "💕",
        primary: "#e63f6f",
        primaryDark: "#c0294f",
        bg: "#fff5f7",
        accent: "#ffd1dc",
        tags: ["Sazonal", "Rosa", "Romântico"],
        features: ["Cores rosa vibrante", "Animação de corações nos botões", "Fundo rosado suave"],
    },

    {
        id: "aniversario_4_anos",
        name: "Aniversário Ecosopis - 4 Anos",
        description: "Comemoração especial dos 4 anos da Ecosopis! Visual festivo e sofisticado em tons de dourado e champagne, com animações especiais de confetes e balões.",
        emoji: "🎉",
        primary: "#b8860b",
        primaryDark: "#8b6508",
        bg: "#fffcf4",
        accent: "#f3e1b6",
        tags: ["Sazonal", "Dourado", "Aniversário"],
        features: ["Cores douradas premium", "Animação de balões e confetes festivos", "Design comemorativo de luxo"],
    },
    {
        id: "pg_produtos_v2",
        name: "PG de Produtos V2 (CeraVe Clean)",
        description: "Novo catálogo dermocosmético ultra clean inspirado na CeraVe. Filtros de alta precisão por ativo, tipo de pele e necessidade, cards modernos sem cara de I.A e destaque estratégico para compras no Atacado.",
        emoji: "🧴",
        primary: "#00529B",
        primaryDark: "#002B49",
        bg: "#FFFFFF",
        accent: "#E8EEF3",
        tags: ["Produtos V2", "CeraVe Style", "Atacado Highlight"],
        features: ["Cards de produto minimalistas e refinados", "Filtros precisos por tipo de pele e benefício", "Destaque banner para Área de Atacado", "Visual dermocosmético clean"],
    },
    {
        id: "outubro_rosa" as ThemeId,
        name: "Outubro Rosa 🎀",
        description: "Tema especial de conscientização ao câncer de mama. Visual rosa vibrante com animações de laços e flores, fundo rosado suave e toda a paleta convertida do verde para tons de rosa e magenta.",
        emoji: "🎀",
        primary: "#d63b7c",
        primaryDark: "#a8275d",
        bg: "#fff5f8",
        accent: "#f9c0d8",
        tags: ["Sazonal", "Rosa", "Outubro Rosa", "Conscientização"],
        features: ["Cores rosa vibrantes em toda a loja", "Animação de laços e flores ao carregar e clicar", "Fundo rosado suave", "Logo filtrado para rosa", "Barra de anúncio rosa animada"],
    },
    {
        id: "natal" as ThemeId,
        name: "Natal 🎄",
        description: "Natal Ecosopis: neve caindo no site todo, vermelho e verde natalinos e, na aba Produtos, os produtos viram enfeites pendurados numa guirlanda de pinheiro.",
        emoji: "🎄",
        primary: "#b3262d",
        primaryDark: "#8a1c22",
        bg: "#fbf6ec",
        accent: "#c8952e",
        tags: ["Sazonal", "Vermelho", "Verde", "Natal"],
        features: ["Neve caindo em todas as páginas", "Botões vermelhos com laço e detalhes dourados", "Produtos como enfeites pendurados na guirlanda", "Fundo creme quentinho"],
    },
    {
        id: "black_friday" as ThemeId,
        name: "Black Friday 🔥",
        description: "Black Friday elegante, mantendo o visual claro da Ecosopis: preto como cor principal (botões, logo, rodapé) e vermelho só nos descontos e preços. Faixa fina no topo com contagem regressiva para 27/11, abertura do site em versão preta e confetes discretos.",
        emoji: "🔥",
        primary: "#111111",
        primaryDark: "#000000",
        bg: "#fdfcf9",
        accent: "#c8102e",
        tags: ["Sazonal", "Preto", "Vermelho", "Black Friday"],
        features: ["Botões e logo em preto, descontos em vermelho", "Faixa no topo com contagem regressiva", "Abertura do site (árvore) em versão preta", "Confetes leves na entrada e ao adicionar ao carrinho"],
    },
];

export default function AdminTemas() {
    const { activeTheme, setActiveTheme } = useTheme();
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
    const [currentTheme, setCurrentTheme] = useState<ThemeId>(activeTheme);



    useEffect(() => {
        setCurrentTheme(activeTheme);
    }, [activeTheme]);

    const showToast = (msg: string, type: "success" | "error") => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3500);
    };

    const handleActivate = async (themeId: ThemeId) => {
        if (themeId === currentTheme) return;
        setSaving(true);
        try {
            const token = localStorage.getItem("token");
            if (!token) {
                showToast("🔒 Sua sessão expirou. Saia e entre novamente no admin para salvar o tema.", "error");
                return;
            }
            const res = await fetch("/api/settings", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ active_theme: themeId }),
            });
            if (res.ok) {
                setCurrentTheme(themeId);
                setActiveTheme(themeId);
                showToast(
                    themeId === "default"
                        ? "✅ Tema padrão restaurado com sucesso!"
                        : `✅ Tema "${THEME_DEFINITIONS.find(t => t.id === themeId)?.name}" ativado!`,
                    "success"
                );
            } else if (res.status === 401 || res.status === 403) {
                showToast("🔒 Sua sessão expirou. Saia e entre novamente no admin para salvar o tema.", "error");
            } else {
                let detail = "";
                try { detail = (await res.json())?.detail || ""; } catch { /* ignore */ }
                showToast(`❌ Erro ao salvar tema${detail ? `: ${detail}` : ""}. Tente novamente.`, "error");
            }
        } catch {
            showToast("❌ Erro de conexão.", "error");
        } finally {
            setSaving(false);
        }
    };

    return (
        <AdminLayout>
            <AdminSidebar activePath="/admin/temas" />

            <main className={styles.mainContent} style={{ flex: 1, overflowY: "auto" }}>
                <header className={styles.header}>
                    <h1>🎨 Temas do Site</h1>
                </header>

                {/* Toast notification */}
                {toast && (
                    <div style={{
                        position: "fixed",
                        top: "24px",
                        right: "24px",
                        background: toast.type === "success" ? "#1a7f3c" : "#c0392b",
                        color: "white",
                        padding: "14px 22px",
                        borderRadius: "12px",
                        fontWeight: 600,
                        fontSize: "0.95rem",
                        zIndex: 9999,
                        boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
                        animation: "slideInRight 0.3s ease",
                    }}>
                        {toast.msg}
                    </div>
                )}

                <div style={{ padding: "1rem" }}>
                    {/* Info banner */}
                    <div style={{
                        background: "linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)",
                        border: "1px solid #bae6fd",
                        borderRadius: "12px",
                        padding: "1rem 1.25rem",
                        marginBottom: "1.5rem",
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        fontSize: "0.9rem",
                        color: "#075985",
                    }}>
                        <span style={{ fontSize: "1.4rem" }}>ℹ️</span>
                        <div>
                            <strong>Como funciona:</strong> Ative um tema para mudar instantaneamente as cores do site para todos os visitantes.
                            Quando desativado, o site retorna ao visual padrão da Ecosopis.
                            Tema atual: <strong>{THEME_DEFINITIONS.find(t => t.id === currentTheme)?.name}</strong>
                        </div>
                    </div>

                    {/* Theme cards grid */}
                    <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))",
                        gap: "1.25rem",
                    }}>
                        {THEME_DEFINITIONS.map((theme) => {
                            const isActive = currentTheme === theme.id;
                            return (
                                <div
                                    key={theme.id}
                                    style={{
                                        background: "white",
                                        borderRadius: "20px",
                                        overflow: "hidden",
                                        border: isActive
                                            ? `2.5px solid ${theme.primary}`
                                            : "2px solid #f0f0f0",
                                        boxShadow: isActive
                                            ? `0 8px 30px ${theme.primary}33`
                                            : "0 2px 12px rgba(0,0,0,0.06)",
                                        transition: "all 0.3s ease",
                                        position: "relative",
                                    }}
                                >
                                    {/* Active badge */}
                                    {isActive && (
                                        <div style={{
                                            position: "absolute",
                                            top: "14px",
                                            right: "14px",
                                            background: theme.primary,
                                            color: "white",
                                            fontSize: "0.7rem",
                                            fontWeight: 700,
                                            padding: "4px 10px",
                                            borderRadius: "20px",
                                            letterSpacing: "0.5px",
                                            textTransform: "uppercase",
                                            zIndex: 2,
                                        }}>
                                            ✓ ATIVO
                                        </div>
                                    )}

                                    {/* Color preview bar */}
                                    <div style={{
                                        height: "110px",
                                        background: theme.bg,
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: "12px",
                                        position: "relative",
                                        overflow: "hidden",
                                    }}>
                                        {/* Decorative background circles */}
                                        <div style={{
                                            position: "absolute",
                                            width: "160px",
                                            height: "160px",
                                            borderRadius: "50%",
                                            background: theme.accent,
                                            opacity: 0.4,
                                            top: "-40px",
                                            left: "-40px",
                                        }} />
                                        <div style={{
                                            position: "absolute",
                                            width: "100px",
                                            height: "100px",
                                            borderRadius: "50%",
                                            background: theme.primary,
                                            opacity: 0.15,
                                            bottom: "-30px",
                                            right: "-20px",
                                        }} />

                                        {/* Color swatches */}
                                        <div style={{ display: "flex", gap: "8px", alignItems: "center", zIndex: 1 }}>
                                            {[theme.primary, theme.primaryDark, theme.bg, theme.accent].map((color, i) => (
                                                <div
                                                    key={i}
                                                    title={color}
                                                    style={{
                                                        width: i === 0 ? "52px" : "36px",
                                                        height: i === 0 ? "52px" : "36px",
                                                        borderRadius: "50%",
                                                        background: color,
                                                        border: "3px solid white",
                                                        boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                                                        transition: "transform 0.2s",
                                                    }}
                                                />
                                            ))}
                                        </div>

                                        {/* Big emoji */}
                                        <div style={{
                                            fontSize: "2.5rem",
                                            position: "absolute",
                                            right: "20px",
                                            top: "50%",
                                            transform: "translateY(-50%)",
                                            zIndex: 1,
                                            filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.1))",
                                        }}>
                                            {theme.emoji}
                                        </div>
                                    </div>

                                    {/* Card content */}
                                    <div style={{ padding: "1.25rem 1.5rem" }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                                            <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "#1a1a1a", margin: 0 }}>
                                                {theme.name}
                                            </h3>
                                        </div>

                                        <p style={{
                                            fontSize: "0.85rem",
                                            color: "#666",
                                            lineHeight: 1.5,
                                            marginBottom: "1rem",
                                        }}>
                                            {theme.description}
                                        </p>

                                        {/* Tags */}
                                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "1rem" }}>
                                            {theme.tags.map(tag => (
                                                <span key={tag} style={{
                                                    fontSize: "0.7rem",
                                                    fontWeight: 600,
                                                    padding: "3px 10px",
                                                    borderRadius: "20px",
                                                    background: `${theme.primary}18`,
                                                    color: theme.primaryDark,
                                                    border: `1px solid ${theme.primary}30`,
                                                }}>
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>

                                        {/* Features list */}
                                        <ul style={{ listStyle: "none", padding: 0, margin: "0 0 1.25rem 0" }}>
                                            {theme.features.map(f => (
                                                <li key={f} style={{
                                                    fontSize: "0.82rem",
                                                    color: "#444",
                                                    padding: "3px 0",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    gap: "7px",
                                                }}>
                                                    <span style={{ color: theme.primary, fontWeight: 700 }}>✓</span>
                                                    {f}
                                                </li>
                                            ))}
                                        </ul>

                                        {/* Action button */}
                                        {isActive ? (
                                            <div style={{
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: "8px",
                                                padding: "0.75rem",
                                                borderRadius: "10px",
                                                background: `${theme.primary}12`,
                                                border: `1.5px solid ${theme.primary}40`,
                                                color: theme.primaryDark,
                                                fontWeight: 700,
                                                fontSize: "0.88rem",
                                            }}>
                                                <div style={{ display: "flex", alignItems: "center", width: "100%" }}>
                                                    <span>✓</span> Tema Ativo
                                                    {theme.id !== "default" && (
                                                        <button
                                                            onClick={() => handleActivate("default")}
                                                            disabled={saving}
                                                            style={{
                                                                marginLeft: "auto",
                                                                background: "none",
                                                                border: "1.5px solid #999",
                                                                borderRadius: "8px",
                                                                padding: "4px 12px",
                                                                fontSize: "0.78rem",
                                                                cursor: "pointer",
                                                                color: "#555",
                                                                fontWeight: 600,
                                                                transition: "all 0.2s",
                                                            }}
                                                        >
                                                            {saving ? "..." : "Desativar"}
                                                        </button>
                                                    )}
                                                </div>

                                            </div>
                                        ) : (
                                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                                <button
                                                    onClick={() => handleActivate(theme.id)}
                                                    disabled={saving}
                                                    style={{
                                                        width: "100%",
                                                        padding: "0.75rem",
                                                        borderRadius: "10px",
                                                        border: "none",
                                                        background: `linear-gradient(135deg, ${theme.primary} 0%, ${theme.primaryDark} 100%)`,
                                                        color: "white",
                                                        fontWeight: 700,
                                                        fontSize: "0.9rem",
                                                        cursor: saving ? "not-allowed" : "pointer",
                                                        opacity: saving ? 0.7 : 1,
                                                        transition: "all 0.2s",
                                                        boxShadow: `0 4px 14px ${theme.primary}44`,
                                                    }}
                                                >
                                                    {saving ? "Salvando..." : `${theme.emoji} Ativar ${theme.name}`}
                                                </button>

                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Preview section */}
                    <div style={{
                        marginTop: "2.5rem",
                        background: "white",
                        borderRadius: "16px",
                        padding: "1.5rem",
                        border: "1px solid #f0f0f0",
                    }}>
                        <h3 style={{ fontWeight: 700, marginBottom: "1rem", color: "#1a1a1a" }}>
                            🔍 Preview do Tema Atual
                        </h3>
                        {(() => {
                            const theme = THEME_DEFINITIONS.find(t => t.id === currentTheme)!;
                            return (
                                <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center" }}>
                                    <div style={{
                                        padding: "0.6rem 1.5rem",
                                        borderRadius: "8px",
                                        background: theme.primary,
                                        color: "white",
                                        fontWeight: 700,
                                        fontSize: "0.9rem",
                                    }}>
                                        Botão Principal
                                    </div>
                                    <div style={{
                                        padding: "0.6rem 1.5rem",
                                        borderRadius: "8px",
                                        border: `2px solid ${theme.primary}`,
                                        color: theme.primary,
                                        fontWeight: 700,
                                        fontSize: "0.9rem",
                                        background: "transparent",
                                    }}>
                                        Botão Outline
                                    </div>
                                    <div style={{
                                        padding: "0.5rem 1rem",
                                        borderRadius: "20px",
                                        background: theme.accent,
                                        color: theme.primaryDark,
                                        fontWeight: 600,
                                        fontSize: "0.8rem",
                                    }}>
                                        Badge / Tag
                                    </div>
                                    <div style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "8px",
                                        padding: "0.5rem 1rem",
                                        borderRadius: "8px",
                                        background: theme.bg,
                                        border: "1px solid #e0e0e0",
                                        fontSize: "0.85rem",
                                        color: "#333",
                                    }}>
                                        <div style={{ width: "14px", height: "14px", borderRadius: "3px", background: theme.bg, border: "1px solid #ccc" }} />
                                        Fundo: <strong>{theme.bg}</strong>
                                    </div>
                                </div>
                            );
                        })()}
                    </div>
                </div>

                <style>{`
                    @keyframes slideInRight {
                        from { opacity: 0; transform: translateX(40px); }
                        to { opacity: 1; transform: translateX(0); }
                    }
                `}</style>
            </main>
        </AdminLayout>
    );
}
