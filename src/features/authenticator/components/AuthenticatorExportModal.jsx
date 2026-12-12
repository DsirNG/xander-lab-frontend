import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Check, Copy, Eye, EyeOff, Smartphone } from "lucide-react";
import { useTranslation } from "react-i18next";
import Modal from "@shared/ui/overlays/Modal";
import Button from "@shared/ui/primitives/Button";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import { useToast } from "@shared/hooks/useToast";
import { authenticatorService } from "../services/authenticatorService";
import { formatBase32Groups } from "../utils/otpauthParser";
import { generateQrDataUrl } from "../utils/qrCodec";

const AuthenticatorExportModal = ({ item, onClose }) => {
    const { t } = useTranslation();
    const toast = useToast();
    const isOpen = Boolean(item);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [exportData, setExportData] = useState(null);
    const [qrDataUrl, setQrDataUrl] = useState("");
    const [showSecret, setShowSecret] = useState(false);
    const [copiedField, setCopiedField] = useState("");
    const requestIdRef = useRef(0);
    const copyTimerRef = useRef(null);

    useEffect(() => {
        if (!item?.id) {
            setExportData(null);
            setQrDataUrl("");
            setShowSecret(false);
            setError("");
            return undefined;
        }

        const currentReq = ++requestIdRef.current;
        setLoading(true);
        setError("");
        setExportData(null);
        setQrDataUrl("");
        setShowSecret(false);

        authenticatorService
            .exportSecret(item.id, { _silent: true })
            .then(async (data) => {
                if (currentReq !== requestIdRef.current) return;
                const qrUrl = await generateQrDataUrl(data.otpauthUri);
                if (currentReq !== requestIdRef.current) return;
                setExportData(data);
                setQrDataUrl(qrUrl);
            })
            .catch((err) => {
                if (currentReq !== requestIdRef.current) return;
                setError(
                    err?.message || t("authenticator.exportModal.loadFailed"),
                );
            })
            .finally(() => {
                if (currentReq === requestIdRef.current) {
                    setLoading(false);
                }
            });

        return () => {
            requestIdRef.current += 1;
        };
    }, [item?.id, t]);

    useEffect(
        () => () => {
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        },
        [],
    );

    const copyValue = async (value, fieldKey) => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setCopiedField(fieldKey);
            toast.success(t("authenticator.copiedToast"));
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopiedField(""), 1800);
        } catch {
            toast.error(t("authenticator.copyFailedToast"));
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={t("authenticator.exportModal.title")}
            width="max-w-md"
            height={560}
            footer={
                <div className="flex justify-end">
                    <Button variant="ink" size="sm" onClick={onClose}>
                        {t("common.close")}
                    </Button>
                </div>
            }
        >
            {loading ? (
                <div className="flex min-h-64 items-center justify-center">
                    <LoadingSpinner
                        size="md"
                        text={t("authenticator.exportModal.loading")}
                    />
                </div>
            ) : error ? (
                <div
                    role="alert"
                    className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-caption text-danger-fg"
                >
                    {error}
                </div>
            ) : exportData ? (
                <div className="space-y-4">
                    <div className="flex items-start gap-2.5 rounded-card border border-border bg-surface p-3">
                        <Smartphone
                            className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary"
                            aria-hidden="true"
                        />
                        <div className="text-caption text-ink-muted">
                            {t("authenticator.exportModal.scanHint")}
                        </div>
                    </div>

                    <div className="flex flex-col items-center rounded-card border border-border bg-surface-elevated p-4">
                        <div className="text-title text-ink">
                            {exportData.issuer || exportData.accountName}
                        </div>
                        {exportData.issuer &&
                        exportData.accountName !== exportData.issuer ? (
                            <div className="mt-0.5 text-caption text-ink-muted">
                                {exportData.accountName}
                            </div>
                        ) : null}

                        {qrDataUrl ? (
                            <div className="mt-3 overflow-hidden rounded-xl border border-border bg-surface p-1.5 shadow-subtle">
                                <img
                                    src={qrDataUrl}
                                    alt={t("authenticator.exportModal.qrAlt")}
                                    className="h-48 w-48 rounded-lg select-none"
                                />
                            </div>
                        ) : null}
                    </div>

                    <div className="space-y-2 rounded-card border border-border bg-surface p-3.5">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-caption font-medium text-ink-secondary">
                                {t("authenticator.fields.secret")}
                            </span>
                            <div className="flex items-center gap-1">
                                <Button
                                    variant="ghost"
                                    size="xs"
                                    icon={showSecret ? EyeOff : Eye}
                                    aria-label={
                                        showSecret
                                            ? t(
                                                  "authenticator.exportModal.hideSecret",
                                              )
                                            : t(
                                                  "authenticator.exportModal.showSecret",
                                              )
                                    }
                                    onClick={() => setShowSecret((s) => !s)}
                                />
                                <Button
                                    variant="ghost"
                                    size="xs"
                                    icon={
                                        copiedField === "secret" ? Check : Copy
                                    }
                                    onClick={() =>
                                        copyValue(exportData.secret, "secret")
                                    }
                                >
                                    {copiedField === "secret"
                                        ? t("authenticator.copied")
                                        : t("common.copy")}
                                </Button>
                            </div>
                        </div>
                        <div className="break-all rounded-lg border border-border-subtle bg-surface-elevated px-3 py-2 font-mono text-caption tabular-nums text-ink">
                            {showSecret
                                ? formatBase32Groups(exportData.secret)
                                : "•••• •••• •••• ••••"}
                        </div>
                    </div>
                </div>
            ) : null}
        </Modal>
    );
};

AuthenticatorExportModal.propTypes = {
    item: PropTypes.shape({
        id: PropTypes.string,
        issuer: PropTypes.string,
        accountName: PropTypes.string,
    }),
    onClose: PropTypes.func.isRequired,
};

export default AuthenticatorExportModal;
