import ServiceRegistryPanel from "../components/ServiceRegistryPanel";
import InfrastructureStatusPanel from "../components/InfrastructureStatusPanel";
import { useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ServiceSettingsForm from "../components/ServiceSettingsForm";
import {
    OWNER_CONFIG_SECTIONS,
    RUNTIME_OWNERS,
    resolveOwnerConfigSection,
} from "../utils/settingsSections";
import { useTranslation } from "react-i18next";
import {
    SlidersHorizontal,
    ShieldAlert,
    Route as RouteIcon,
    RefreshCw,
    Search,
    Server,
    Database,
    Activity,
} from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import FormField from "@shared/ui/forms/FormField";
import Drawer from "@shared/ui/overlays/Drawer";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import { formInputCls, formInputSmCls } from "@shared/ui/forms/formStyles";
import { useAdminResource } from "../hooks/useAdminResource";
import { adminService } from "../services/adminService";
import {
    OperationsHeader,
    LoadError,
    AdminTabs,
} from "../components/OperationsUI";

const WINDOW_HOURS = [1, 6, 24, 168];

const loadServicesHub = async ({ hours }, config) => {
    const [topology, traffic, registry] = await Promise.all([
        adminService.getServiceTopology(undefined, config),
        adminService.getServiceTraffic({ hours }, config).catch(() => null),
        adminService.getServiceRegistry(config).catch(() => null),
    ]);
    return { topology, traffic, registry };
};

const serviceName = (svc, t) =>
    svc.registered?.name || t(`admin.servicesHub.serviceNames.${svc.name}`);

function statusBadgeCls(status) {
    if (status === "ready" || status === "external_managed") {
        return {
            pill: "bg-success-soft text-success-fg",
            dot: "bg-success",
        };
    }
    if (status === "maintenance" || status === "degraded") {
        return {
            pill: "bg-warning-soft text-warning-fg",
            dot: "bg-warning",
        };
    }
    if (status === "unavailable" || status === "unconfigured") {
        return {
            pill: "bg-danger-soft text-danger-fg",
            dot: "bg-danger",
        };
    }
    return {
        pill: "bg-surface-muted text-ink-muted",
        dot: "bg-ink-faint",
    };
}

export default function AdminServicesPage() {
    const { t, i18n } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const requestedView = searchParams.get("view");
    const view = [
        "services",
        "infrastructure",
        "registry",
        "bindings",
        "config",
        "traffic",
    ].includes(requestedView)
        ? requestedView
        : "services";
    const requestedOwner = searchParams.get("owner");
    const settingsOwner = RUNTIME_OWNERS.includes(requestedOwner) ? requestedOwner : "core";
    const requestedSection = searchParams.get("section");
    const settingsSection = resolveOwnerConfigSection(settingsOwner, requestedSection);
    const availableSections = OWNER_CONFIG_SECTIONS[settingsOwner] || ["runtime"];
    const [settingsDirty, setSettingsDirty] = useState(false);
    const [bootstrapping, setBootstrapping] = useState(false);
    const [bootstrapNotice, setBootstrapNotice] = useState(null);
    const [bootstrapNonce, setBootstrapNonce] = useState(0);
    const bootstrapLock = useRef(false);
    const setView = next => setSearchParams(previous => { const params = new URLSearchParams(previous); params.set("view", next); return params; });
    const setSettingsOwner = next => {
        const nextSection = resolveOwnerConfigSection(next, requestedSection);
        setSearchParams(requestedSection ? { view: "config", owner: next, section: nextSection } : { view: "config", owner: next });
    };
    const setSettingsSection = next => setSearchParams({ view: "config", owner: settingsOwner, section: next });
    const [registryQuery, setRegistryQuery] = useState("");
    const [query, setQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [detailName, setDetailName] = useState(null);
    const [hours, setHours] = useState(24);
    const [routesDrawerService, setRoutesDrawerService] = useState(null);
    const [routeFilter, setRouteFilter] = useState("");
    const [govTarget, setGovTarget] = useState(null);
    const [govMaintenance, setGovMaintenance] = useState(false);
    const [govMessage, setGovMessage] = useState("");
    const [govUpstreamUrl, setGovUpstreamUrl] = useState("");
    const [govSaving, setGovSaving] = useState(false);
    const [govError, setGovError] = useState("");
    const govLock = useRef(false);

    const params = useMemo(() => ({ hours }), [hours]);
    const { data, loading, error, reload } = useAdminResource(
        loadServicesHub,
        params,
    );

    const topology = data?.topology;
    const traffic = data?.traffic;
    const modalRoutes = useMemo(() => {
        if (!routesDrawerService) return [];
        const all =
            traffic?.routesByService?.[routesDrawerService.name] ||
            routesDrawerService.sampleRoutes ||
            [];
        const q = routeFilter.trim().toLowerCase();
        if (!q) return all;
        return all.filter(
            (r) =>
                r.path.toLowerCase().includes(q) ||
                r.method.toLowerCase().includes(q),
        );
    }, [routesDrawerService, traffic, routeFilter]);

    if (!data && loading) return <PageSkeleton variant="dashboard" />;

    const registeredServices = data?.registry?.services || [];
    const topologyServices = topology?.services || [];
    const registryByName = new Map(
        registeredServices.map((row) => [row.name, row]),
    );
    const topologyWorkerNames = new Set(
        topologyServices.map((svc) => svc.workerName),
    );
    const standaloneRegistered = registeredServices.filter(
        (row) => !topologyWorkerNames.has(row.name),
    );
    const services = [
        ...topologyServices.map((svc) => ({
            ...svc,
            registryRecord: registryByName.get(svc.workerName) || null,
        })),
        ...standaloneRegistered.map((row) => ({
            name: `registry:${row.id}`,
            workerName: `${row.environment} · ${row.owner}`,
            kind: "registered",
            registered: row,
            registryRecord: row,
            health: { status: row.status, latencyMs: row.latencyMs },
            publicRouteCount: 0,
            hasDatabase: false,
            serviceBindings: [],
            crons: [],
        })),
    ];
    const visibleServices = services.filter((svc) => {
        if (["bindings", "config"].includes(view) && svc.registered)
            return false;
        const term = query.trim().toLowerCase();
        return (
            (!term ||
                [svc.name, svc.workerName, serviceName(svc, t)].some((value) =>
                    value?.toLowerCase().includes(term),
                )) &&
            (statusFilter === "all" ||
                (svc.health?.status || "unknown") === statusFilter)
        );
    });
    const detail = services.find((svc) => svc.name === detailName);
    const bindingTargets = [
        ...new Set(services.flatMap((svc) => svc.serviceBindings || [])),
    ];
    const summary = topology?.summary
        ? {
              ...topology.summary,
              totalServices:
                  topology.summary.totalServices + standaloneRegistered.length,
              readyServices:
                  topology.summary.readyServices +
                  standaloneRegistered.filter((row) => row.status === "ready")
                      .length,
          }
        : null;
    const trafficSummary = traffic?.summary;

    const formatNumber = (value) =>
        value === null || value === undefined
            ? "—"
            : new Intl.NumberFormat(i18n.language, {
                  maximumFractionDigits: 1,
              }).format(value);

    const openGovernance = (svc) => {
        setGovTarget(svc);
        setGovMaintenance(Boolean(svc.governance?.maintenance));
        setGovMessage(svc.governance?.maintenanceMessage || "");
        setGovUpstreamUrl(svc.governance?.upstreamUrlOverride || "");
        setGovError("");
    };

    const runClusterBootstrap = async () => {
        if (bootstrapLock.current || bootstrapping || settingsDirty) return;
        bootstrapLock.current = true;
        setBootstrapping(true);
        setBootstrapNotice(null);
        try {
            const res = await adminService.bootstrapClusterConfig({ _silent: true });
            setBootstrapNotice({
                ok: true,
                gatewayRev: res?.gateway?.revision ?? "—",
                sharedRev: res?.shared?.revision ?? "—",
            });
            setBootstrapNonce((prev) => prev + 1);
            reload();
        } catch {
            setBootstrapNotice({ ok: false });
        } finally {
            bootstrapLock.current = false;
            setBootstrapping(false);
        }
    };

    const saveGovernance = async (event) => {
        event.preventDefault();
        if (!govTarget || govLock.current) return;
        govLock.current = true;
        setGovSaving(true);
        setGovError("");
        try {
            await adminService.updateServiceGovernance(
                govTarget.name,
                {
                    maintenance: govMaintenance,
                    maintenanceMessage: govMessage.trim(),
                    upstreamUrlOverride: govUpstreamUrl.trim(),
                },
                { _silent: true },
            );
            setGovTarget(null);
            reload();
        } catch (err) {
            setGovError(
                err?.response?.data?.message ||
                    t("admin.servicesHub.governanceSaveFailed"),
            );
        } finally {
            govLock.current = false;
            setGovSaving(false);
        }
    };

    const kpiItems = [
        {
            key: "ready",
            label: t("admin.servicesHub.metrics.readyServices"),
            value: summary?.readyServices ?? "—",
            hint: t("admin.servicesHub.metrics.readyServicesHint", {
                total: summary?.totalServices ?? 0,
                maintenance: summary?.maintenanceServices ?? 0,
            }),
            tone: "text-ink",
        },
        {
            key: "routes",
            label: t("admin.servicesHub.metrics.publicRoutes"),
            value: summary?.publicRouteCount ?? "—",
            hint: t("admin.servicesHub.metrics.publicRoutesHint", {
                sharedRev: summary?.sharedRevision ?? 0,
            }),
            tone: "text-ink",
        },
        {
            key: "requests",
            label: t("admin.servicesHub.metrics.totalRequests"),
            value: formatNumber(trafficSummary?.totalRequests),
            hint: t("admin.servicesHub.metrics.totalRequestsHint", {
                avgMs: formatNumber(trafficSummary?.avgLatencyMs),
            }),
            tone: "text-ink",
        },
        {
            key: "errors",
            label: t("admin.servicesHub.metrics.errors5xx"),
            value: formatNumber(trafficSummary?.status5xx),
            hint: t("admin.servicesHub.metrics.errors5xxHint", {
                rate: formatNumber(trafficSummary?.errorRatePercent),
                status4xx: formatNumber(trafficSummary?.status4xx),
            }),
            tone:
                (trafficSummary?.status5xx ?? 0) > 0
                    ? "text-danger-fg"
                    : "text-ink",
        },
    ];

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
            <OperationsHeader
                title={t("admin.servicesHub.title")}
                description={t("admin.servicesHub.description")}
                reload={reload}
                loading={loading}
            >
                <div className="w-36">
                    <CustomSelect
                        size="sm"
                        value={String(hours)}
                        onChange={(next) => setHours(Number(next))}
                        aria-label={t("admin.servicesHub.windowLabel")}
                        options={WINDOW_HOURS.map((h) => ({
                            value: String(h),
                            label: t(`admin.servicesHub.window.${h}`),
                        }))}
                    />
                </div>
                <Link to="/admin/services?view=config&owner=gateway">
                    <Button
                        variant="outline"
                        size="sm"
                        icon={SlidersHorizontal}
                    >
                        {t("admin.runtime.title")}
                    </Button>
                </Link>
            </OperationsHeader>

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
                {error && <LoadError reload={reload} />}
                {data?.registry === null && (
                    <div role="status" className="text-caption text-warning-fg">
                        {t("admin.serviceRegistry.loadFailed")}
                    </div>
                )}

                {/* Unified segmented KPI strip (replaces 4 detached boxy cards) */}
                {view !== "registry" && (
                    <div className="grid divide-y divide-border-subtle overflow-hidden rounded-card border border-border bg-surface-elevated shadow-subtle sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
                        {kpiItems.map((item) => (
                            <div
                                key={item.key}
                                className="flex min-w-0 flex-col justify-between p-4 sm:p-5"
                            >
                                <div className="text-caption font-medium text-ink-muted">
                                    {item.label}
                                </div>
                                <div
                                    className={`mt-2 text-display font-semibold tabular-nums tracking-tight ${item.tone}`}
                                >
                                    {item.value}
                                </div>
                                <div className="mt-1.5 text-micro text-ink-faint">
                                    {item.hint}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <AdminTabs
                        value={view === "registry" ? "services" : view}
                        onChange={setView}
                        layoutId="service-console-tabs"
                        tabs={[
                            "services",
                            "infrastructure",
                            "config",
                            "bindings",
                            "traffic",
                        ].map((value) => ({
                            value,
                            label: t(`admin.servicesHub.console.tabs.${value}`),
                        }))}
                    />
                    <div className="text-caption text-ink-muted">
                        {t("admin.servicesHub.console.snapshot", {
                            time: topology?.generatedAt
                                ? new Date(topology.generatedAt).toLocaleString(
                                      i18n.language,
                                  )
                                : "—",
                        })}
                    </div>
                </div>
                {traffic === null && (
                    <div
                        role="status"
                        className="rounded-control bg-warning-soft p-3 text-caption text-warning-fg"
                    >
                        {t("admin.servicesHub.console.trafficUnavailable")}
                    </div>
                )}
                {["services", "bindings"].includes(view) && (
                    <div className="flex flex-wrap items-center gap-3">
                        <input
                            className={`${formInputSmCls} sm:max-w-sm`}
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            aria-label={t("admin.servicesHub.console.search")}
                            placeholder={t("admin.servicesHub.console.search")}
                        />
                        <div className="w-44">
                            <CustomSelect
                                size="sm"
                                value={statusFilter}
                                onChange={setStatusFilter}
                                placeholder={t(
                                    "admin.servicesHub.console.filterStatus",
                                )}
                                options={[
                                    "all",
                                    ...new Set(
                                        services.map(
                                            (svc) =>
                                                svc.health?.status || "unknown",
                                        ),
                                    ),
                                ].map((value) => ({
                                    value,
                                    label:
                                        value === "all"
                                            ? t(
                                                  "admin.servicesHub.console.allStatuses",
                                              )
                                            : t(
                                                  `${["offline", "paused", "disabled"].includes(value) ? "admin.serviceRegistry.statuses" : "admin.servicesHub.status"}.${value}`,
                                              ),
                                }))}
                            />
                        </div>
                        <span className="text-caption text-ink-muted">
                            {t("admin.servicesHub.console.count", {
                                count: visibleServices.length,
                                total: services.length,
                            })}
                        </span>
                        {view === "services" && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="ml-auto"
                                onClick={() => {
                                    setRegistryQuery("");
                                    setView("registry");
                                }}
                            >
                                {t("admin.serviceRegistry.register")}
                            </Button>
                        )}
                    </div>
                )}
                {view === "infrastructure" && (
                    <InfrastructureStatusPanel
                        topology={topology}
                        services={services}
                        standaloneRegistered={standaloneRegistered}
                        onSelectService={setDetailName}
                        formatNumber={formatNumber}
                    />
                )}
                {view === "registry" && (
                    <div className="space-y-4">
                        <div>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setView("services")}
                            >
                                ← {t("admin.servicesHub.console.tabs.services")}
                            </Button>
                        </div>
                        <ServiceRegistryPanel
                            initialQuery={registryQuery}
                            onChanged={reload}
                        />
                    </div>
                )}
                {view === "bindings" && (
                    <section className="overflow-hidden rounded-card border border-border bg-surface-elevated">
                        <div className="p-4 text-caption text-ink-muted">
                            {t("admin.servicesHub.console.bindingHint")}
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-caption">
                                <thead className="bg-surface-muted">
                                    <tr>
                                        <th className="p-3">
                                            {t(
                                                "admin.servicesHub.console.sourceTarget",
                                            )}
                                        </th>
                                        {bindingTargets.map((target) => (
                                            <th
                                                key={target}
                                                className="p-3 font-medium"
                                            >
                                                {target}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibleServices.map((svc) => (
                                        <tr
                                            key={svc.name}
                                            className="border-t border-border-subtle"
                                        >
                                            <th className="p-3">
                                                <button
                                                    type="button"
                                                    className="text-ink hover:underline"
                                                    onClick={() =>
                                                        setDetailName(svc.name)
                                                    }
                                                >
                                                    {svc.name}
                                                </button>
                                            </th>
                                            {bindingTargets.map((target) => (
                                                <td
                                                    key={target}
                                                    className="p-3 text-ink-muted"
                                                >
                                                    {svc.serviceBindings?.includes(
                                                        target,
                                                    )
                                                        ? t(
                                                              "admin.servicesHub.console.declared",
                                                          )
                                                        : "—"}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}
                {view === "config" && (
                    <section className="space-y-4">
                        <div className="rounded-card border border-border bg-surface-elevated p-4 shadow-subtle">
                            <div className="flex flex-wrap items-end justify-between gap-4">
                                <div className="w-full sm:max-w-xs">
                                    <FormField label={t("admin.settings.dataIdLabel")}>
                                        <CustomSelect
                                            value={settingsOwner}
                                            disabled={settingsDirty || bootstrapping}
                                            onChange={setSettingsOwner}
                                            aria-label={t("admin.runtime.owner")}
                                            options={RUNTIME_OWNERS.map((value) => ({
                                                value,
                                                label: t(`admin.runtime.owners.${value}`),
                                            }))}
                                        />
                                    </FormField>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    icon={RefreshCw}
                                    loading={bootstrapping}
                                    disabled={settingsDirty || bootstrapping}
                                    onClick={runClusterBootstrap}
                                >
                                    {t("admin.servicesHub.actions.bootstrapConfig")}
                                </Button>
                            </div>
                            {availableSections.length > 1 && (
                                <div className="mt-4 border-t border-border-subtle pt-3">
                                    <div className="mb-2 text-micro font-medium text-ink-muted">
                                        {t("admin.settings.groupLabel")}
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {availableSections.map((sec) => {
                                            const active = settingsSection === sec;
                                            return (
                                                <button
                                                    key={sec}
                                                    type="button"
                                                    disabled={settingsDirty || bootstrapping}
                                                    aria-pressed={active}
                                                    onClick={() => setSettingsSection(sec)}
                                                    className={`rounded-full px-3 py-1 text-caption font-medium transition-colors disabled:opacity-50 ${
                                                        active
                                                            ? "bg-ink text-canvas shadow-subtle"
                                                            : "bg-surface-muted text-ink-secondary hover:bg-surface-hover hover:text-ink"
                                                    }`}
                                                >
                                                    {t(`admin.settings.titles.${sec}`)}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            {bootstrapNotice && (
                                <div
                                    role="status"
                                    className={`mt-3 rounded-control px-3 py-2 text-caption font-medium ${
                                        bootstrapNotice.ok
                                            ? "bg-success-soft text-success-fg"
                                            : "bg-danger-soft text-danger-fg"
                                    }`}
                                >
                                    {bootstrapNotice.ok
                                        ? t("admin.servicesHub.console.bootstrapSuccess", {
                                              gatewayRev: bootstrapNotice.gatewayRev,
                                              sharedRev: bootstrapNotice.sharedRev,
                                          })
                                        : t("admin.servicesHub.console.bootstrapFailed")}
                                </div>
                            )}
                        </div>
                        <ServiceSettingsForm
                            key={`${settingsOwner}:${settingsSection}:${bootstrapNonce}`}
                            owner={settingsOwner}
                            section={settingsSection}
                            onDirty={setSettingsDirty}
                        />
                    </section>
                )}
                {view === "config" && (
                    <section className="rounded-card border border-border bg-surface-elevated">
                        <div className="border-b border-border-subtle p-4 text-caption text-ink-muted">
                            {t("admin.servicesHub.console.configHint", {
                                revision: summary?.sharedRevision ?? "—",
                            })}
                        </div>
                        <div className="divide-y divide-border-subtle">
                            {visibleServices
                                .filter((svc) => svc.supportsRuntimeSettings)
                                .map((svc) => {
                                    const runtime = svc.health?.runtimeSettings;
                                    const sync =
                                        !runtime ||
                                        runtime.sharedRevision == null ||
                                        summary?.sharedRevision == null
                                            ? "unknown"
                                            : runtime.sharedRevision ===
                                                summary.sharedRevision
                                              ? "synced"
                                              : "pending";
                                    return (
                                        <div
                                            key={svc.name}
                                            className="flex flex-wrap items-center justify-between gap-3 p-4"
                                        >
                                            <div>
                                                <div className="text-body font-semibold text-ink">
                                                    {svc.workerName}
                                                </div>
                                                <div className="mt-1 text-caption text-ink-muted">
                                                    {t(
                                                        "admin.servicesHub.console.revisions",
                                                        {
                                                            local:
                                                                runtime?.revision ??
                                                                "—",
                                                            shared:
                                                                runtime?.sharedRevision ??
                                                                "—",
                                                        },
                                                    )}{" "}
                                                    ·{" "}
                                                    {svc.inheritsSharedSettings
                                                        ? t(
                                                              `admin.servicesHub.console.${sync}`,
                                                          )
                                                        : t(
                                                              "admin.servicesHub.console.independent",
                                                          )}
                                                </div>
                                            </div>
                                            <Link
                                                to={`/admin/services?view=config&owner=${encodeURIComponent(svc.name)}`}
                                            >
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                >
                                                    {t(
                                                        "admin.servicesHub.actions.configure",
                                                    )}
                                                </Button>
                                            </Link>
                                        </div>
                                    );
                                })}
                        </div>
                    </section>
                )}
                {["services", "bindings"].includes(view) &&
                    visibleServices.length === 0 && (
                        <div
                            role="status"
                            className="p-8 text-center text-caption text-ink-muted"
                        >
                            {t("admin.servicesHub.console.empty")}
                        </div>
                    )}
                {view === "services" && (
                    <>
                        <section className="overflow-hidden rounded-card border border-border bg-surface-elevated shadow-subtle">
                            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-subtle px-5 py-4">
                                <div className="flex items-center gap-2">
                                    <Server
                                        className="h-4 w-4 text-ink-muted"
                                        aria-hidden="true"
                                    />
                                    <span className="text-title text-ink">
                                        {t("admin.servicesHub.topologyTitle")}
                                    </span>
                                </div>
                                <div className="text-caption text-ink-faint">
                                    {t("admin.servicesHub.topologyHint")}
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[960px] text-left">
                                    <thead>
                                        <tr className="border-b border-border-subtle bg-surface/60 text-micro font-medium text-ink-faint">
                                            <th className="py-2.5 pl-5 pr-4">
                                                {t(
                                                    "admin.servicesHub.errorCols.service",
                                                )}
                                            </th>
                                            <th className="px-4 py-2.5">
                                                {t(
                                                    "admin.servicesHub.errorCols.status",
                                                )}
                                            </th>
                                            <th className="px-4 py-2.5">
                                                {t(
                                                    "admin.servicesHub.card.database",
                                                )}
                                            </th>
                                            <th className="px-4 py-2.5">
                                                {t(
                                                    "admin.servicesHub.card.routesAndCron",
                                                )}
                                            </th>
                                            <th className="px-4 py-2.5">
                                                {t(
                                                    "admin.servicesHub.card.traffic24h",
                                                )}
                                            </th>
                                            <th className="py-2.5 pl-4 pr-5 text-right">
                                                {t("admin.configs.actions")}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border-subtle text-caption">
                                        {visibleServices.map((svc) => {
                                            const status =
                                                svc.health?.status || "unknown";
                                            const badge =
                                                statusBadgeCls(status);
                                            const canGovern =
                                                svc.kind === "worker";
                                            const configTargetOwner =
                                                svc.name === "document-converter"
                                                    ? "document-service"
                                                    : svc.name === "code-sandbox"
                                                      ? "code-sandbox"
                                                      : svc.configOwner ||
                                                        (svc.supportsRuntimeSettings
                                                            ? svc.name
                                                            : null);
                                            const svcTraffic = svc.traffic24h;
                                            const workerMeta = [
                                                svc.workerName,
                                                svc.health?.endpointHost || null,
                                                svc.health?.latencyMs !==
                                                    null &&
                                                svc.health?.latencyMs !==
                                                    undefined
                                                    ? `${formatNumber(svc.health.latencyMs)} ms`
                                                    : null,
                                                svc.placementRegion || null,
                                            ]
                                                .filter(Boolean)
                                                .join(" · ");

                                            return (
                                                <tr
                                                    key={svc.name}
                                                    className="group transition-colors duration-150 hover:bg-surface-hover"
                                                >
                                                    <td className="py-3.5 pl-5 pr-4 align-top">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setDetailName(
                                                                    svc.name,
                                                                )
                                                            }
                                                            className="font-semibold text-ink hover:underline"
                                                        >
                                                            {serviceName(
                                                                svc,
                                                                t,
                                                            )}
                                                        </button>
                                                        <div className="mt-0.5 font-mono text-micro text-ink-faint">
                                                            {workerMeta}
                                                        </div>
                                                        <div className="mt-1.5 flex flex-wrap gap-1 text-[11px]">
                                                            {svc.inheritsSharedSettings && (
                                                                <span className="rounded bg-surface-muted/80 px-1.5 py-0.5 text-ink-muted">
                                                                    {t(
                                                                        "admin.servicesHub.badges.sharedInherited",
                                                                        {
                                                                            rev:
                                                                                svc
                                                                                    .health
                                                                                    ?.runtimeSettings
                                                                                    ?.sharedRevision ??
                                                                                0,
                                                                        },
                                                                    )}
                                                                </span>
                                                            )}
                                                            {svc.health
                                                                ?.runtimeSettings && (
                                                                <span className="rounded bg-surface-muted/80 px-1.5 py-0.5 text-ink-muted">
                                                                    {t(
                                                                        "admin.servicesHub.badges.configRevision",
                                                                        {
                                                                            rev:
                                                                                svc
                                                                                    .health
                                                                                    .runtimeSettings
                                                                                    .revision ??
                                                                                0,
                                                                        },
                                                                    )}
                                                                </span>
                                                            )}
                                                            {svc.serviceBindings
                                                                ?.length >
                                                                0 && (
                                                                <span className="rounded bg-surface-muted/80 px-1.5 py-0.5 text-ink-faint">
                                                                    {t(
                                                                        "admin.servicesHub.badges.bindings",
                                                                        {
                                                                            targets:
                                                                                svc.serviceBindings.join(
                                                                                    ", ",
                                                                                ),
                                                                        },
                                                                    )}
                                                                </span>
                                                            )}
                                                            {svc.durableObjects
                                                                ?.length >
                                                                0 && (
                                                                <span className="rounded bg-surface-muted/80 px-1.5 py-0.5 text-ink-faint">
                                                                    {t(
                                                                        "admin.servicesHub.badges.durableObjects",
                                                                        {
                                                                            targets:
                                                                                svc.durableObjects.join(
                                                                                    ", ",
                                                                                ),
                                                                        },
                                                                    )}
                                                                </span>
                                                            )}
                                                            {svc.governance
                                                                ?.upstreamUrlOverride && (
                                                                <span className="rounded bg-brand-soft px-1.5 py-0.5 font-medium text-brand-fg">
                                                                    {t(
                                                                        "admin.servicesHub.badges.customUpstream",
                                                                    )}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-micro font-medium ${badge.pill}`}
                                                        >
                                                            <span
                                                                className={`h-1.5 w-1.5 rounded-full ${badge.dot}`}
                                                                aria-hidden="true"
                                                            />
                                                            {t(
                                                                `${svc.registered ? "admin.serviceRegistry.statuses" : "admin.servicesHub.status"}.${status}`,
                                                            )}
                                                        </span>
                                                    </td>

                                                    <td className="px-4 py-3.5 align-top whitespace-nowrap text-ink-secondary">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <Database
                                                                className="h-3.5 w-3.5 text-ink-faint"
                                                                aria-hidden="true"
                                                            />
                                                            <span>
                                                                {svc.hasDatabase
                                                                    ? `${
                                                                          svc.health
                                                                              ?.database ===
                                                                          "ok"
                                                                              ? svc.databaseName ===
                                                                                "SQLite"
                                                                                  ? "SQLite OK"
                                                                                  : "D1 OK"
                                                                              : svc
                                                                                    .health
                                                                                    ?.database ||
                                                                                "—"
                                                                      }${
                                                                          svc
                                                                              .health
                                                                              ?.appliedMigrations !=
                                                                          null
                                                                              ? ` (${svc.health.appliedMigrations})`
                                                                              : ""
                                                                      }`
                                                                    : t(
                                                                          "admin.servicesHub.card.stateless",
                                                                      )}
                                                            </span>
                                                        </div>
                                                    </td>

                                                    <td className="px-4 py-3.5 align-top whitespace-nowrap tabular-nums text-ink-secondary">
                                                        <div>
                                                            {t(
                                                                "admin.servicesHub.card.routesCount",
                                                                {
                                                                    count: svc.publicRouteCount,
                                                                },
                                                            )}
                                                        </div>
                                                        {svc.crons?.length >
                                                        0 ? (
                                                            <div className="mt-0.5 text-micro text-ink-faint">
                                                                Cron (
                                                                {
                                                                    svc.crons
                                                                        .length
                                                                }
                                                                )
                                                            </div>
                                                        ) : null}
                                                    </td>

                                                    <td className="px-4 py-3.5 align-top whitespace-nowrap tabular-nums text-ink-secondary">
                                                        {svcTraffic
                                                            ? t(
                                                                  "admin.servicesHub.card.trafficSummary",
                                                                  {
                                                                      requests:
                                                                          formatNumber(
                                                                              svcTraffic.requests ??
                                                                                  svcTraffic.totalRequests ??
                                                                                  0,
                                                                          ),
                                                                      errors: formatNumber(
                                                                          svcTraffic.status5xx ??
                                                                              0,
                                                                      ),
                                                                  },
                                                              )
                                                            : "—"}
                                                    </td>

                                                    <td className="py-3.5 pl-4 pr-5 align-top whitespace-nowrap text-right">
                                                        <div className="inline-flex items-center justify-end gap-1">
                                                            {svc.registered && (
                                                                <Button
                                                                    size="xs"
                                                                    variant="ghost"
                                                                    onClick={() => {
                                                                        setRegistryQuery(
                                                                            svc
                                                                                .registered
                                                                                .name,
                                                                        );
                                                                        setView(
                                                                            "registry",
                                                                        );
                                                                    }}
                                                                >
                                                                    {t(
                                                                        "admin.serviceRegistry.edit",
                                                                    )}
                                                                </Button>
                                                            )}
                                                            {!svc.registered &&
                                                                svc.registryRecord && (
                                                                    <Button
                                                                        size="xs"
                                                                        variant="ghost"
                                                                        onClick={() => {
                                                                            setRegistryQuery(
                                                                                svc
                                                                                    .registryRecord
                                                                                    .name,
                                                                            );
                                                                            setView(
                                                                                "registry",
                                                                            );
                                                                        }}
                                                                    >
                                                                        {t(
                                                                            "admin.serviceRegistry.history",
                                                                        )}
                                                                    </Button>
                                                                )}
                                                            {configTargetOwner && (
                                                                <Link
                                                                    to={`/admin/services?view=config&owner=${encodeURIComponent(configTargetOwner)}${svc.supportsRuntimeSettings ? "&section=all" : ""}`}
                                                                >
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="xs"
                                                                        icon={
                                                                            SlidersHorizontal
                                                                        }
                                                                    >
                                                                        {t(
                                                                            "admin.servicesHub.actions.configure",
                                                                        )}
                                                                    </Button>
                                                                </Link>
                                                            )}
                                                            {svc.publicRouteCount >
                                                                0 &&
                                                                svc.name !==
                                                                    "gateway" && (
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="xs"
                                                                        icon={
                                                                            RouteIcon
                                                                        }
                                                                        onClick={() => {
                                                                            setRouteFilter(
                                                                                "",
                                                                            );
                                                                            setRoutesDrawerService(
                                                                                svc,
                                                                            );
                                                                        }}
                                                                    >
                                                                        {t(
                                                                            "admin.servicesHub.actions.viewRoutes",
                                                                        )}
                                                                    </Button>
                                                                )}
                                                            {canGovern && (
                                                                <Button
                                                                    variant={
                                                                        svc
                                                                            .governance
                                                                            ?.maintenance
                                                                            ? "dangerOutline"
                                                                            : "ghost"
                                                                    }
                                                                    size="xs"
                                                                    icon={
                                                                        ShieldAlert
                                                                    }
                                                                    onClick={() =>
                                                                        openGovernance(
                                                                            svc,
                                                                        )
                                                                    }
                                                                >
                                                                    {t(
                                                                        "admin.servicesHub.actions.governance",
                                                                    )}
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    </>
                )}
                {view === "traffic" && (
                    <>
                        <section className="overflow-hidden rounded-card border border-border bg-surface-elevated shadow-subtle">
                            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-subtle px-5 py-4">
                                <div className="flex items-center gap-2">
                                    <Activity
                                        className="h-4 w-4 text-ink-muted"
                                        aria-hidden="true"
                                    />
                                    <span className="text-title text-ink">
                                        {t("admin.servicesHub.errorsTitle")}
                                    </span>
                                </div>
                                <div className="text-caption text-ink-faint">
                                    {t("admin.servicesHub.errorsHint")}
                                </div>
                            </div>

                            {traffic?.recentErrors?.length ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[720px] text-left text-caption">
                                        <thead className="border-b border-border-subtle bg-surface/60 text-micro font-medium text-ink-faint">
                                            <tr>
                                                <th className="py-2.5 pl-5 pr-4">
                                                    {t(
                                                        "admin.servicesHub.errorCols.time",
                                                    )}
                                                </th>
                                                <th className="px-4 py-2.5">
                                                    {t(
                                                        "admin.servicesHub.errorCols.service",
                                                    )}
                                                </th>
                                                <th className="px-4 py-2.5">
                                                    {t(
                                                        "admin.servicesHub.errorCols.route",
                                                    )}
                                                </th>
                                                <th className="px-4 py-2.5">
                                                    {t(
                                                        "admin.servicesHub.errorCols.status",
                                                    )}
                                                </th>
                                                <th className="px-4 py-2.5">
                                                    {t(
                                                        "admin.servicesHub.errorCols.latency",
                                                    )}
                                                </th>
                                                <th className="py-2.5 pl-4 pr-5">
                                                    {t(
                                                        "admin.servicesHub.errorCols.traceId",
                                                    )}
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border-subtle text-ink-secondary">
                                            {traffic.recentErrors.map((err) => (
                                                <tr
                                                    key={err.id}
                                                    className="transition-colors hover:bg-surface-hover"
                                                >
                                                    <td className="py-3 pl-5 pr-4 whitespace-nowrap tabular-nums">
                                                        {new Date(
                                                            err.occurredAt,
                                                        ).toLocaleString(
                                                            i18n.language,
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 whitespace-nowrap font-medium text-ink">
                                                        {t(
                                                            `admin.servicesHub.serviceNames.${err.service}`,
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 break-all">
                                                        <span className="mr-1.5 rounded bg-surface-muted px-1.5 py-0.5 font-mono text-micro font-semibold text-ink">
                                                            {err.method}
                                                        </span>
                                                        <span className="font-mono text-caption">
                                                            {err.routePattern}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 whitespace-nowrap">
                                                        <span className="inline-flex rounded-full bg-danger-soft px-2 py-0.5 text-micro font-medium text-danger-fg">
                                                            {err.status} (
                                                            {err.reason})
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                                                        {formatNumber(
                                                            err.latencyMs,
                                                        )}{" "}
                                                        ms
                                                    </td>
                                                    <td className="py-3 pl-4 pr-5 font-mono text-micro text-ink-faint break-all">
                                                        {err.traceId}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="px-5 py-8 text-center text-caption text-ink-muted">
                                    {t("admin.servicesHub.noErrors")}
                                </div>
                            )}
                        </section>
                    </>
                )}
            </div>

            <Drawer
                isOpen={Boolean(detail)}
                onClose={() => setDetailName(null)}
                title={detail ? serviceName(detail, t) : ""}
                description={detail?.workerName}
                width="max-w-xl"
            >
                {detail && (
                    <div className="space-y-5 text-caption text-ink-secondary">
                        <div className="rounded-control bg-surface-muted p-3">
                            {t(
                                `admin.servicesHub.console.${
                                    detail.kind === "registered"
                                        ? "registeredHint"
                                        : detail.kind === "external"
                                          ? "externalHint"
                                          : detail.kind === "gateway"
                                            ? "gatewayHint"
                                            : "probeHint"
                                }`,
                            )}
                        </div>
                        {detail.registered && (
                            <dl className="space-y-4">
                                {[
                                    ["healthUrl", detail.registered.healthUrl],
                                    [
                                        "environment",
                                        detail.registered.environment,
                                    ],
                                    ["owner", detail.registered.owner],
                                    [
                                        "lastChecked",
                                        detail.registered.lastCheckedAt
                                            ? new Date(
                                                  detail.registered
                                                      .lastCheckedAt,
                                              ).toLocaleString(i18n.language)
                                            : "—",
                                    ],
                                    [
                                        "lastSuccess",
                                        detail.registered.lastSuccessAt
                                            ? new Date(
                                                  detail.registered
                                                      .lastSuccessAt,
                                              ).toLocaleString(i18n.language)
                                            : "—",
                                    ],
                                ].map(([key, value]) => (
                                    <div key={key}>
                                        <dt className="text-ink-muted">
                                            {t(`admin.serviceRegistry.${key}`)}
                                        </dt>
                                        <dd className="mt-1 break-all text-ink">
                                            {value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        )}
                        <dl className="space-y-4">
                            {[
                                [
                                    "health",
                                    t(
                                        `${detail.registered ? "admin.serviceRegistry.statuses" : "admin.servicesHub.status"}.${detail.health?.status || "unknown"}`,
                                    ),
                                ],
                                [
                                    "latency",
                                    detail.health?.latencyMs != null
                                        ? `${formatNumber(detail.health.latencyMs)} ms`
                                        : "—",
                                ],
                                ...(detail.kind === "external"
                                    ? [
                                          [
                                              "endpoint",
                                              detail.health?.endpointHost || "—",
                                          ],
                                      ]
                                    : []),
                                ["database", detail.databaseName || "—"],
                                [
                                    "bindings",
                                    detail.serviceBindings?.join(", ") || "—",
                                ],
                                [
                                    "incoming",
                                    services
                                        .filter((svc) =>
                                            svc.serviceBindings?.includes(
                                                detail.name,
                                            ),
                                        )
                                        .map((svc) => svc.name)
                                        .join(", ") || "—",
                                ],
                                ["crons", detail.crons?.join(", ") || "—"],
                                [
                                    "upstream",
                                    detail.governance?.upstreamUrlOverride ||
                                        t(
                                            "admin.servicesHub.console.defaultUpstream",
                                        ),
                                ],
                            ].map(([key, value]) => (
                                <div key={key}>
                                    <dt className="text-ink-muted">
                                        {t(
                                            `admin.servicesHub.console.fields.${key}`,
                                        )}
                                    </dt>
                                    <dd className="mt-1 break-words text-ink">
                                        {value}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                )}
            </Drawer>
            {/* Routes Explorer Drawer */}
            <Drawer
                isOpen={Boolean(routesDrawerService)}
                onClose={() => setRoutesDrawerService(null)}
                title={
                    routesDrawerService
                        ? t("admin.servicesHub.routesModalTitle", {
                              service: t(
                                  `admin.servicesHub.serviceNames.${routesDrawerService.name}`,
                              ),
                          })
                        : ""
                }
                description={routesDrawerService?.workerName}
                width="max-w-xl"
                footer={
                    <Button
                        variant="outline"
                        onClick={() => setRoutesDrawerService(null)}
                    >
                        {t("admin.servicesHub.close")}
                    </Button>
                }
            >
                <div className="space-y-4">
                    <div className="relative">
                        <Search
                            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint"
                            aria-hidden="true"
                        />
                        <input
                            type="text"
                            value={routeFilter}
                            onChange={(e) => setRouteFilter(e.target.value)}
                            placeholder={t(
                                "admin.servicesHub.routeSearchPlaceholder",
                            )}
                            aria-label={t(
                                "admin.servicesHub.routeSearchPlaceholder",
                            )}
                            className={`${formInputSmCls} pl-8`}
                        />
                    </div>
                    <div className="divide-y divide-border-subtle overflow-hidden rounded-card border border-border">
                        {modalRoutes.map((route) => (
                            <div
                                key={`${route.method}:${route.path}`}
                                className="flex items-center gap-3 px-3.5 py-2.5 text-caption transition-colors hover:bg-surface-hover"
                            >
                                <span className="w-16 shrink-0 rounded-md bg-surface-muted px-2 py-0.5 text-center font-mono text-micro font-semibold text-ink">
                                    {route.method}
                                </span>
                                <span className="break-all font-mono text-ink-secondary">
                                    {route.path}
                                </span>
                            </div>
                        ))}
                        {modalRoutes.length === 0 && (
                            <div className="p-6 text-center text-caption text-ink-muted">
                                {t("admin.servicesHub.noMatchingRoutes")}
                            </div>
                        )}
                    </div>
                </div>
            </Drawer>

            {/* Traffic Governance Drawer */}
            <Drawer
                isOpen={Boolean(govTarget)}
                onClose={() => !govSaving && setGovTarget(null)}
                title={
                    govTarget
                        ? t("admin.servicesHub.governanceModalTitle", {
                              service: t(
                                  `admin.servicesHub.serviceNames.${govTarget.name}`,
                              ),
                          })
                        : ""
                }
                description={govTarget?.workerName}
                width="max-w-lg"
                footer={
                    <>
                        <Button
                            type="button"
                            variant="ghost"
                            disabled={govSaving}
                            onClick={() => setGovTarget(null)}
                        >
                            {t("admin.servicesHub.cancel")}
                        </Button>
                        <Button
                            type="submit"
                            form="service-governance-form"
                            loading={govSaving}
                        >
                            {t("admin.servicesHub.saveGovernance")}
                        </Button>
                    </>
                }
            >
                <form
                    id="service-governance-form"
                    onSubmit={saveGovernance}
                    className="space-y-5"
                >
                    <FormField
                        label={t("admin.servicesHub.maintenanceModeLabel")}
                        hint={t("admin.servicesHub.maintenanceModeHint")}
                    >
                        <CustomSelect
                            value={govMaintenance ? "true" : "false"}
                            disabled={govSaving}
                            onChange={(val) =>
                                setGovMaintenance(val === "true")
                            }
                            options={[
                                {
                                    value: "false",
                                    label: t("admin.servicesHub.normalTraffic"),
                                },
                                {
                                    value: "true",
                                    label: t(
                                        "admin.servicesHub.maintenanceTraffic",
                                    ),
                                },
                            ]}
                        />
                    </FormField>

                    <FormField
                        label={t("admin.servicesHub.maintenanceMessageLabel")}
                        htmlFor="gov-maintenance-msg"
                        hint={t("admin.servicesHub.maintenanceMessageHint")}
                    >
                        <input
                            id="gov-maintenance-msg"
                            type="text"
                            maxLength={200}
                            disabled={govSaving}
                            value={govMessage}
                            onChange={(e) => setGovMessage(e.target.value)}
                            placeholder={t(
                                "admin.servicesHub.maintenanceMessagePlaceholder",
                            )}
                            className={formInputCls}
                        />
                    </FormField>

                    <FormField
                        label={t("admin.servicesHub.upstreamOverrideLabel")}
                        htmlFor="gov-upstream-url"
                        hint={t("admin.servicesHub.upstreamOverrideHint")}
                    >
                        <input
                            id="gov-upstream-url"
                            type="text"
                            maxLength={255}
                            disabled={govSaving}
                            value={govUpstreamUrl}
                            onChange={(e) => setGovUpstreamUrl(e.target.value)}
                            placeholder="https://custom-worker.example.com"
                            className={formInputCls}
                        />
                    </FormField>

                    {govError && (
                        <div
                            role="alert"
                            className="rounded-control border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-caption text-danger-fg"
                        >
                            {govError}
                        </div>
                    )}
                </form>
            </Drawer>
        </div>
    );
}
