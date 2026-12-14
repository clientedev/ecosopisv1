"use client";
import styles from "./BrandLoader.module.css";

/**
 * Enfeites de Natal sobre a árvore da logo (mesma proporção 1024x576 do vídeo de carregamento).
 * Só aparece com o tema "natal" (regra em CSS, então não depende de hidratação).
 * Bolas, estrela e luzinhas surgem depois que a árvore termina de ser desenhada.
 */
const BALLS: [number, number][] = [[564, 230], [420, 218], [336, 224], [396, 344], [726, 290], [624, 308], [660, 206], [522, 122], [498, 218], [300, 344], [438, 146], [600, 122], [546, 290], [456, 272], [342, 290]];
const LIGHTS: [number, number][] = [[596, 158], [461, 228], [616, 238], [501, 258], [626, 188], [536, 158], [361, 253], [466, 118], [691, 333], [406, 303], [361, 323], [306, 278], [731, 328], [461, 338], [561, 118], [401, 143], [461, 173], [691, 253], [671, 288], [576, 193], [606, 338], [371, 183]];
const PALETTE = ["red", "gold", "cream", "berry"] as const;

export default function NatalTreeOrnaments() {
    return (
        <svg className={styles.natalLayer} viewBox="0 0 1024 576" aria-hidden="true" focusable="false">
            <defs>
                <radialGradient id="nb-red" cx=".35" cy=".3"><stop offset="0" stopColor="#ff7a6e" /><stop offset=".55" stopColor="#d8333c" /><stop offset="1" stopColor="#8f1820" /></radialGradient>
                <radialGradient id="nb-gold" cx=".35" cy=".3"><stop offset="0" stopColor="#fff0b0" /><stop offset=".55" stopColor="#e3b955" /><stop offset="1" stopColor="#a8761c" /></radialGradient>
                <radialGradient id="nb-cream" cx=".35" cy=".3"><stop offset="0" stopColor="#ffffff" /><stop offset=".6" stopColor="#f3e6c8" /><stop offset="1" stopColor="#c9b78d" /></radialGradient>
                <radialGradient id="nb-berry" cx=".35" cy=".3"><stop offset="0" stopColor="#d9707a" /><stop offset=".55" stopColor="#a8242b" /><stop offset="1" stopColor="#5e1015" /></radialGradient>
                <radialGradient id="nb-glow"><stop offset="0" stopColor="#fff3b8" stopOpacity="1" /><stop offset=".4" stopColor="#ffd66b" stopOpacity=".55" /><stop offset="1" stopColor="#ffd66b" stopOpacity="0" /></radialGradient>
            </defs>
            {LIGHTS.map(([x, y], i) => (
                <g key={`l${i}`} transform={`translate(${x} ${y})`}>
                    <g className={styles.nLight} style={{ animationDelay: `${1.7 + (i % 7) * 0.13}s, ${2.4 + (i % 5) * 0.37}s` }}>
                        <circle r="11" fill="url(#nb-glow)" />
                        <circle r="3.2" fill="#fff6c8" />
                    </g>
                </g>
            ))}
            {BALLS.map(([x, y], i) => {
                const c = PALETTE[i % PALETTE.length];
                return (
                    <g key={`b${i}`} transform={`translate(${x} ${y})`}>
                        <g className={styles.nBall} style={{ animationDelay: `${1.0 + i * 0.085}s` }}>
                            <ellipse cx="3" cy="18" rx="14" ry="3" fill="#000" opacity=".1" />
                            <circle r="17" fill={`url(#nb-${c})`} stroke="rgba(0,0,0,.18)" strokeWidth="1" />
                            {c === "berry" && <path d="M-16 -2 Q0 6 16 -2" fill="none" stroke="#f3c969" strokeWidth="2.4" />}
                            {c === "red" && <path d="M-12 8 L12 -8 M-14 -2 L4 -14" stroke="#fff3c9" strokeWidth="1.8" strokeLinecap="round" opacity=".85" />}
                            {c === "gold" && <circle r="9" fill="none" stroke="#fff3c9" strokeWidth="1.4" opacity=".7" />}
                            <ellipse cx="-6" cy="-7" rx="4.5" ry="2.6" transform="rotate(-35 -6 -7)" fill="#fff" opacity=".8" />
                            <rect x="-5" y="-23" width="10" height="7" rx="1.5" fill="#d9a441" stroke="#8a6212" strokeWidth=".8" />
                            <circle cy="-26" r="3.4" fill="none" stroke="#d9a441" strokeWidth="1.8" />
                        </g>
                    </g>
                );
            })}
            <g transform="translate(514 92)">
                <g className={styles.nStar}>
                    <circle r="46" fill="url(#nb-glow)" />
                    <path d="M0 -30 L8.4 -10.4 29.8 -9.3 13.4 4.4 18.6 25.2 0 14 -18.6 25.2 -13.4 4.4 -29.8 -9.3 -8.4 -10.4Z" fill="#f2c94c" stroke="#b8860b" strokeWidth="2.2" strokeLinejoin="round" />
                    <path d="M0 -30 L8.4 -10.4 0 14 -18.6 25.2 -13.4 4.4 -29.8 -9.3 -8.4 -10.4Z" fill="#fbe38a" opacity=".75" />
                </g>
            </g>
        </svg>
    );
}
