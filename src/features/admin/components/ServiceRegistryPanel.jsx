import { Link } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import FormField from "@shared/ui/forms/FormField";
import { formInputCls, formInputSmCls } from "@shared/ui/forms/formStyles";
import DataTable from "@shared/ui/data-display/DataTable";
import Drawer from "@shared/ui/overlays/Drawer";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import { useAdminResource } from "../hooks/useAdminResource";
import { adminService } from "../services/adminService";

const PARAMS = {};
const EMPTY = {
    name: "",
    environment: "",
    owner: "",
    description: "",
    healthUrl: "",
    intervalSeconds: 60,
    failureThreshold: 3,
    lifecycle: "active",
};
const loadRegistry = (_params, config) =>
    adminService.getServiceRegistry(config);
const loadHistory = ({ id }, config) =>
    adminService.getServiceProbeHistory(id, config);

function ProbeHistory({ service }) {
    const { t, i18n } = useTranslation();
    const params = useMemo(() => ({ id: service.id }), [service.id]);
    const { data, loading, error, reload } = useAdminResource(
        loadHistory,
        params,
    );
    return (
        <div className="space-y-4">
            <div className="break-all text-caption text-ink-muted">
                {service.healthUrl}
            </div>
            <DataTable
                rows={data?.records || []}
                rowKey={(row) => row.checkedAt}
                loading={loading}
                error={error ? t("admin.serviceRegistry.loadFailed") : ""}
                onRetry={reload}
                onRetryLabel={t("admin.serviceRegistry.refresh")}
                emptyTitle={t("admin.serviceRegistry.noHistory")}
                minWidth="520px"
                columns={[
                    {
                        key: "time",
                        title: t("admin.serviceRegistry.lastChecked"),
                        render: (row) =>
                            new Date(row.checkedAt).toLocaleString(
                                i18n.language,
                            ),
                    },
                    {
                        key: "reason",
                        title: t("admin.serviceRegistry.result"),
                        render: (row) =>
                            t(`admin.serviceRegistry.reasons.${row.reason}`),
                    },
                    {
                        key: "http",
                        title: t("admin.serviceRegistry.http"),
                        render: (row) => row.httpStatus ?? "—",
                    },
                    {
                        key: "latency",
                        title: t("admin.serviceRegistry.latency"),
                        render: (row) => `${row.latencyMs} ms`,
                    },
                ]}
            />
        </div>
    );
}

