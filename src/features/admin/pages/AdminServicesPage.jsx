import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    SlidersHorizontal,
    ShieldAlert,
    Route as RouteIcon,
    Search,
    Server,
    Database,
    Activity,
} from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import FormField from "@shared/ui/forms/FormField";
import Drawer from "@shared/ui/overlays/Drawer";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import { formInputCls, formInputSmCls } from "@shared/ui/forms/formStyles";
import { useAdminResource } from "../hooks/useAdminResource";
import { adminService } from "../services/adminService";
import { OperationsHeader, LoadError } from "../components/OperationsUI";

const WINDOW_HOURS = [1, 6, 24, 168];

const loadServicesHub = async ({ hours }, config) => {
    const [topology, traffic] = await Promise.all([
        adminService.getServiceTopology(undefined, config),
        adminService.getServiceTraffic({ hours }, config).catch(() => null),
    ]);
    return { topology, traffic };
};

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

    if (!data && loading) return <LoadingSpinner fullScreen />;

    const services = topology?.services || [];
    const summary = topology?.summary;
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
            value: formatNumber(trafficSummary?.totalRequests ?? 0),
            hint: t("admin.servicesHub.metrics.totalRequestsHint", {
                avgMs: formatNumber(trafficSummary?.avgLatencyMs ?? 0),
            }),
            tone: "text-ink",
        },
        {
            key: "errors",
            label: t("admin.servicesHub.metrics.errors5xx"),
            value: formatNumber(trafficSummary?.status5xx ?? 0),
            hint: t("admin.servicesHub.metrics.errors5xxHint", {
                rate: formatNumber(trafficSummary?.errorRatePercent ?? 0),
                status4xx: formatNumber(trafficSummary?.status4xx ?? 0),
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
                <Link to="/admin/runtime-settings?owner=shared">
                    <Button
                        variant="outline"
                        size="sm"
                        icon={SlidersHorizontal}
                    >
                        {t("admin.servicesHub.openSharedConfig")}
                    </Button>
                </Link>
            </OperationsHeader>

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
                {error && <LoadError reload={reload} />}

                {/* Unified segmented KPI strip (replaces 4 detached boxy cards) */}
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

                {/* High-density interactive Service Matrix table (replaces 8 stacked cards) */}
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
                                        {t("admin.servicesHub.errorCols.service")}
                                    </th>
                                    <th className="px-4 py-2.5">
                                        {t("admin.servicesHub.errorCols.status")}
                                    </th>
                                    <th className="px-4 py-2.5">
                                        {t("admin.servicesHub.card.database")}
                                    </th>
                                    <th className="px-4 py-2.5">
                                        {t(
                                            "admin.servicesHub.card.routesAndCron",
                                        )}
                                    </th>
                                    <th className="px-4 py-2.5">
                                        {t("admin.servicesHub.card.traffic24h")}
                                    </th>
                                    <th className="py-2.5 pl-4 pr-5 text-right">
                                        {t("admin.configs.actions")}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border-subtle text-caption">
                                {services.map((svc) => {
                                    const status =
                                        svc.health?.status || "unknown";
                                    const badge = statusBadgeCls(status);
                                    const canGovern = svc.kind === "worker";
                                    const svcTraffic = svc.traffic24h;
                                    const workerMeta = [
                                        svc.workerName,
                                        svc.health?.latencyMs !== null &&
                                        svc.health?.latencyMs !== undefined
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
                                                <div className="font-semibold text-ink">
                                                    {t(
                                                        `admin.servicesHub.serviceNames.${svc.name}`,
                                                    )}
                                                </div>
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
                                                        ?.length > 0 && (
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
                                                        `admin.servicesHub.status.${status}`,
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
                                                            ? `${svc.health?.database === "ok" ? "D1 OK" : svc.health?.database || "—"}${
                                                                  svc.health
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
                                                {svc.crons?.length > 0 ? (
                                                    <div className="mt-0.5 text-micro text-ink-faint">
                                                        Cron ({svc.crons.length}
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
                                                    {svc.supportsRuntimeSettings && (
                                                        <Link
                                                            to={`/admin/runtime-settings?owner=${encodeURIComponent(svc.name)}`}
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
                                                    {svc.publicRouteCount > 0 &&
                                                        svc.name !==
                                                            "gateway" && (
                                                            <Button
                                                                variant="ghost"
                                                                size="xs"
                                                                icon={RouteIcon}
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
                                                                svc.governance
                                                                    ?.maintenance
                                                                    ? "dangerOutline"
                                                                    : "ghost"
                                                            }
                                                            size="xs"
                                                            icon={ShieldAlert}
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

                {/* Recent error traces panel */}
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
                                                ).toLocaleString(i18n.language)}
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
                                                    {err.status} ({err.reason})
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                                                {formatNumber(err.latencyMs)} ms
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
            </div>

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
                            onChange={(val) => setGovMaintenance(val === "true")}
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
