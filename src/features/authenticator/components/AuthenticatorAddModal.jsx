import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import {
    Camera,
    CameraOff,
    Check,
    ChevronDown,
    ChevronUp,
    ImageUp,
    KeyRound,
    QrCode,
    Sparkles,
    Trash2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import Modal from "@shared/ui/overlays/Modal";
import Button from "@shared/ui/primitives/Button";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import SegmentedTabs from "@shared/ui/navigation/SegmentedTabs";
import { formInputCls } from "@shared/ui/forms/formStyles";
import {
    normalizeBase32Secret,
    parseAuthenticatorPayload,
} from "../utils/otpauthParser";
import { decodeQrFromImageFile, decodeQrFromSource } from "../utils/qrCodec";

const DEFAULT_MANUAL_FORM = {
    issuer: "",
    accountName: "",
    secret: "",
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    isPinned: false,
};

const ALGORITHM_OPTIONS = [
    { value: "SHA1", label: "SHA1 (Google / Microsoft)" },
    { value: "SHA256", label: "SHA256" },
    { value: "SHA512", label: "SHA512" },
];

const DIGITS_OPTIONS = [
    { value: "6", label: "6" },
    { value: "7", label: "7" },
    { value: "8", label: "8" },
];

const AuthenticatorAddModal = ({
    isOpen,
    onClose,
    editingItem = null,
    onSubmitSingle,
    onSubmitBatch,
}) => {
    const { t } = useTranslation();
    const isEdit = Boolean(editingItem);
    const [mode, setMode] = useState("qr");
    const [manualForm, setManualForm] = useState(DEFAULT_MANUAL_FORM);
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [uriInput, setUriInput] = useState("");
    const [parsedAccounts, setParsedAccounts] = useState([]);
    const [selectedIndices, setSelectedIndices] = useState(() => new Set());
    const [skippedHotpCount, setSkippedHotpCount] = useState(0);
    const [decoding, setDecoding] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [localError, setLocalError] = useState("");
    const [cameraActive, setCameraActive] = useState(false);

    const submittingRef = useRef(false);
    const fileInputRef = useRef(null);
    const videoRef = useRef(null);
    const mediaStreamRef = useRef(null);
    const scanTimerRef = useRef(null);

    const stopCamera = useCallback(() => {
        if (scanTimerRef.current) {
            clearInterval(scanTimerRef.current);
            scanTimerRef.current = null;
        }
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((track) => track.stop());
            mediaStreamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        setCameraActive(false);
    }, []);

    useEffect(() => {
        if (!isOpen) {
            stopCamera();
            return;
        }
        setLocalError("");
        setDecoding(false);
        setSubmitting(false);
        submittingRef.current = false;
        setUriInput("");
        setParsedAccounts([]);
        setSelectedIndices(new Set());
        setSkippedHotpCount(0);

        if (editingItem) {
            setMode("manual");
            setManualForm({
                issuer: editingItem.issuer || "",
                accountName: editingItem.accountName || "",
                secret: "",
                algorithm: editingItem.algorithm || "SHA1",
                digits: editingItem.digits || 6,
                period: editingItem.period || 30,
                isPinned: Boolean(editingItem.isPinned),
            });
            setShowAdvanced(
                editingItem.algorithm !== "SHA1" ||
                    editingItem.digits !== 6 ||
                    editingItem.period !== 30,
            );
        } else {
            setMode("qr");
            setManualForm(DEFAULT_MANUAL_FORM);
            setShowAdvanced(false);
        }
    }, [editingItem, isOpen, stopCamera]);

    useEffect(() => () => stopCamera(), [stopCamera]);

    const translateParseError = useCallback(
        (errorCode) => {
            const map = {
                empty: t("authenticator.errors.emptyInput"),
                invalid_uri: t("authenticator.errors.invalidQrUri"),
                unsupported_hotp: t("authenticator.errors.unsupportedHotp"),
                only_hotp_tokens: t("authenticator.errors.unsupportedHotp"),
                invalid_secret: t("authenticator.errors.invalidSecret"),
                invalid_migration_uri: t(
                    "authenticator.errors.invalidMigrationQr",
                ),
                missing_migration_data: t(
                    "authenticator.errors.invalidMigrationQr",
                ),
                invalid_migration_payload: t(
                    "authenticator.errors.invalidMigrationQr",
                ),
                empty_migration: t("authenticator.errors.emptyMigration"),
                unrecognized_format: t(
                    "authenticator.errors.unrecognizedFormat",
                ),
            };
            return (
                map[errorCode] || t("authenticator.errors.unrecognizedFormat")
            );
        },
        [t],
    );

    const applyDecodedText = useCallback(
        (rawText) => {
            const result = parseAuthenticatorPayload(rawText);
            if (result.error) {
                setLocalError(translateParseError(result.error));
                return false;
            }
            if (result.bareSecret) {
                setMode("manual");
                setManualForm((prev) => ({
                    ...prev,
                    secret: result.bareSecret,
                }));
                setLocalError("");
                return true;
            }
            setParsedAccounts(result.accounts || []);
            setSelectedIndices(
                new Set((result.accounts || []).map((_, idx) => idx)),
            );
            setSkippedHotpCount(result.skippedHotpCount || 0);
            setLocalError("");
            return true;
        },
        [translateParseError],
    );

    const handleDecodeImageFile = useCallback(
        async (file) => {
            if (!file) return;
            setLocalError("");
            setDecoding(true);
            try {
                const text = await decodeQrFromImageFile(file);
                if (!text) {
                    setLocalError(t("authenticator.errors.qrNotFoundInImage"));
                    return;
                }
                applyDecodedText(text);
            } catch {
                setLocalError(t("authenticator.errors.imageDecodeFailed"));
            } finally {
                setDecoding(false);
            }
        },
        [applyDecodedText, t],
    );

    // Support Ctrl+V / Cmd+V screenshot paste while on QR tab
    useEffect(() => {
        if (!isOpen || isEdit || mode !== "qr") return undefined;
        const handlePaste = (event) => {
            const items = event.clipboardData?.items;
            if (!items) return;
            for (const item of items) {
                if (item.type?.startsWith("image/")) {
                    const blob = item.getAsFile();
                    if (blob) {
                        event.preventDefault();
                        handleDecodeImageFile(blob);
                        return;
                    }
                }
            }
        };
        window.addEventListener("paste", handlePaste);
        return () => window.removeEventListener("paste", handlePaste);
    }, [handleDecodeImageFile, isEdit, isOpen, mode]);

    const startCamera = async () => {
        if (!navigator.mediaDevices?.getUserMedia) {
            setLocalError(t("authenticator.errors.cameraUnsupported"));
            return;
        }
        setLocalError("");
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: "environment" } },
                audio: false,
            });
            mediaStreamRef.current = stream;
            setCameraActive(true);
            requestAnimationFrame(() => {
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    videoRef.current.play?.().catch(() => {});
                }
            });
            let busy = false;
            scanTimerRef.current = setInterval(async () => {
                if (
                    busy ||
                    !videoRef.current ||
                    videoRef.current.readyState < 2
                ) {
                    return;
                }
                busy = true;
                try {
                    const text = await decodeQrFromSource(videoRef.current);
                    if (text) {
                        stopCamera();
                        applyDecodedText(text);
                    }
                } catch {
                    // Keep scanning next frames quietly.
                } finally {
                    busy = false;
                }
            }, 350);
        } catch {
            stopCamera();
            setLocalError(t("authenticator.errors.cameraPermissionDenied"));
        }
    };

    const handleToggleIndex = (idx) => {
        setSelectedIndices((prev) => {
            const next = new Set(prev);
            if (next.has(idx)) next.delete(idx);
            else next.add(idx);
            return next;
        });
    };

    const handleClose = () => {
        if (submittingRef.current) return;
        stopCamera();
        onClose();
    };

    const handlePrimarySubmit = async (event) => {
        event?.preventDefault?.();
        if (submittingRef.current) return;
        setLocalError("");

        if (!isEdit && mode === "qr") {
            let candidateAccounts = parsedAccounts.filter((_, idx) =>
                selectedIndices.has(idx),
            );
            if (parsedAccounts.length === 0 && uriInput.trim()) {
                const parsed = parseAuthenticatorPayload(uriInput);
                if (parsed.error) {
                    setLocalError(translateParseError(parsed.error));
                    return;
                }
                if (parsed.bareSecret) {
                    setMode("manual");
                    setManualForm((prev) => ({
                        ...prev,
                        secret: parsed.bareSecret,
                    }));
                    return;
                }
                candidateAccounts = parsed.accounts || [];
            }
            if (candidateAccounts.length === 0) {
                setLocalError(t("authenticator.errors.noSelectedAccounts"));
                return;
            }
            submittingRef.current = true;
            setSubmitting(true);
            try {
                if (candidateAccounts.length === 1) {
                    await onSubmitSingle(candidateAccounts[0]);
                } else {
                    await onSubmitBatch(candidateAccounts);
                }
                stopCamera();
                onClose();
            } catch (err) {
                setLocalError(
                    err?.message || t("authenticator.errors.saveFailed"),
                );
            } finally {
                submittingRef.current = false;
                setSubmitting(false);
            }
            return;
        }

        const issuer = manualForm.issuer.trim();
        const accountName = manualForm.accountName.trim();
        if (!issuer && !accountName) {
            setLocalError(t("authenticator.errors.nameRequired"));
            return;
        }

        let normalizedSecret = "";
        if (!isEdit || manualForm.secret.trim()) {
            const cleaned = normalizeBase32Secret(manualForm.secret);
            if (!cleaned) {
                setLocalError(t("authenticator.errors.invalidSecret"));
                return;
            }
            normalizedSecret = cleaned;
        }

        const payload = {
            issuer,
            accountName: accountName || issuer,
            algorithm: manualForm.algorithm,
            digits: Number(manualForm.digits),
            period: Number(manualForm.period) || 30,
            isPinned: Boolean(manualForm.isPinned),
            ...(normalizedSecret ? { secret: normalizedSecret } : {}),
        };

        submittingRef.current = true;
        setSubmitting(true);
        try {
            await onSubmitSingle(payload, editingItem?.id);
            stopCamera();
            onClose();
        } catch (err) {
            setLocalError(err?.message || t("authenticator.errors.saveFailed"));
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    const tabItems = useMemo(
        () => [
            {
                value: "qr",
                label: t("authenticator.addModal.tabQr"),
                icon: QrCode,
            },
            {
                value: "manual",
                label: t("authenticator.addModal.tabManual"),
                icon: KeyRound,
            },
        ],
        [t],
    );

    const selectedCount = selectedIndices.size;

    const primaryButtonLabel = isEdit
        ? t("common.save")
        : mode === "qr" && parsedAccounts.length > 1
          ? t("authenticator.addModal.importCount", { count: selectedCount })
          : t("authenticator.addModal.confirmAdd");

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            closeOnOutsideClick={!submitting}
            hideCloseButton={submitting}
            title={
                isEdit
                    ? t("authenticator.addModal.editTitle")
                    : t("authenticator.addModal.title")
            }
            width="max-w-xl"
            height={620}
            footer={
                <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button
                        variant="ghost"
                        size="sm"
                        disabled={submitting}
                        onClick={handleClose}
                    >
                        {t("common.cancel")}
                    </Button>
                    <Button
                        variant="ink"
                        size="sm"
                        loading={submitting}
                        disabled={
                            decoding ||
                            (!isEdit &&
                                mode === "qr" &&
                                parsedAccounts.length > 0 &&
                                selectedCount === 0)
                        }
                        onClick={handlePrimarySubmit}
                    >
                        {primaryButtonLabel}
                    </Button>
                </div>
            }
        >
            <form onSubmit={handlePrimarySubmit} className="space-y-4">
                {!isEdit ? (
                    <SegmentedTabs
                        items={tabItems}
                        value={mode}
                        onChange={(nextMode) => {
                            stopCamera();
                            setLocalError("");
                            setMode(nextMode);
                        }}
                        ariaLabel={t("authenticator.addModal.modeLabel")}
                        layoutId="authenticator-add-mode-tabs"
                        size="sm"
                    />
                ) : null}

                {localError ? (
                    <div
                        role="alert"
                        className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-caption text-danger-fg"
                    >
                        {localError}
                    </div>
                ) : null}

                {!isEdit && mode === "qr" ? (
                    <div className="space-y-4">
                        <div className="rounded-card border border-border bg-surface p-3.5">
                            <div className="flex items-start gap-2.5">
                                <Sparkles
                                    className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary"
                                    aria-hidden="true"
                                />
                                <div className="min-w-0 space-y-1">
                                    <div className="text-caption font-semibold text-ink">
                                        {t(
                                            "authenticator.addModal.migrationBannerTitle",
                                        )}
                                    </div>
                                    <div className="text-caption text-ink-muted">
                                        {t(
                                            "authenticator.addModal.migrationBannerDesc",
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {cameraActive ? (
                            <div className="overflow-hidden rounded-card border border-border bg-surface-elevated">
                                <div className="relative aspect-video w-full bg-canvas">
                                    <video
                                        ref={videoRef}
                                        muted
                                        playsInline
                                        className="h-full w-full object-cover"
                                    />
                                </div>
                                <div className="flex items-center justify-between gap-2 border-t border-border px-3.5 py-2.5">
                                    <span className="text-caption text-ink-muted">
                                        {t("authenticator.addModal.cameraHint")}
                                    </span>
                                    <Button
                                        variant="outline"
                                        size="xs"
                                        icon={CameraOff}
                                        onClick={stopCamera}
                                    >
                                        {t("authenticator.addModal.stopCamera")}
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    const file = e.dataTransfer?.files?.[0];
                                    if (file) handleDecodeImageFile(file);
                                }}
                                className="flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-border-strong bg-surface px-4 py-6 text-center transition-colors hover:bg-surface-hover"
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        e.target.value = "";
                                        if (file) handleDecodeImageFile(file);
                                    }}
                                />
                                <div className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-surface-elevated text-ink-secondary">
                                    <ImageUp
                                        className="h-5 w-5"
                                        aria-hidden="true"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <div className="text-body font-semibold text-ink">
                                        {t("authenticator.addModal.dropTitle")}
                                    </div>
                                    <div className="text-caption text-ink-muted">
                                        {t("authenticator.addModal.dropHint")}
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        icon={ImageUp}
                                        loading={decoding}
                                        onClick={() =>
                                            fileInputRef.current?.click()
                                        }
                                    >
                                        {t(
                                            "authenticator.addModal.chooseImage",
                                        )}
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        icon={Camera}
                                        disabled={decoding}
                                        onClick={startCamera}
                                    >
                                        {t("authenticator.addModal.scanCamera")}
                                    </Button>
                                </div>
                            </div>
                        )}

                        {parsedAccounts.length > 0 ? (
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-caption font-semibold text-ink">
                                        {t(
                                            "authenticator.addModal.detectedListTitle",
                                            {
                                                selected: selectedCount,
                                                total: parsedAccounts.length,
                                            },
                                        )}
                                    </span>
                                    <Button
                                        variant="ghost"
                                        size="xs"
                                        icon={Trash2}
                                        onClick={() => {
                                            setParsedAccounts([]);
                                            setSelectedIndices(new Set());
                                            setSkippedHotpCount(0);
                                        }}
                                    >
                                        {t(
                                            "authenticator.addModal.clearDetected",
                                        )}
                                    </Button>
                                </div>

                                {skippedHotpCount > 0 ? (
                                    <div className="rounded-xl border border-warning/30 bg-warning-soft px-3 py-2 text-caption text-warning-fg">
                                        {t(
                                            "authenticator.addModal.skippedHotpNotice",
                                            {
                                                count: skippedHotpCount,
                                            },
                                        )}
                                    </div>
                                ) : null}

                                <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-card border border-border bg-surface p-2">
                                    {parsedAccounts.map((acc, idx) => {
                                        const checked =
                                            selectedIndices.has(idx);
                                        return (
                                            <button
                                                key={`${acc.issuer}-${acc.accountName}-${idx}`}
                                                type="button"
                                                onClick={() =>
                                                    handleToggleIndex(idx)
                                                }
                                                aria-pressed={checked}
                                                className={`flex w-full min-w-0 items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                                                    checked
                                                        ? "bg-surface-elevated text-ink shadow-subtle"
                                                        : "text-ink-muted hover:bg-surface-hover"
                                                }`}
                                            >
                                                <div className="flex min-w-0 items-center gap-2.5">
                                                    <span
                                                        className={`grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors ${
                                                            checked
                                                                ? "border-ink bg-ink text-canvas"
                                                                : "border-border-strong bg-surface"
                                                        }`}
                                                    >
                                                        {checked ? (
                                                            <Check className="h-3 w-3" />
                                                        ) : null}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <div className="truncate text-caption font-semibold text-ink">
                                                            {acc.issuer ||
                                                                acc.accountName}
                                                        </div>
                                                        {acc.issuer &&
                                                        acc.accountName !==
                                                            acc.issuer ? (
                                                            <div className="truncate text-micro text-ink-muted">
                                                                {
                                                                    acc.accountName
                                                                }
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </div>
                                                <span className="shrink-0 rounded-md bg-surface-muted px-2 py-0.5 text-micro text-ink-muted">
                                                    {acc.digits} ·{" "}
                                                    {acc.algorithm}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : (
                            <FormField
                                label={t("authenticator.addModal.uriLabel")}
                                htmlFor="authenticator-uri-input"
                                hint={t("authenticator.addModal.uriHint")}
                            >
                                <div className="flex gap-2">
                                    <input
                                        id="authenticator-uri-input"
                                        value={uriInput}
                                        onChange={(e) =>
                                            setUriInput(e.target.value)
                                        }
                                        placeholder="otpauth://totp/... / otpauth-migration://offline?data=..."
                                        className={formInputCls}
                                    />
                                    {uriInput.trim() ? (
                                        <Button
                                            variant="outline"
                                            size="md"
                                            onClick={() =>
                                                applyDecodedText(uriInput)
                                            }
                                        >
                                            {t(
                                                "authenticator.addModal.parseUri",
                                            )}
                                        </Button>
                                    ) : null}
                                </div>
                            </FormField>
                        )}
                    </div>
                ) : (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <FormField
                                label={t("authenticator.fields.issuer")}
                                htmlFor="authenticator-issuer"
                            >
                                <input
                                    id="authenticator-issuer"
                                    value={manualForm.issuer}
                                    maxLength={80}
                                    onChange={(e) =>
                                        setManualForm((prev) => ({
                                            ...prev,
                                            issuer: e.target.value,
                                        }))
                                    }
                                    placeholder={t(
                                        "authenticator.fields.issuerPlaceholder",
                                    )}
                                    className={formInputCls}
                                />
                            </FormField>

                            <FormField
                                label={t("authenticator.fields.accountName")}
                                htmlFor="authenticator-account-name"
                            >
                                <input
                                    id="authenticator-account-name"
                                    value={manualForm.accountName}
                                    maxLength={120}
                                    onChange={(e) =>
                                        setManualForm((prev) => ({
                                            ...prev,
                                            accountName: e.target.value,
                                        }))
                                    }
                                    placeholder={t(
                                        "authenticator.fields.accountPlaceholder",
                                    )}
                                    className={formInputCls}
                                />
                            </FormField>
                        </div>

                        <FormField
                            label={
                                isEdit
                                    ? t("authenticator.fields.replaceSecret")
                                    : t("authenticator.fields.secret")
                            }
                            htmlFor="authenticator-secret"
                            hint={
                                isEdit
                                    ? t(
                                          "authenticator.fields.replaceSecretHint",
                                      )
                                    : t("authenticator.fields.secretHint")
                            }
                        >
                            <PasswordInput
                                id="authenticator-secret"
                                value={manualForm.secret}
                                maskedHint={
                                    isEdit && !manualForm.secret
                                        ? editingItem?.secretHint
                                        : undefined
                                }
                                onChange={(e) =>
                                    setManualForm((prev) => ({
                                        ...prev,
                                        secret: e.target.value,
                                    }))
                                }
                                placeholder={
                                    isEdit
                                        ? t(
                                              "authenticator.fields.keepExistingSecret",
                                          )
                                        : "JBSW Y3DP EHPK 3PXP"
                                }
                                autoComplete="off"
                                spellCheck={false}
                            />
                        </FormField>

                        <div className="pt-1">
                            <button
                                type="button"
                                onClick={() => setShowAdvanced((open) => !open)}
                                className="inline-flex items-center gap-1.5 text-caption font-medium text-ink-secondary transition-colors hover:text-ink"
                            >
                                {showAdvanced ? (
                                    <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                    <ChevronDown className="h-3.5 w-3.5" />
                                )}
                                <span>
                                    {t("authenticator.addModal.advancedToggle")}
                                </span>
                            </button>

                            {showAdvanced ? (
                                <div className="mt-3 grid grid-cols-1 gap-3 rounded-card border border-border bg-surface p-3.5 sm:grid-cols-3">
                                    <FormField
                                        label={t(
                                            "authenticator.fields.algorithm",
                                        )}
                                    >
                                        <CustomSelect
                                            size="sm"
                                            portal
                                            options={ALGORITHM_OPTIONS}
                                            value={manualForm.algorithm}
                                            onChange={(val) =>
                                                setManualForm((prev) => ({
                                                    ...prev,
                                                    algorithm: val,
                                                }))
                                            }
                                        />
                                    </FormField>

                                    <FormField
                                        label={t("authenticator.fields.digits")}
                                    >
                                        <CustomSelect
                                            size="sm"
                                            portal
                                            options={DIGITS_OPTIONS}
                                            value={String(manualForm.digits)}
                                            onChange={(val) =>
                                                setManualForm((prev) => ({
                                                    ...prev,
                                                    digits: Number(val),
                                                }))
                                            }
                                        />
                                    </FormField>

                                    <FormField
                                        label={t("authenticator.fields.period")}
                                        htmlFor="authenticator-period"
                                    >
                                        <input
                                            id="authenticator-period"
                                            type="number"
                                            min={10}
                                            max={120}
                                            value={manualForm.period}
                                            onChange={(e) =>
                                                setManualForm((prev) => ({
                                                    ...prev,
                                                    period: Number(
                                                        e.target.value,
                                                    ),
                                                }))
                                            }
                                            className={formInputCls}
                                        />
                                    </FormField>
                                </div>
                            ) : null}
                        </div>
                    </div>
                )}
            </form>
        </Modal>
    );
};

AuthenticatorAddModal.propTypes = {
    isOpen: PropTypes.bool.isRequired,
    onClose: PropTypes.func.isRequired,
    editingItem: PropTypes.shape({
        id: PropTypes.string,
        issuer: PropTypes.string,
        accountName: PropTypes.string,
        secretHint: PropTypes.string,
        algorithm: PropTypes.string,
        digits: PropTypes.number,
        period: PropTypes.number,
        isPinned: PropTypes.bool,
    }),
    onSubmitSingle: PropTypes.func.isRequired,
    onSubmitBatch: PropTypes.func.isRequired,
};

export default AuthenticatorAddModal;
