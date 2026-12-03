"use client";

import React, { useEffect, useRef, useState } from "react";
import styles from "./BrandLoader.module.css";

export interface BrandLoaderProps {
    fullScreen?: boolean;
    fadeOut?: boolean;
    size?: "sm" | "md" | "lg";
    className?: string;
    /**
     * true  = animated tree splash (used only on site entry, by LoadingProvider)
     * false = discreet spinner (route changes, page sections, checkout processing)
     */
    splash?: boolean;
    onCycleComplete?: () => void;
}

function Spinner({ fullScreen, fadeOut, className }: { fullScreen: boolean; fadeOut: boolean; className: string }) {
    if (fullScreen) {
        return (
            <aside
                aria-label="Carregando"
                role="status"
                aria-live="polite"
                className={`${styles.spinnerOverlay} ${fadeOut ? styles.fadeOut : ""} ${className}`}
            >
                <span className={styles.spinner} />
            </aside>
        );
    }
    return (
        <div role="status" aria-live="polite" aria-label="Carregando" className={`${styles.spinnerInline} ${className}`}>
            <span className={styles.spinner} />
        </div>
    );
}

function TreeSplash({
    fadeOut,
    size,
    className,
    onCycleComplete,
}: {
    fadeOut: boolean;
    size?: "sm" | "md" | "lg";
    className: string;
    onCycleComplete?: () => void;
}) {
    const effectiveSize = size || "lg";
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const completedRef = useRef(false);
    const [useVideo, setUseVideo] = useState(true);
    // Key ensures GIF restarts from frame 0 if video is fallback
    const [mountTimestamp] = useState(() => Date.now());

    const signalCycleDone = () => {
        if (completedRef.current) return;
        completedRef.current = true;
        onCycleComplete?.();
    };

    const sizeClass =
        effectiveSize === "sm" ? styles.sizeSm :
        effectiveSize === "lg" ? styles.sizeLg : styles.sizeMd;
    const width = effectiveSize === "sm" ? 160 : effectiveSize === "lg" ? 380 : 280;

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.currentTime = 0;
            videoRef.current.playbackRate = 1.65;
            const playPromise = videoRef.current.play();
            if (playPromise !== undefined) {
                playPromise.catch(() => setUseVideo(false));
            }
        }
    }, []);

    useEffect(() => {
        if (!useVideo) {
            const gifTimer = setTimeout(signalCycleDone, 3725);
            return () => clearTimeout(gifTimer);
        }
    }, [useVideo]);

    const gif = (
        <img
            src={`/loading.gif?v=${mountTimestamp}`}
            alt="Carregando..."
            className={styles.gifMedia}
            width={width}
            height="auto"
            loading="eager"
            decoding="async"
        />
    );

    return (
        <aside
            aria-label="Carregando"
            role="status"
            aria-live="polite"
            data-brand-splash=""
            {...(fadeOut ? { "data-fading": "" } : {})}
            className={`${styles.fullScreenWrapper} ${fadeOut ? styles.fadeOut : ""} ${sizeClass} ${className}`}
        >
            <div className={styles.loaderCard}>
                {useVideo ? (
                    <video
                        ref={videoRef}
                        autoPlay
                        muted
                        playsInline
                        preload="auto"
                        className={styles.gifMedia}
                        width={width}
                        height="auto"
                        onEnded={signalCycleDone}
                        onError={() => setUseVideo(false)}
                    >
                        <source src="/loading.mp4" type="video/mp4" />
                        {gif}
                    </video>
                ) : gif}
            </div>
        </aside>
    );
}

export default function BrandLoader({
    fullScreen = false,
    fadeOut = false,
    size,
    className = "",
    splash = false,
    onCycleComplete,
}: BrandLoaderProps) {
    if (splash) return <TreeSplash fadeOut={fadeOut} size={size} className={className} onCycleComplete={onCycleComplete} />;
    return <Spinner fullScreen={fullScreen} fadeOut={fadeOut} className={className} />;
}
