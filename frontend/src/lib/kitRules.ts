// Regras de encaixe dos kits na sacolinha (testadas pela equipe com produtos reais).
// A sacolinha NÃO comporta tônicos nem sabonete líquido. O sabonete de açafrão vai em caixinha
// e ocupa mais espaço que os sabonetes produzidos aqui (argila rosa, verde, branca, carvão...).
// Para liberar uma nova combinação, basta incluir uma receita em KIT_RECIPES depois de testá-la.

export type KitCategory =
    | "OLEO_VEGETAL"
    | "OLEO_ESSENCIAL"
    | "DESODORANTE"
    | "CREME_FACIAL"
    | "CREME_PE"
    | "SABONETE_BARRA"
    | "SABONETE_ACAFRAO";

export const CATEGORY_LABEL: Record<KitCategory, string> = {
    OLEO_VEGETAL: "Óleos vegetais",
    OLEO_ESSENCIAL: "Óleos essenciais",
    DESODORANTE: "Desodorantes",
    CREME_FACIAL: "Cremes faciais",
    CREME_PE: "Cremes para os pés",
    SABONETE_BARRA: "Sabonetes em barra",
    SABONETE_ACAFRAO: "Sabonete de açafrão",
};

export const CATEGORY_ORDER: KitCategory[] = [
    "SABONETE_BARRA",
    "SABONETE_ACAFRAO",
    "DESODORANTE",
    "CREME_FACIAL",
    "CREME_PE",
    "OLEO_VEGETAL",
    "OLEO_ESSENCIAL",
];

const norm = (s: string) =>
    (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Classifica um produto do catálogo; null = não cabe em kit (tônicos, sabonete líquido, kits, etc.). */
export function classifyForKit(name: string): KitCategory | null {
    const n = norm(name);
    if (/\bkit\b/.test(n)) return null;
    if (n.includes("tonico")) return null;
    if (n.includes("sabonete") && (n.includes("liquido") || n.includes("intimo"))) return null;
    if (/\boleo essencial/.test(n)) return "OLEO_ESSENCIAL";
    if (/\boleos?\b/.test(n)) return "OLEO_VEGETAL";
    if (n.includes("desodorante")) return "DESODORANTE";
    if (n.includes("sabonete") && n.includes("acafrao")) return "SABONETE_ACAFRAO";
    if (n.includes("sabonete")) return "SABONETE_BARRA";
    if (n.includes("creme") && (n.includes("pe ") || n.includes("pes") || n.includes("rachadura") || n.endsWith(" pe")))
        return "CREME_PE";
    if (n.includes("creme")) return "CREME_FACIAL";
    return null;
}

// Espaço que cada item ocupa na sacolinha (a sacolinha comporta KIT_CAPACITY de espaço).
// Calibrado com as combinações testadas pela equipe; ajuste aqui se testar outras.
export const KIT_CAPACITY = 6;
export const CATEGORY_SIZE: Record<KitCategory, number> = {
    OLEO_VEGETAL: 1,
    OLEO_ESSENCIAL: 1,
    SABONETE_BARRA: 1,
    SABONETE_ACAFRAO: 1.5, // vai na caixinha: ocupa mais
    DESODORANTE: 2,
    CREME_FACIAL: 2,
    CREME_PE: 2,
};
export const MAX_ACAFRAO = 3;

export type KitCounts = Partial<Record<KitCategory, number>>;

export const usedSpace = (counts: KitCounts) =>
    (Object.keys(counts) as KitCategory[]).reduce((acc, c) => acc + (counts[c] || 0) * CATEGORY_SIZE[c], 0);

/** Cabe se o espaço total não passa da capacidade e respeita o limite de sabonetes de açafrão. */
export const fits = (counts: KitCounts) =>
    usedSpace(counts) <= KIT_CAPACITY + 1e-9 && (counts.SABONETE_ACAFRAO || 0) <= MAX_ACAFRAO;

export const countUnits = (counts: KitCounts) => Object.values(counts).reduce((a, b) => a + (b || 0), 0);
