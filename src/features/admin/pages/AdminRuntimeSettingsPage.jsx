import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import { formInputCls } from "@shared/ui/forms/formStyles";
import { useAdminResource } from "../hooks/useAdminResource";
import { adminService } from "../services/adminService";
import { OperationsHeader, LoadError } from "../components/OperationsUI";

const owners = [
    "shared",
    "gateway",
    "core",
    "agent",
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
    const params = useMemo(() => ({ owner }), [owner]);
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
                owner,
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
        return <LoadingSpinner fullScreen />;
    if (!resource.data) return <LoadError onRetry={resource.reload} />;
    const data = resource.data;
    return (
        <form onSubmit={save} className="space-y-5">
            <div className="rounded-card border border-border bg-surface p-4 text-caption text-ink-muted">
                {t("admin.runtime.explanation")}
                <div className="mt-2">{t("admin.runtime.specialized")}</div>
                <div className="mt-2">{t("admin.runtime.units")}</div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>
                        {t("admin.runtime.revision", { revision: data.revision })}
                    </span>
                    {data.sharedRevision > 0 && owner !== "shared" && owner !== "gateway" && (
                        <span>
                            {t("admin.runtime.sharedRevision", {
                                revision: data.sharedRevision,
                            })}
                        </span>
                    )}
                </div>
                {owner === "shared" && (
                    <div className="mt-2 text-ink-secondary">
                        {t("admin.runtime.sharedHint")}
                    </div>
                )}
                {syncSummary && (
                    <div className="mt-3 flex flex-wrap gap-2">
                        {Object.entries(syncSummary).map(([svc, state]) => (
                            <span
                                key={svc}
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-micro ${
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
                    <div role="alert" className="mt-2 text-error">
                        {t("admin.runtime.unavailable")}
                    </div>
                )}
            </div>
            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
                {data.fields.map((field) => {
                    const value = Object.hasOwn(values, field.key)
                        ? values[field.key]
                        : field.value;
                    const isReset = reset.includes(field.key);
                    const label = t(`admin.runtimeFields.${field.key}`);
                    return (
                        <div
                            key={field.key}
                            className="min-w-0 rounded-card border border-border p-4"
                        >
                            <FormField
                                label={label}
                                htmlFor={field.key}
                                hint={t(
                                    `admin.runtime.source.${isReset ? "reset" : Object.hasOwn(values, field.key) ? "draft" : field.source}`,
                                )}
                            >
                                <div className="mb-2 break-all text-micro text-ink-faint">
                                    {field.key}
                                </div>
                                {field.type === "boolean" ? (
                                    <CustomSelect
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
                                                label: t("admin.runtime.on"),
                                            },
                                            {
                                                value: "false",
                                                label: t("admin.runtime.off"),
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
                                        className={`${formInputCls} min-h-32 resize-y`}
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
                                            !isReset &&
                                            !Object.hasOwn(values, field.key)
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
                            <div className="mt-3 flex flex-wrap gap-2">
                                {field.type === "secret" && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        disabled={pending}
                                        onClick={() => change(field.key, "")}
                                    >
                                        {t("admin.runtime.clearSecret")}
                                    </Button>
                                )}
                                {(field.source === "admin" ||
                                    Object.hasOwn(values, field.key) ||
                                    isReset) && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        disabled={pending || isReset}
                                        onClick={() => restore(field.key)}
                                    >
                                        {t("admin.runtime.restore")}
                                    </Button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-border bg-canvas py-4">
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
                    variant="secondary"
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
                    <span role="status" className="text-caption text-ink-muted">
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
                <CustomSelect
                    value={owner}
                    disabled={dirty}
                    onChange={setOwner}
                    options={owners.map((value) => ({
                        value,
                        label: t(`admin.runtime.owners.${value}`),
                    }))}
                    aria-label={t("admin.runtime.owner")}
                />
            </OperationsHeader>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
                <SettingsForm key={owner} owner={owner} onDirty={setDirty} />
            </div>
        </div>
    );
}
