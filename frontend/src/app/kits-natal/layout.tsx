import type { Metadata } from "next";

// Página ainda sem botão de acesso no site: fica fora dos buscadores até ser liberada.
export const metadata: Metadata = {
    title: "Monte seu Kit de Natal | ECOSOPIS",
    description: "Monte o seu kit de Natal Ecosopis na sacolinha de algodão cru com cosméticos naturais.",
    robots: { index: false, follow: false },
};

export default function KitsNatalLayout({ children }: { children: React.ReactNode }) {
    return children;
}
