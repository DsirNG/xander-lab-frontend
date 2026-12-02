import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import { formInputCls } from "@shared/ui/forms/formStyles";
import { useAdminResource } from "../hooks/useAdminResource";
import { adminService } from "../services/adminService";
import { OperationsHeader, LoadError } from "../components/OperationsUI";
import DocumentServiceTests from "../components/DocumentServiceTests";

const owners = [
    "shared",
    "gateway",
    "core",
    "agent",
    "document-service",
    "payment",
    "content-automation",
    "platform-integration",
    "bloghtml-preview",
];

function readInitialOwner() {
    if (typeof window === "undefined") return "core";
    const candidate = new URLSearchParams(window.location.search).get("owner");
    return candidate && owners.includes(candidate) ? candidate : "core";
}

function SettingsForm({ owner, onDirty }) {
    const { t } = useTranslation();
    const settingsOwner = owner === "document-service" ? "agent" : owner;
    const params = useMemo(() => ({ owner: settingsOwner }), [settingsOwner]);
    const resource = useAdminResource(adminService.getRuntimeSettings, params);
    const [values, setValues] = useState({});
    const [reset, setReset] = useState([]);
    const [pending, setPending] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [notice, setNotice] = useState("");
    const [syncSummary, setSyncSummary] = useState(null);
    const lock = useRef(false),
        lifetime = useRef(null);
    const dirty = Object.keys(values).length > 0 || reset.length > 0;
    useEffect(() => onDirty(dirty), [dirty, onDirty]);
    useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        return () => controller.abort();
    }, []);
    const change = (key, value) => {
        setValues((previous) => ({ ...previous, [key]: value }));
        setReset((previous) => previous.filter((item) => item !== key));
        setNotice("");
    };
    const restore = (key) => {
        setValues((previous) => {
            const next = { ...previous };
            delete next[key];
            return next;
        });
        setReset((previous) => [
            ...previous.filter((item) => item !== key),
            key,
        ]);
        setNotice("");
    };
    const discard = () => {
        setValues({});
        setReset([]);
        setNotice("");
        resource.reload();
    };
    const save = async (event) => {
        event.preventDefault();
        if (lock.current || !dirty || !resource.data) return;
        lock.current = true;
        setPending(true);
        setNotice("");
        setSyncSummary(null);
        const signal = lifetime.current.signal;
        try {
            const response = await adminService.saveRuntimeSettings(
                settingsOwner,
                { revision: resource.data.revision, values, reset },
                { signal, _silent: true },
            );
            if (signal.aborted) return;
            setValues({});
            setReset([]);
            setNotice("saved");
            if (response?.syncResults) {
                setSyncSummary(response.syncResults);
            }
            resource.reload();
        } catch (error) {
            if (!signal.aborted)
                setNotice(
                    error?.response?.status === 409 ? "conflict" : "saveFailed",
                );
        } finally {
            lock.current = false;
            if (!signal.aborted) setPending(false);
        }
    };
    const manualSync = async () => {
        if (lock.current || syncing) return;
        lock.current = true;
        setSyncing(true);
        setNotice("");
        const signal = lifetime.current.signal;
        try {
            const result = await adminService.syncSharedRuntimeSettings({
                signal,
                _silent: true,
            });
            if (signal.aborted) return;
            if (result?.syncResults) setSyncSummary(result.syncResults);
            setNotice("synced");
        } catch {
            if (!signal.aborted) setNotice("syncFailed");
        } finally {
            lock.current = false;
            if (!signal.aborted) setSyncing(false);
        }
    };
    if (!resource.data && resource.loading)
        return <PageSkeleton variant="form" />;
    if (!resource.data) return <LoadError reload={resource.reload} />;
    const data = resource.data;
    return (
        <form onSubmit={save} className="space-y-5">
            {/* Compact metadata banner */}
            <div className="rounded-card border border-border-subtle bg-surface px-4 py-3.5 text-caption text-ink-muted">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-ink-secondary">
                        {t("admin.runtime.explanation")}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-micro">
                        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-medium tabular-nums text-ink-secondary">
                            {t("admin.runtime.revision", {
                                revision: data.revision,
                            })}
                        </span>
                        {data.sharedRevision > 0 &&
                            owner !== "shared" &&
                            owner !== "gateway" && (
                                <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-medium tabular-nums text-ink-muted">
                                    {t("admin.runtime.sharedRevision", {
                                        revision: data.sharedRevision,
                                    })}
                                </span>
                            )}
                    </div>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-micro text-ink-faint">
                    <span>{t("admin.runtime.specialized")}</span>
                    <span>{t("admin.runtime.units")}</span>
                </div>
                {owner === "shared" && (
                    <div className="mt-1.5 text-micro font-medium text-ink-secondary">
                        {t("admin.runtime.sharedHint")}
                    </div>
                )}
                {syncSummary && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                        {Object.entries(syncSummary).map(([svc, state]) => (
                            <span
                                key={svc}
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-micro font-medium ${
                                    state === "ok"
                                        ? "bg-success-soft text-success-fg"
                                        : "bg-warning-soft text-warning-fg"
                                }`}
                            >
                                {t(`admin.runtime.owners.${svc}`)}:{" "}
                                {t(`admin.runtime.syncState.${state}`)}
                            </span>
                        ))}
                    </div>
                )}
                {(!data.enabled || !data.encryptionReady) && (
                    <div role="alert" className="mt-2 font-medium text-danger-fg">
                        {t("admin.runtime.unavailable")}
                    </div>
                )}
            </div>

            {owner === "document-service" && <DocumentServiceTests disabled={dirty || pending || resource.loading} />}
            {/* Grouped horizontal settings rows (replaces individual stacked cards) */}
            <div className="divide-y divide-border-subtle overflow-hidden rounded-card border border-border bg-surface-elevated shadow-subtle">
                {data.fields.filter(field => owner === "document-service" ? field.key.startsWith("DOCUMENT_CONVERTER_") : !field.key.startsWith("DOCUMENT_CONVERTER_")).map((field) => {
                    const value = Object.hasOwn(values, field.key)
                        ? values[field.key]
                        : field.value;
                    const isReset = reset.includes(field.key);
                    const isDraft = Object.hasOwn(values, field.key);
                    const sourceKey = isReset
                        ? "reset"
                        : isDraft
                          ? "draft"
                          : field.source;
                    const label = t(`admin.runtimeFields.${field.key}`);
                    return (
                        <div
                            key={field.key}
                            className={`grid min-w-0 gap-4 px-5 py-4 transition-colors duration-150 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-start ${
                                isDraft || isReset
                                    ? "bg-brand-soft/30"
                                    : "hover:bg-surface-hover/50"
                            }`}
                        >
                            {/* Left: Label, env key, source pill, quick reset/clear actions */}
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <label
                                        htmlFor={field.key}
                                        className="text-body font-medium text-ink"
                                    >
                                        {label}
                                    </label>
                                    <span
                                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                            isDraft
                                                ? "bg-brand-soft text-brand-fg"
                                                : isReset
                                                  ? "bg-warning-soft text-warning-fg"
                                                  : "bg-surface-muted text-ink-muted"
                                        }`}
                                    >
                                        {t(`admin.runtime.source.${sourceKey}`)}
                                    </span>
                                </div>
                                <div className="mt-1 break-all font-mono text-micro text-ink-faint">
                                    {field.key}
                                </div>
                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                    {field.type === "secret" && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="xs"
                                            disabled={pending}
                                            onClick={() =>
                                                change(field.key, "")
                                            }
                                        >
                                            {t("admin.runtime.clearSecret")}
                                        </Button>
                                    )}
                                    {(field.source === "admin" ||
                                        isDraft ||
                                        isReset) && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="xs"
                                            disabled={pending || isReset}
                                            onClick={() => restore(field.key)}
                                        >
                                            {t("admin.runtime.restore")}
                                        </Button>
                                    )}
                                </div>
                            </div>

                            {/* Right: Control */}
                            <div className="min-w-0">
                                <FormField htmlFor={field.key}>
                                    {field.type === "boolean" ? (
                                        <CustomSelect
                                            id={field.key}
                                            value={value}
                                            disabled={pending || isReset}
                                            options={[
                                                {
                                                    value: "",
                                                    label: t(
                                                        "admin.runtime.default",
                                                    ),
                                                },
                                                {
                                                    value: "true",
                                                    label: t(
                                                        "admin.runtime.on",
                                                    ),
                                                },
                                                {
                                                    value: "false",
                                                    label: t(
                                                        "admin.runtime.off",
                                                    ),
                                                },
                                            ]}
                                            onChange={(next) =>
                                                change(field.key, next)
                                            }
                                            aria-label={label}
                                        />
                                    ) : field.type === "json" ? (
                                        <textarea
                                            id={field.key}
                                            aria-label={label}
                                            className={`${formInputCls} min-h-28 resize-y font-mono text-caption`}
                                            value={value}
                                            disabled={pending || isReset}
                                            maxLength={16000}
                                            onChange={(event) =>
                                                change(
                                                    field.key,
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    ) : field.type === "secret" ? (
                                        <PasswordInput
                                            id={field.key}
                                            aria-label={label}
                                            autoComplete="new-password"
                                            spellCheck={false}
                                            maxLength={8000}
                                            value={value}
                                            disabled={pending || isReset}
                                            maskedHint={
                                                !isReset && !isDraft
                                                    ? field.maskedValue
                                                    : null
                                            }
                                            placeholder={t(
                                                field.configured
                                                    ? "admin.runtime.keepSecret"
                                                    : "admin.runtime.noSecret",
                                            )}
                                            onChange={(event) =>
                                                change(
                                                    field.key,
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    ) : (
                                        <input
                                            id={field.key}
                                            aria-label={label}
                                            className={formInputCls}
                                            type={
                                                field.type === "integer"
                                                    ? "number"
                                                    : "text"
                                            }
                                            autoComplete="off"
                                            min={field.min}
                                            max={field.max}
                                            maxLength={8000}
                                            value={value}
                                            disabled={pending || isReset}
                                            onChange={(event) =>
                                                change(
                                                    field.key,
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    )}
                                </FormField>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Sticky action footer bar */}
            <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t border-border-subtle bg-canvas/95 py-3.5 backdrop-blur-sm">
                <Button
                    type="submit"
                    loading={pending}
                    disabled={
                        !dirty ||
                        resource.loading ||
                        !data.encryptionReady ||
                        !data.enabled
                    }
                >
                    {t("admin.runtime.save")}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    disabled={pending || syncing}
                    onClick={discard}
                >
                    {t("admin.runtime.discard")}
                </Button>
                {owner === "shared" && (
                    <Button
                        type="button"
                        variant="outline"
                        loading={syncing}
                        disabled={
                            pending ||
                            dirty ||
                            !data.encryptionReady ||
                            !data.enabled
                        }
                        onClick={manualSync}
                    >
                        {t("admin.runtime.syncAll")}
                    </Button>
                )}
                {notice && (
                    <span
                        role="status"
                        className={`text-caption font-medium ${
                            notice === "conflict" ||
                            notice === "saveFailed" ||
                            notice === "syncFailed"
                                ? "text-danger-fg"
                                : "text-success-fg"
                        }`}
                    >
                        {t(`admin.runtime.${notice}`)}
                    </span>
                )}
            </div>
        </form>
    );
}

export default function AdminRuntimeSettingsPage() {
    const { t } = useTranslation();
    const [owner, setOwner] = useState(readInitialOwner),
        [dirty, setDirty] = useState(false);

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
            <OperationsHeader
                title={t("admin.runtime.title")}
                description={t("admin.runtime.description")}
            >
                <div className="w-44 lg:hidden">
                    <CustomSelect
                        size="sm"
                        value={owner}
                        disabled={dirty}
                        onChange={setOwner}
                        options={owners.map((value) => ({
                            value,
                            label: t(`admin.runtime.owners.${value}`),
                        }))}
                        aria-label={t("admin.runtime.owner")}
                    />
                </div>
            </OperationsHeader>

            {/* Horizontal owner pill bar on desktop */}
            <div className="hidden shrink-0 items-center gap-1 overflow-x-auto border-b border-border-subtle bg-canvas px-6 py-2.5 lg:flex">
                {owners.map((value) => {
                    const active = owner === value;
                    return (
                        <button
                            key={value}
                            type="button"
                            disabled={dirty && !active}
                            onClick={() => setOwner(value)}
                            className={`h-8 shrink-0 rounded-full px-3 text-caption transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-45 ${
                                active
                                    ? "sidebar-pill-active bg-surface-muted font-semibold text-ink"
                                    : "font-medium text-ink-muted hover:bg-surface-hover hover:text-ink"
                            }`}
                        >
                            {t(`admin.runtime.owners.${value}`)}
                        </button>
                    );
                })}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                <SettingsForm key={owner} owner={owner} onDirty={setDirty} />
            </div>
        </div>
    );
}
