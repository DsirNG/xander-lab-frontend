import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import DataTable from "@shared/ui/data-display/DataTable";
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
        return <LoadingSpinner fullScreen />;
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
            render: (row) => row.httpStatus || "—",
        },
        {
            key: "createdAt",
            title: t("admin.ops.createdAt"),
            render: (row) =>
                new Date(row.createdAt).toLocaleString(i18n.language),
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
            />
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
                {settings.error && <LoadError reload={settings.reload} />}
                {value && (
                    <form
                        onSubmit={save}
                        className="grid gap-5 rounded-card border border-border p-5 xl:grid-cols-2"
                    >
                        <div className="space-y-4">
                            <div className="text-title text-ink">
                                {t("admin.ops.mailConfig")}
                            </div>
                            <div className="text-caption text-ink-muted">
                                {t("admin.ops.providerValue", {
                                    provider: "Resend",
                                })}{" "}
                                ·{" "}
                                {t(
                                    value.source === "admin"
                                        ? "admin.ops.sourceAdmin"
                                        : "admin.ops.sourceEnvironment",
                                )}
                            </div>
                            <label className="flex items-center gap-3 text-body text-ink">
                                <input
                                    type="checkbox"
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
                            <label className="flex items-center gap-3 text-caption text-ink-muted">
                                <input
                                    type="checkbox"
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
                        </div>
                        <div className="space-y-4 text-caption text-ink-muted">
                            <div className="text-title text-ink">
                                {t("admin.ops.mailDelivery")}
                            </div>
                            <div>{t("admin.ops.mailDeliveryHint")}</div>
                            <div>{t("admin.ops.mailTestHint")}</div>
                            <div>{t("admin.ops.supplierUnavailable")}</div>
                            {!value.encryptionReady && (
                                <div className="text-warning-fg">
                                    {t("admin.ops.encryptionMissing")}
                                </div>
                            )}
                            <div>{t("admin.ops.mailHistoryHint")}</div>
                            <Button
                                type="submit"
                                loading={pending}
                                disabled={
                                    !dirty ||
                                    settings.loading ||
                                    (!!apiKey.trim() && !value.encryptionReady)
                                }
                            >
                                {t("common.save")}
                            </Button>
                            {notice && (
                                <div
                                    role="status"
                                    className={
                                        notice === "saved"
                                            ? "text-success-fg"
                                            : "text-danger-fg"
                                    }
                                >
                                    {t(`admin.ops.${notice}`)}
                                </div>
                            )}
                        </div>
                    </form>
                )}
                <section className="flex h-[480px] min-h-0 flex-col gap-4">
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
                        <div className="text-title text-ink">
                            {t("admin.ops.mailLogs")}
                        </div>
                        <PeriodSelect
                            days={days}
                            onChange={(value) => {
                                setDays(value);
                                setPage(1);
                            }}
                        />
                    </div>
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
                            onPageSizeChange={(value) => {
                                setSize(value);
                                setPage(1);
                            }}
                            paginationDisabled={logs.loading}
                        />
                    </div>
                </section>
            </div>
        </div>
    );
}
