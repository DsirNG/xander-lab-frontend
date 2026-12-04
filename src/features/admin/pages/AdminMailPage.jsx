import { Link } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { SlidersHorizontal } from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import DataTable from "@shared/ui/data-display/DataTable";
import Drawer from "@shared/ui/overlays/Drawer";
import { formInputCls } from "@shared/ui/forms/formStyles";
import { useAdminResource } from "../hooks/useAdminResource";
import { adminService } from "../services/adminService";
import {
    OperationsHeader,
    PeriodSelect,
    LoadError,
    StatusLabel,
} from "../components/OperationsUI";

const emptyParams = {};

export default function AdminMailPage() {
    const { t, i18n } = useTranslation();
    const settings = useAdminResource(adminService.getMail, emptyParams);
    const [days, setDays] = useState(30),
        [page, setPage] = useState(1),
        [size, setSize] = useState(20);
    const params = useMemo(() => ({ days, page, size }), [days, page, size]);
    const logs = useAdminResource(adminService.getMailLogs, params);
    const [configOpen, setConfigOpen] = useState(false);
    const [draft, setDraft] = useState(null),
        [apiKey, setApiKey] = useState(""),
        [clearKey, setClearKey] = useState(false);
    const [pending, setPending] = useState(false),
        [notice, setNotice] = useState("");
    const lock = useRef(false),
        lifetime = useRef(null);

    useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        return () => controller.abort();
    }, []);

    const value = draft || settings.data;
    const dirty = draft || apiKey || clearKey;

    const save = async (event) => {
        event.preventDefault();
        if (lock.current || !value || !dirty) return;
        lock.current = true;
        setPending(true);
        setNotice("");
        const signal = lifetime.current.signal;
        try {
            await adminService.saveMail(
                {
                    enabled: value.enabled,
                    sender: value.sender,
                    ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
                    clearApiKey: clearKey,
                },
                { _silent: true, signal },
            );
            if (signal.aborted) return;
            setDraft(null);
            setApiKey("");
            setClearKey(false);
            setNotice("saved");
            settings.reload();
        } catch {
            if (!signal.aborted) setNotice("saveFailed");
        } finally {
            lock.current = false;
            if (!signal.aborted) setPending(false);
        }
    };

    if (!settings.data && settings.loading)
        return <PageSkeleton variant="form" />;

    const columns = [
        {
            key: "kind",
            title: t("admin.ops.kind"),
            render: (row) => t(`admin.ops.mailKind.${row.kind}`),
        },
        { key: "recipientHint", title: t("admin.ops.recipient") },
        {
            key: "status",
            title: t("admin.ops.state"),
            render: (row) => <StatusLabel value={row.status} />,
        },
        {
            key: "httpStatus",
            title: t("admin.ops.httpStatus"),
            render: (row) => (
                <span className="font-mono tabular-nums text-ink-secondary">
                    {row.httpStatus || "—"}
                </span>
            ),
        },
        {
            key: "createdAt",
            title: t("admin.ops.createdAt"),
            render: (row) => (
                <span className="tabular-nums text-ink-muted">
                    {new Date(row.createdAt).toLocaleString(i18n.language)}
                </span>
            ),
        },
    ];

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col">
            <OperationsHeader
                title={t("admin.ops.mail")}
                description={t("admin.ops.mailHint")}
                reload={() => {
                    settings.reload();
                    logs.reload();
                }}
                loading={settings.loading || logs.loading}
            >
                <PeriodSelect
                    days={days}
                    onChange={(nextDays) => {
                        setDays(nextDays);
                        setPage(1);
                    }}
                />
                {value && (
                    <Button
                        variant="ink"
                        size="sm"
                        icon={SlidersHorizontal}
                        onClick={() => setConfigOpen(true)}
                    >
                        {t("admin.ops.mailConfig")}
                    </Button>
                )}
            <Link to="/admin/mail-settings" className="text-caption font-medium text-ink-secondary underline underline-offset-4">{t("admin.settings.titles.mail")}</Link>
            </OperationsHeader>

            {/* Compact channel status ribbon — replaces giant stacked form card */}
            {value && (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-surface/50 px-4 py-2.5 text-caption sm:px-6">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-micro font-medium ${
                                value.enabled
                                    ? "bg-success-soft text-success-fg"
                                    : "bg-surface-muted text-ink-muted"
                            }`}
                        >
                            <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                    value.enabled
                                        ? "bg-success"
                                        : "bg-ink-faint"
                                }`}
                            />
                            {t("admin.ops.providerValue", {
                                provider: "Resend",
                            })}
                        </span>
                        <span className="text-ink-muted">
                            {t("admin.ops.sender")}:{" "}
                            <span className="font-mono text-ink">
                                {value.sender || "—"}
                            </span>
                        </span>
                        <span className="text-micro text-ink-faint">
                            {t(
                                value.source === "admin"
                                    ? "admin.ops.sourceAdmin"
                                    : "admin.ops.sourceEnvironment",
                            )}
                            {" · "}
                            {t(
                                value.apiKeyConfigured
                                    ? "admin.ops.keySaved"
                                    : "admin.ops.keyMissing",
                            )}
                        </span>
                    </div>
                    {!value.encryptionReady && (
                        <span className="text-micro font-medium text-warning-fg">
                            {t("admin.ops.encryptionMissing")}
                        </span>
                    )}
                </div>
            )}

            {/* Full-viewport Delivery Logs Table */}
            <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 sm:p-6">
                {settings.error && <LoadError reload={settings.reload} />}
                {logs.error && <LoadError reload={logs.reload} />}
                <div className="min-h-0 flex-1">
                    <DataTable
                        columns={columns}
                        rows={logs.data?.records || []}
                        loading={logs.loading}
                        emptyTitle={t("admin.ops.empty")}
                        emptyHint={t("admin.ops.mailHistoryHint")}
                        minWidth="700px"
                        page={page}
                        pageSize={size}
                        total={logs.data?.total || 0}
                        onPageChange={setPage}
                        onPageSizeChange={(nextSize) => {
                            setSize(nextSize);
                            setPage(1);
                        }}
                        paginationDisabled={logs.loading}
                    />
                </div>
            </div>

            {/* Channel Configuration Drawer */}
            <Drawer
                isOpen={configOpen && Boolean(value)}
                onClose={() => {
                    if (!pending) setConfigOpen(false);
                }}
                title={t("admin.ops.mailConfig")}
                subtitle={t("admin.ops.providerValue", { provider: "Resend" })}
                width="max-w-lg"
                footer={
                    <>
                        <Button
                            variant="ghost"
                            disabled={pending}
                            onClick={() => setConfigOpen(false)}
                        >
                            {t("common.cancel")}
                        </Button>
                        <Button
                            type="submit"
                            form="admin-mail-config-form"
                            variant="ink"
                            loading={pending}
                            disabled={
                                !dirty ||
                                settings.loading ||
                                (!!apiKey.trim() && !value?.encryptionReady)
                            }
                        >
                            {t("common.save")}
                        </Button>
                    </>
                }
            >
                {value && (
                    <form
                        id="admin-mail-config-form"
                        onSubmit={save}
                        className="space-y-5"
                    >
                        <label className="flex cursor-pointer items-center gap-3 rounded-control border border-border-subtle bg-surface px-3.5 py-2.5 text-body font-medium text-ink">
                            <input
                                type="checkbox"
                                className="h-4 w-4 rounded border-border accent-ink"
                                checked={!!value.enabled}
                                disabled={pending || settings.loading}
                                onChange={(event) =>
                                    setDraft({
                                        ...value,
                                        enabled: event.target.checked,
                                    })
                                }
                            />
                            {t("admin.ops.mailEnabled")}
                        </label>

                        <FormField
                            htmlFor="mail-sender"
                            label={t("admin.ops.sender")}
                        >
                            <input
                                id="mail-sender"
                                className={formInputCls}
                                required
                                maxLength={254}
                                value={value.sender}
                                disabled={pending || settings.loading}
                                onChange={(event) =>
                                    setDraft({
                                        ...value,
                                        sender: event.target.value,
                                    })
                                }
                            />
                        </FormField>

                        <FormField
                            htmlFor="mail-key"
                            label={t("admin.ops.apiKey")}
                            hint={t("admin.ops.keyHint")}
                        >
                            <PasswordInput
                                id="mail-key"
                                autoComplete="new-password"
                                spellCheck={false}
                                maxLength={1000}
                                value={apiKey}
                                disabled={
                                    pending || clearKey || settings.loading
                                }
                                maskedHint={
                                    !clearKey ? value.apiKeyHint : null
                                }
                                placeholder={t(
                                    value.apiKeyConfigured
                                        ? "admin.ops.keySaved"
                                        : "admin.ops.keyMissing",
                                )}
                                onChange={(event) =>
                                    setApiKey(event.target.value)
                                }
                            />
                        </FormField>

                        <label className="flex cursor-pointer items-center gap-2.5 text-caption text-ink-muted">
                            <input
                                type="checkbox"
                                className="h-4 w-4 rounded border-border accent-ink"
                                checked={clearKey}
                                disabled={pending || settings.loading}
                                onChange={(event) => {
                                    setClearKey(event.target.checked);
                                    if (event.target.checked) {
                                        setDraft({
                                            ...value,
                                            enabled: false,
                                        });
                                        setApiKey("");
                                    }
                                }}
                            />
                            {t("admin.ops.clearKey")}
                        </label>

                        {notice && (
                            <div
                                role="status"
                                className={`text-caption font-medium ${
                                    notice === "saved"
                                        ? "text-success-fg"
                                        : "text-danger-fg"
                                }`}
                            >
                                {t(`admin.ops.${notice}`)}
                            </div>
                        )}

                        <div className="space-y-2 border-t border-border-subtle pt-4 text-micro leading-relaxed text-ink-muted">
                            <div className="text-caption font-semibold text-ink">
                                {t("admin.ops.mailDelivery")}
                            </div>
                            <p>{t("admin.ops.mailDeliveryHint")}</p>
                            <p>{t("admin.ops.mailTestHint")}</p>
                            <p>{t("admin.ops.supplierUnavailable")}</p>
                            {!value.encryptionReady && (
                                <p className="rounded-control bg-warning-soft px-3 py-2 text-warning-fg">
                                    {t("admin.ops.encryptionMissing")}
                                </p>
                            )}
                            <p>{t("admin.ops.mailHistoryHint")}</p>
                        </div>
                    </form>
                )}
            </Drawer>
        </div>
    );
}
