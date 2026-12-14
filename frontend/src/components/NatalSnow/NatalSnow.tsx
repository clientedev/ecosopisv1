"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";

/**
 * Tema Natal: neve caindo devagar sobre o site todo (canvas, sem capturar cliques).
 * Desligada no /admin e com prefers-reduced-motion; pausa quando a aba fica escondida.
 */
export default function NatalSnow() {
    const { activeTheme } = useTheme();
    const pathname = usePathname() || "";
    const enabled = activeTheme === "natal" && !pathname.startsWith("/admin");
    const ref = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (!enabled) return;
        if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const canvas = ref.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;

        let w = 0, h = 0, raf = 0, last = 0;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        type Flake = { x: number; y: number; r: number; vy: number; amp: number; ph: number; sp: number };
        let flakes: Flake[] = [];

        const make = (initial: boolean): Flake => ({
            x: Math.random() * w,
            y: initial ? Math.random() * h : -10,
            r: Math.random() * 2.6 + 1.2,
            vy: Math.random() * 28 + 22,
            amp: Math.random() * 18 + 6,
            ph: Math.random() * Math.PI * 2,
            sp: Math.random() * 0.8 + 0.4,
        });

        const resize = () => {
            w = window.innerWidth; h = window.innerHeight;
            canvas.width = w * dpr; canvas.height = h * dpr;
            canvas.style.width = w + "px"; canvas.style.height = h + "px";
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const count = w < 768 ? 34 : 70;
            flakes = Array.from({ length: count }, () => make(true));
        };

        const frame = (t: number) => {
            raf = requestAnimationFrame(frame);
            const dt = Math.min((t - (last || t)) / 1000, 0.05);
            last = t;
            ctx.clearRect(0, 0, w, h);
            for (const f of flakes) {
                f.y += f.vy * dt;
                f.ph += f.sp * dt;
                const x = f.x + Math.sin(f.ph) * f.amp;
                if (f.y > h + 10) Object.assign(f, make(false));
                // branco com contorno azul clarinho: aparece tanto no fundo creme quanto no escuro
                ctx.beginPath();
                ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
                ctx.fillStyle = "rgba(255,255,255,0.95)";
                ctx.fill();
                ctx.lineWidth = 0.8;
                ctx.strokeStyle = "rgba(120,155,200,0.55)";
                ctx.stroke();
            }
        };

        const onVis = () => {
            cancelAnimationFrame(raf);
            if (!document.hidden) { last = 0; raf = requestAnimationFrame(frame); }
        };

        resize();
        raf = requestAnimationFrame(frame);
        window.addEventListener("resize", resize);
        document.addEventListener("visibilitychange", onVis);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener("resize", resize);
            document.removeEventListener("visibilitychange", onVis);
        };
    }, [enabled]);

    if (!enabled) return null;
    return (
        <canvas
            ref={ref}
            aria-hidden="true"
            style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 900 }}
        />
    );
}
