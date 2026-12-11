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

type Group = { cats: KitCategory[]; max: number };
export interface KitRecipe {
    label: string;
    groups: Group[];
}

export const KIT_RECIPES: KitRecipe[] = [
    { label: "Até 6 óleos (vegetais ou essenciais)", groups: [{ cats: ["OLEO_VEGETAL", "OLEO_ESSENCIAL"], max: 6 }] },
    { label: "1 desodorante + 2 óleos vegetais", groups: [{ cats: ["DESODORANTE"], max: 1 }, { cats: ["OLEO_VEGETAL"], max: 2 }] },
    { label: "1 creme facial + 1 sabonete em barra", groups: [{ cats: ["CREME_FACIAL"], max: 1 }, { cats: ["SABONETE_BARRA"], max: 1 }] },
    { label: "1 desodorante + 1 sabonete de açafrão", groups: [{ cats: ["DESODORANTE"], max: 1 }, { cats: ["SABONETE_ACAFRAO"], max: 1 }] },
    { label: "Até 3 sabonetes de açafrão", groups: [{ cats: ["SABONETE_ACAFRAO"], max: 3 }] },
    { label: "3 sabonetes em barra + 1 sabonete de açafrão", groups: [{ cats: ["SABONETE_BARRA"], max: 3 }, { cats: ["SABONETE_ACAFRAO"], max: 1 }] },
    { label: "1 desodorante + 1 creme facial + 1 creme para os pés", groups: [{ cats: ["DESODORANTE"], max: 1 }, { cats: ["CREME_FACIAL"], max: 1 }, { cats: ["CREME_PE"], max: 1 }] },
];

export type KitCounts = Partial<Record<KitCategory, number>>;

/** A seleção cabe se estiver contida (em quantidades) em ao menos uma combinação testada. */
export function recipesThatFit(counts: KitCounts): KitRecipe[] {
    return KIT_RECIPES.filter((r) => {
        const used = new Set<KitCategory>();
        for (const g of r.groups) {
            let sum = 0;
            for (const c of g.cats) {
                sum += counts[c] || 0;
                used.add(c);
            }
            if (sum > g.max) return false;
        }
        return (Object.keys(counts) as KitCategory[]).every((c) => !(counts[c] || 0) || used.has(c));
    });
}

export const fits = (counts: KitCounts) => recipesThatFit(counts).length > 0;
export const countUnits = (counts: KitCounts) => Object.values(counts).reduce((a, b) => a + (b || 0), 0);