export default function ServiceRegistryPanel({ initialQuery = "", onChanged }) {
    const { t, i18n } = useTranslation();
    const { data, loading, error, reload } = useAdminResource(
        loadRegistry,
        PARAMS,
    );
    const [query, setQuery] = useState(initialQuery);
    const [environment, setEnvironment] = useState("all");
    const [status, setStatus] = useState("all");
    const [draft, setDraft] = useState(null);
    const [history, setHistory] = useState(null);
    const [removeTarget, setRemoveTarget] = useState(null);
    const [pending, setPending] = useState(false);
    const [actionError, setActionError] = useState("");
    const lock = useRef(false);
    const lifetime = useRef(null);
    useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        return () => controller.abort();
    }, []);

    const services = data?.services || [];
    const time = (value) =>
        value ? new Date(value).toLocaleString(i18n.language) : "—";
    const rows = services.filter(
        (row) =>
            [row.name, row.environment, row.owner].some((value) =>
                value.toLowerCase().includes(query.trim().toLowerCase()),
            ) &&
            (environment === "all" || environment === row.environment) &&
            (status === "all" || status === row.status),
    );
    const run = async (operation, close) => {
        if (lock.current) return;
        lock.current = true;
        const controller = lifetime.current;
        setPending(true);
        setActionError("");
        try {
            await operation({
                signal: controller.signal,
                _silent: true,
                _retry: 0,
            });
            if (!controller.signal.aborted) {
                close();
                reload();
                onChanged?.();
            }
        } catch (err) {
            if (!controller.signal.aborted)
                setActionError(
                    err?.response?.data?.message || err?.message ||
                        t("admin.serviceRegistry.saveFailed"),
                );
        } finally {
            lock.current = false;
            if (!controller.signal.aborted) setPending(false);
        }
    };
    const edit = (row) => {
        setDraft(row ? { ...row } : { ...EMPTY });
        setActionError("");
    };
    const update = (field, value) =>
        setDraft((previous) => ({ ...previous, [field]: value }));
    if (!data && loading) return <LoadingSpinner fullScreen />;
    return (
        <section className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="text-title text-ink">
                        {t("admin.serviceRegistry.title")}
                    </div>
                    <div className="mt-1 text-caption text-ink-muted">
                        {t("admin.serviceRegistry.hint")}
                    </div>
                </div>
                <div className="flex gap-2">
                    <Button
                        size="sm"
                        variant="outline"
                        loading={loading}
                        onClick={reload}
                    >
                        {t("admin.serviceRegistry.refresh")}
                    </Button>
                    <Button
                        size="sm"
                        disabled={!data?.allowedHosts?.length || pending}
                        onClick={() => edit(null)}
                    >
                        {t("admin.serviceRegistry.register")}
                    </Button>
                </div>
            </div>
            <div className="break-words rounded-control bg-surface-muted p-3 text-caption text-ink-muted">
                {data?.allowedHosts?.length
                    ? t("admin.serviceRegistry.allowedHosts", {
                          hosts: data.allowedHosts.join(", "),
                      })
                    : t("admin.serviceRegistry.notConfigured")}
                <Link to="/admin/services?view=config&owner=core" className="ml-3 underline underline-offset-4">{t("admin.serviceRegistry.configureHosts")}</Link>
            </div>
            <div className="flex flex-wrap gap-3">
                <input
                    className={`${formInputSmCls} sm:max-w-xs`}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    aria-label={t("admin.serviceRegistry.search")}
                    placeholder={t("admin.serviceRegistry.search")}
                />
                <div className="w-40">
                    <CustomSelect
                        size="sm"
                        placeholder={t("admin.serviceRegistry.environment")}
                        value={environment}
                        onChange={setEnvironment}
                        options={[
                            {
                                value: "all",
                                label: t(
                                    "admin.serviceRegistry.allEnvironments",
                                ),
                            },
                            ...[
                                ...new Set(
                                    services.map((row) => row.environment),
                                ),
                            ].map((value) => ({ value, label: value })),
                        ]}
                    />
                </div>
                <div className="w-40">
                    <CustomSelect
                        size="sm"
                        placeholder={t("admin.serviceRegistry.status")}
                        value={status}
                        onChange={setStatus}
                        options={[
                            "all",
                            "unknown",
                            "ready",
                            "degraded",
                            "unavailable",
                            "offline",
                            "paused",
                            "disabled",
                        ].map((value) => ({
                            value,
                            label: t(`admin.serviceRegistry.statuses.${value}`),
                        }))}
                    />
                </div>
            </div>
            <DataTable
                rows={rows}
                loading={loading}
                error={error ? t("admin.serviceRegistry.loadFailed") : ""}
                onRetry={reload}
                onRetryLabel={t("admin.serviceRegistry.refresh")}
                emptyTitle={t("admin.serviceRegistry.empty")}
                minWidth="1000px"
                columns={[
                    {
                        key: "name",
                        title: t("admin.serviceRegistry.name"),
                        render: (row) => (
                            <div>
                                <div className="text-ink font-semibold">
                                    {row.name}
                                </div>
                                <div className="mt-1 text-micro text-ink-muted">
                                    {row.environment} · {row.owner}
                                </div>
                                <div className="max-w-xs break-all text-micro text-ink-faint">
                                    {row.healthUrl}
                                </div>
                            </div>
                        ),
                    },
                    {
                        key: "status",
                        title: t("admin.serviceRegistry.status"),
                        render: (row) => (
                            <div>
                                <span
                                    className={`rounded-full px-2 py-1 text-micro ${row.status === "ready" ? "bg-success-soft text-success-fg" : ["unavailable", "offline"].includes(row.status) ? "bg-danger-soft text-danger-fg" : "bg-surface-muted text-ink-muted"}`}
                                >
                                    {t(
                                        `admin.serviceRegistry.statuses.${row.status}`,
                                    )}
                                </span>
                                <div className="mt-2 text-micro text-ink-muted">
                                    {row.reason
                                        ? t(
                                              `admin.serviceRegistry.reasons.${row.reason}`,
                                          )
                                        : "—"}{" "}
                                    · {row.httpStatus ?? "—"}
                                </div>
                            </div>
                        ),
                    },
                    {
                        key: "checked",
                        title: t("admin.serviceRegistry.lastChecked"),
                        render: (row) => (
                            <div>
                                {time(row.lastCheckedAt)}
                                <div className="mt-1 text-micro text-ink-muted">
                                    {row.latencyMs == null
                                        ? "—"
                                        : `${row.latencyMs} ms`}
                                </div>
                            </div>
                        ),
                    },
                    {
                        key: "success",
                        title: t("admin.serviceRegistry.lastSuccess"),
                        render: (row) => time(row.lastSuccessAt),
                    },
                    {
                        key: "actions",
                        title: t("admin.configs.actions"),
                        render: (row) => (
                            <div className="flex gap-1">
                                <Button
                                    size="xs"
                                    variant="ghost"
                                    disabled={pending}
                                    onClick={() => edit(row)}
                                >
                                    {t("admin.serviceRegistry.edit")}
                                </Button>
                                <Button
                                    size="xs"
                                    variant="ghost"
                                    onClick={() => setHistory(row)}
                                >
                                    {t("admin.serviceRegistry.history")}
                                </Button>
                                <Button
                                    size="xs"
                                    variant="dangerOutline"
                                    disabled={pending}
                                    onClick={() => {
                                        setRemoveTarget(row);
                                        setActionError("");
                                    }}
                                >
                                    {t("admin.serviceRegistry.remove")}
                                </Button>
                            </div>
                        ),
                    },
                ]}
            />
            <Drawer
                isOpen={Boolean(draft)}
                onClose={() => !lock.current && setDraft(null)}
                title={t(
                    draft?.id
                        ? "admin.serviceRegistry.edit"
                        : "admin.serviceRegistry.register",
                )}
                width="max-w-xl"
                footer={
                    <>
                        <Button
                            variant="ghost"
                            disabled={pending}
                            onClick={() => setDraft(null)}
                        >
                            {t("common.cancel")}
                        </Button>
                        <Button
                            form="service-registry-form"
                            type="submit"
                            loading={pending}
                        >
                            {t("common.save")}
                        </Button>
                    </>
                }
            >
                {draft && (
                    <form
                        id="service-registry-form"
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            run(
                                (config) =>
                                    draft.id
                                        ? adminService.updateRegisteredService(
                                              draft.id,
                                              draft,
                                              config,
                                          )
                                        : adminService.registerService(
                                              draft,
                                              config,
                                          ),
                                () => setDraft(null),
                            );
                        }}
                    >
                        {[
                            ["name", 80],
                            ["environment", 40],
                            ["owner", 100],
                            ["healthUrl", 512],
                            ["description", 500],
                        ].map(([field, maxLength]) => (
                            <FormField
                                key={field}
                                htmlFor={`registry-${field}`}
                                label={t(`admin.serviceRegistry.${field}`)}
                            >
                                <input
                                    id={`registry-${field}`}
                                    className={formInputCls}
                                    disabled={pending}
                                    required={field !== "description"}
                                    maxLength={maxLength}
                                    type={
                                        field === "healthUrl" ? "url" : "text"
                                    }
                                    value={draft[field]}
                                    onChange={(event) =>
                                        update(field, event.target.value)
                                    }
                                />
                            </FormField>
                        ))}
                        <FormField
                            label={t("admin.serviceRegistry.interval")}
                            htmlFor="registry-interval"
                        >
                            <input
                                id="registry-interval"
                                type="number"
                                min={60}
                                max={3600}
                                required
                                disabled={pending}
                                className={formInputCls}
                                value={draft.intervalSeconds}
                                onChange={(event) =>
                                    update(
                                        "intervalSeconds",
                                        Number(event.target.value),
                                    )
                                }
                            />
                        </FormField>
                        <FormField
                            label={t("admin.serviceRegistry.threshold")}
                            htmlFor="registry-threshold"
                        >
                            <input
                                id="registry-threshold"
                                type="number"
                                min={1}
                                max={10}
                                required
                                disabled={pending}
                                className={formInputCls}
                                value={draft.failureThreshold}
                                onChange={(event) =>
                                    update(
                                        "failureThreshold",
                                        Number(event.target.value),
                                    )
                                }
                            />
                        </FormField>
                        <FormField label={t("admin.serviceRegistry.lifecycle")}>
                            <CustomSelect
                                value={draft.lifecycle}
                                disabled={pending}
                                onChange={(value) => update("lifecycle", value)}
                                options={["active", "paused", "disabled"].map(
                                    (value) => ({
                                        value,
                                        label: t(
                                            `admin.serviceRegistry.lifecycles.${value}`,
                                        ),
                                    }),
                                )}
                            />
                        </FormField>
                        <div className="text-caption text-ink-muted">
                            {t("admin.serviceRegistry.editHint")}
                        </div>
                        {actionError && (
                            <div
                                role="alert"
                                className="text-caption text-danger-fg"
                            >
                                {actionError}
                            </div>
                        )}
                    </form>
                )}
            </Drawer>
            <Drawer
                isOpen={Boolean(history)}
                onClose={() => setHistory(null)}
                title={t("admin.serviceRegistry.history")}
                description={history?.name}
                width="max-w-2xl"
            >
                {history && <ProbeHistory key={history.id} service={history} />}
            </Drawer>
            <ConfirmModal
                isOpen={Boolean(removeTarget)}
                onClose={() => setRemoveTarget(null)}
                title={t("admin.serviceRegistry.remove")}
                message={t("admin.serviceRegistry.removeHint", {
                    name: removeTarget?.name,
                })}
                confirming={pending}
                onConfirm={() =>
                    run(
                        (config) =>
                            adminService.removeRegisteredService(
                                removeTarget.id,
                                removeTarget.revision,
                                config,
                            ),
                        () => setRemoveTarget(null),
                    )
                }
            >
                {actionError && (
                    <div role="alert" className="text-caption text-danger-fg">
                        {actionError}
                    </div>
                )}
            </ConfirmModal>
        </section>
    );
}
