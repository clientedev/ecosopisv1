"use client";

import { useCallback, useEffect, useState } from "react";
import {
    CheckCircle2,
    Copy,
    FileDown,
    KeyRound,
    Loader2,
    PackageCheck,
    Send,
    X,
    AlertCircle,
} from "lucide-react";
import styles from "./AccessReminderModal.module.css";

interface ReminderUser {
    id: number;
    full_name?: string;
    email?: string;
}

interface PreviewData {
    user_id: number;
    customer_name: string;
    email: string;
    subject: string;
    reset_link: string;
    expires_at: string;
    orders_count: number;
    html: string;
}

interface AccessReminderModalProps {
    user: ReminderUser | null;
    onClose: () => void;
}

export default function AccessReminderModal({ user, onClose }: AccessReminderModalProps) {
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [preview, setPreview] = useState<PreviewData | null>(null);
    const [sending, setSending] = useState(false);
    const [downloadingPdf, setDownloadingPdf] = useState(false);
    const [copied, setCopied] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const loadPreview = useCallback(async (targetUser: ReminderUser) => {
        setLoadingPreview(true);
        setPreviewError(null);
        setFeedback(null);
        setPreview(null);
        setCopied(false);

        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`/api/auth/users/${targetUser.id}/access-reminder/preview`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                setPreviewError(err.detail || "Não foi possível gerar a prévia do e-mail.");
                return;
            }

            const data: PreviewData = await res.json();
            setPreview(data);
        } catch (error) {
            console.error("Erro ao carregar prévia do lembrete de acesso:", error);
            setPreviewError("Erro de conexão ao gerar a prévia.");
        } finally {
            setLoadingPreview(false);
        }
    }, []);

    useEffect(() => {
        if (user) {
            loadPreview(user);
        } else {
            setPreview(null);
            setPreviewError(null);
            setFeedback(null);
        }
    }, [user, loadPreview]);

    if (!user) return null;

    const handleCopyLink = async () => {
        if (!preview?.reset_link) return;
        try {
            await navigator.clipboard.writeText(preview.reset_link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // ignore clipboard errors
        }
    };

    const handleDownloadPdf = async () => {
        if (!user) return;
        setDownloadingPdf(true);
        setFeedback(null);

        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`/api/auth/users/${user.id}/access-reminder/pdf`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                setFeedback({
                    type: "error",
                    text: err.detail || "Erro ao gerar o PDF.",
                });
                return;
            }

            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `acesso-ecosopis-${user.id}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);

            setFeedback({
                type: "success",
                text: "PDF emitido e baixado com sucesso!",
            });
        } catch (error) {
            console.error("Erro ao emitir PDF de acesso:", error);
            setFeedback({
                type: "error",
                text: "Erro de conexão ao emitir o PDF.",
            });
        } finally {
            setDownloadingPdf(false);
        }
    };

    const handleSendEmail = async () => {
        if (!user) return;
        setSending(true);
        setFeedback(null);

        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`/api/auth/users/${user.id}/access-reminder/send`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                setFeedback({
                    type: "success",
                    text: data.message || `E-mail enviado para ${preview?.email || user.email}!`,
                });
            } else {
                setFeedback({
                    type: "error",
                    text: data.detail || "Não foi possível enviar o e-mail.",
                });
            }
        } catch (error) {
            console.error("Erro ao enviar e-mail de lembrete de acesso:", error);
            setFeedback({
                type: "error",
                text: "Erro de conexão ao enviar o e-mail.",
            });
        } finally {
            setSending(false);
        }
    };

    return (
        <div className={styles.overlay} onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="access-reminder-title">
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.header}>
                    <div className={styles.headerInfo}>
                        <h2 id="access-reminder-title" className={styles.title}>
                            <KeyRound size={20} color="#2d5a27" />
                            Prévia do E-mail de Acesso
                        </h2>
                        <div className={styles.metaRow}>
                            <span>
                                <strong>Para:</strong> {preview?.email || user.email || "—"}
                            </span>
                            {preview && (
                                <>
                                    <span>
                                        <strong>Assunto:</strong> {preview.subject}
                                    </span>
                                    <span
                                        className={`${styles.ordersBadge} ${
                                            preview.orders_count === 0 ? styles.ordersBadgeEmpty : ""
                                        }`}
                                    >
                                        <PackageCheck size={14} />
                                        {preview.orders_count === 0
                                            ? "Sem pedidos comprados/enviados/entregues"
                                            : `${preview.orders_count} ${
                                                  preview.orders_count === 1
                                                      ? "pedido incluído"
                                                      : "pedidos incluídos"
                                              }`}
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                    <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Fechar">
                        <X size={18} />
                    </button>
                </div>

                {preview?.reset_link && (
                    <div className={styles.linkBar}>
                        <span className={styles.linkText} title={preview.reset_link}>
                            <strong>Link de redefinição (auto-login):</strong> {preview.reset_link}
                        </span>
                        <button type="button" className={styles.copyBtn} onClick={handleCopyLink}>
                            <Copy size={13} />
                            {copied ? "Copiado!" : "Copiar link"}
                        </button>
                    </div>
                )}

                <div className={styles.body}>
                    {loadingPreview && (
                        <div className={styles.stateBox}>
                            <Loader2 size={28} className={styles.spin} color="#2d5a27" />
                            <span>Gerando prévia com dados de acesso e pedidos do cliente...</span>
                        </div>
                    )}

                    {!loadingPreview && previewError && (
                        <div className={styles.stateBox}>
                            <AlertCircle size={28} color="#dc2626" />
                            <span style={{ color: "#991b1b" }}>{previewError}</span>
                            <button type="button" className={styles.retryBtn} onClick={() => loadPreview(user)}>
                                Tentar novamente
                            </button>
                        </div>
                    )}

                    {!loadingPreview && preview && (
                        <iframe
                            title="Prévia do e-mail de acesso"
                            srcDoc={preview.html}
                            sandbox="allow-popups"
                            className={styles.previewFrame}
                        />
                    )}

                    {feedback && (
                        <div
                            className={`${styles.feedbackBanner} ${
                                feedback.type === "success" ? styles.feedbackSuccess : styles.feedbackError
                            }`}
                        >
                            {feedback.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                            <span>{feedback.text}</span>
                        </div>
                    )}
                </div>

                <div className={styles.footer}>
                    <button type="button" className={styles.btnSecondary} onClick={onClose}>
                        Fechar
                    </button>
                    <div className={styles.footerActions}>
                        <button
                            type="button"
                            className={styles.btnPdf}
                            onClick={handleDownloadPdf}
                            disabled={loadingPreview || !!previewError || downloadingPdf}
                            title="Emitir e baixar PDF com o acesso, link de redefinição e pedidos do cliente"
                        >
                            {downloadingPdf ? (
                                <>
                                    <Loader2 size={16} className={styles.spin} />
                                    Gerando PDF...
                                </>
                            ) : (
                                <>
                                    <FileDown size={16} />
                                    Emitir PDF
                                </>
                            )}
                        </button>
                        <button
                            type="button"
                            className={styles.btnSend}
                            onClick={handleSendEmail}
                            disabled={loadingPreview || !!previewError || sending}
                            title="Enviar este e-mail de lembrete de acesso para o cliente"
                        >
                            {sending ? (
                                <>
                                    <Loader2 size={16} className={styles.spin} />
                                    Enviando...
                                </>
                            ) : (
                                <>
                                    <Send size={16} />
                                    Enviar E-mail
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
