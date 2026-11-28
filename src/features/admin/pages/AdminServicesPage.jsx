import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { SlidersHorizontal, ShieldAlert, Route as RouteIcon } from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import FormField from "@shared/ui/forms/FormField";
import Modal from "@shared/ui/overlays/Modal";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import { formInputCls, formInputSmCls } from "@shared/ui/forms/formStyles";
import { useAdminResource } from "../hooks/useAdminResource";
import { adminService } from "../services/adminService";
import { OperationsHeader, Metric, LoadError } from "../components/OperationsUI";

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
        return "bg-success-soft text-success-fg";
    }
    if (status === "maintenance" || status === "degraded") {
        return "bg-warning-soft text-warning-fg";
    }
    if (status === "unavailable" || status === "unconfigured") {
        return "bg-danger-soft text-danger-fg";
    }
    return "bg-surface-muted text-ink-muted";
}

export default function AdminServicesPage() {
    const { t, i18n } = useTranslation();
    const [hours, setHours] = useState(24);
    const [routesModalService, setRoutesModalService] = useState(null);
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
        if (!routesModalService) return [];
        const all =
            traffic?.routesByService?.[routesModalService.name] ||
            routesModalService.sampleRoutes ||
            [];
        const q = routeFilter.trim().toLowerCase();
        if (!q) return all;
        return all.filter(
            (r) =>
                r.path.toLowerCase().includes(q) ||
                r.method.toLowerCase().includes(q),
        );
    }, [routesModalService, traffic, routeFilter]);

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

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
            <OperationsHeader
                title={t("admin.servicesHub.title")}
                description={t("admin.servicesHub.description")}
                reload={reload}
                loading={loading}
            >
                <div className="w-40">
                    <CustomSelect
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
                    <Button variant="secondary" size="sm" icon={SlidersHorizontal}>
                        {t("admin.servicesHub.openSharedConfig")}
                    </Button>
                </Link>
            </OperationsHeader>

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
                {error && <LoadError reload={reload} />}

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <Metric
                        label={t("admin.servicesHub.metrics.readyServices")}
                        value={summary?.readyServices}
                        hint={t("admin.servicesHub.metrics.readyServicesHint", {
                            total: summary?.totalServices ?? 0,
                            maintenance: summary?.maintenanceServices ?? 0,
                        })}
                    />
                    <Metric
                        label={t("admin.servicesHub.metrics.publicRoutes")}
                        value={summary?.publicRouteCount}
                        hint={t("admin.servicesHub.metrics.publicRoutesHint", {
                            sharedRev: summary?.sharedRevision ?? 0,
                        })}
                    />
                    <Metric
                        label={t("admin.servicesHub.metrics.totalRequests")}
                        value={trafficSummary?.totalRequests ?? 0}
                        hint={t("admin.servicesHub.metrics.totalRequestsHint", {
                            avgMs: formatNumber(trafficSummary?.avgLatencyMs ?? 0),
                        })}
                    />
                    <Metric
                        label={t("admin.servicesHub.metrics.errors5xx")}
                        value={trafficSummary?.status5xx ?? 0}
                        hint={t("admin.servicesHub.metrics.errors5xxHint", {
                            rate: formatNumber(
                                trafficSummary?.errorRatePercent ?? 0,
                            ),
                            status4xx: formatNumber(
                                trafficSummary?.status4xx ?? 0,
                            ),
                        })}
                    />
                </div>

                <section className="space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="text-title text-ink">
                            {t("admin.servicesHub.topologyTitle")}
                        </div>
                        <div className="text-caption text-ink-muted">
                            {t("admin.servicesHub.topologyHint")}
                        </div>
                    </div>

                    <div className="grid gap-4 xl:grid-cols-2">
                        {services.map((svc) => {
                            const status = svc.health?.status || "unknown";
                            const canGovern = svc.kind === "worker";
                            const svcTraffic = svc.traffic24h;
                            return (
                                <div
                                    key={svc.name}
                                    className="flex min-w-0 flex-col justify-between rounded-card border border-border bg-canvas p-5"
                                >
                                    <div className="space-y-3">
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-title text-ink">
                                                        {t(
                                                            `admin.servicesHub.serviceNames.${svc.name}`,
                                                        )}
                                                    </span>
                                                    <span
                                                        className={`inline-flex rounded-full px-2.5 py-0.5 text-micro font-medium ${statusBadgeCls(status)}`}
                                                    >
                                                        {t(
                                                            `admin.servicesHub.status.${status}`,
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="mt-1 text-micro text-ink-faint">
                                                    {svc.workerName}
                                                    {svc.health?.latencyMs !==
                                                        null &&
                                                        svc.health?.latencyMs !==
                                                            undefined &&
                                                        ` · ${formatNumber(svc.health.latencyMs)} ms`}
                                                    {svc.placementRegion &&
                                                        ` · ${svc.placementRegion}`}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="grid gap-2 rounded-control bg-surface p-3 text-caption sm:grid-cols-3">
                                            <div>
                                                <div className="text-micro text-ink-faint">
                                                    {t(
                                                        "admin.servicesHub.card.database",
                                                    )}
                                                </div>
                                                <div className="mt-0.5 text-ink-secondary">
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
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-micro text-ink-faint">
                                                    {t(
                                                        "admin.servicesHub.card.routesAndCron",
                                                    )}
                                                </div>
                                                <div className="mt-0.5 text-ink-secondary">
                                                    {t(
                                                        "admin.servicesHub.card.routesCount",
                                                        {
                                                            count: svc.publicRouteCount,
                                                        },
                                                    )}
                                                    {svc.crons?.length > 0 &&
                                                        ` · Cron (${svc.crons.length})`}
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-micro text-ink-faint">
                                                    {t(
                                                        "admin.servicesHub.card.traffic24h",
                                                    )}
                                                </div>
                                                <div className="mt-0.5 tabular-nums text-ink-secondary">
                                                    {svcTraffic
                                                        ? t(
                                                              "admin.servicesHub.card.trafficSummary",
                                                              {
                                                                  requests: formatNumber(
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
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-1.5 text-micro">
                                            {svc.inheritsSharedSettings && (
                                                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-ink-muted">
                                                    {t(
                                                        "admin.servicesHub.badges.sharedInherited",
                                                        {
                                                            rev:
                                                                svc.health
                                                                    ?.runtimeSettings
                                                                    ?.sharedRevision ??
                                                                0,
                                                        },
                                                    )}
                                                </span>
                                            )}
                                            {svc.health?.runtimeSettings && (
                                                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-ink-muted">
                                                    {t(
                                                        "admin.servicesHub.badges.configRevision",
                                                        {
                                                            rev:
                                                                svc.health
                                                                    .runtimeSettings
                                                                    .revision ?? 0,
                                                        },
                                                    )}
                                                </span>
                                            )}
                                            {svc.serviceBindings?.length > 0 && (
                                                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-ink-muted">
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
                                                <span className="rounded-full bg-info-soft px-2 py-0.5 text-info-fg">
                                                    {t(
                                                        "admin.servicesHub.badges.customUpstream",
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                                        {svc.supportsRuntimeSettings && (
                                            <Link
                                                to={`/admin/runtime-settings?owner=${encodeURIComponent(svc.name)}`}
                                            >
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    icon={SlidersHorizontal}
                                                >
                                                    {t(
                                                        "admin.servicesHub.actions.configure",
                                                    )}
                                                </Button>
                                            </Link>
                                        )}
                                        {svc.publicRouteCount > 0 &&
                                            svc.name !== "gateway" && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    icon={RouteIcon}
                                                    onClick={() => {
                                                        setRouteFilter("");
                                                        setRoutesModalService(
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
                                                    svc.governance?.maintenance
                                                        ? "danger"
                                                        : "ghost"
                                                }
                                                size="sm"
                                                icon={ShieldAlert}
                                                onClick={() =>
                                                    openGovernance(svc)
                                                }
                                            >
                                                {t(
                                                    "admin.servicesHub.actions.governance",
                                                )}
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className="rounded-card border border-border bg-canvas p-5">
                    <div className="text-title text-ink">
                        {t("admin.servicesHub.errorsTitle")}
                    </div>
                    <div className="mt-1 text-caption text-ink-muted">
                        {t("admin.servicesHub.errorsHint")}
                    </div>

                    {traffic?.recentErrors?.length ? (
                        <div className="mt-4 overflow-x-auto">
                            <table className="w-full min-w-[680px] text-left text-caption">
                                <thead className="border-b border-border text-micro text-ink-faint">
                                    <tr>
                                        <th className="pb-2 pr-4">
                                            {t(
                                                "admin.servicesHub.errorCols.time",
                                            )}
                                        </th>
                                        <th className="pb-2 pr-4">
                                            {t(
                                                "admin.servicesHub.errorCols.service",
                                            )}
                                        </th>
                                        <th className="pb-2 pr-4">
                                            {t(
                                                "admin.servicesHub.errorCols.route",
                                            )}
                                        </th>
                                        <th className="pb-2 pr-4">
                                            {t(
                                                "admin.servicesHub.errorCols.status",
                                            )}
                                        </th>
                                        <th className="pb-2 pr-4">
                                            {t(
                                                "admin.servicesHub.errorCols.latency",
                                            )}
                                        </th>
                                        <th className="pb-2">
                                            {t(
                                                "admin.servicesHub.errorCols.traceId",
                                            )}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border text-ink-secondary">
                                    {traffic.recentErrors.map((err) => (
                                        <tr key={err.id}>
                                            <td className="py-2.5 pr-4 whitespace-nowrap">
                                                {new Date(
                                                    err.occurredAt,
                                                ).toLocaleString(i18n.language)}
                                            </td>
                                            <td className="py-2.5 pr-4 whitespace-nowrap">
                                                {t(
                                                    `admin.servicesHub.serviceNames.${err.service}`,
                                                )}
                                            </td>
                                            <td className="py-2.5 pr-4 break-all">
                                                <span className="font-semibold text-ink">
                                                    {err.method}
                                                </span>{" "}
                                                {err.routePattern}
                                            </td>
                                            <td className="py-2.5 pr-4 whitespace-nowrap">
                                                <span className="inline-flex rounded-full bg-danger-soft px-2 py-0.5 text-micro text-danger-fg">
                                                    {err.status} ({err.reason})
                                                </span>
                                            </td>
                                            <td className="py-2.5 pr-4 tabular-nums whitespace-nowrap">
                                                {formatNumber(err.latencyMs)} ms
                                            </td>
                                            <td className="py-2.5 text-micro text-ink-faint break-all">
                                                {err.traceId}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="mt-4 rounded-control bg-surface p-4 text-caption text-ink-muted">
                            {t("admin.servicesHub.noErrors")}
                        </div>
                    )}
                </section>
            </div>

            <Modal
                isOpen={Boolean(routesModalService)}
                onClose={() => setRoutesModalService(null)}
                title={
                    routesModalService
                        ? t("admin.servicesHub.routesModalTitle", {
                              service: t(
                                  `admin.servicesHub.serviceNames.${routesModalService.name}`,
                              ),
                          })
                        : ""
                }
                width="680px"
                footer={
                    <Button
                        variant="secondary"
                        onClick={() => setRoutesModalService(null)}
                    >
                        {t("admin.servicesHub.close")}
                    </Button>
                }
            >
                <div className="space-y-3">
                    <input
                        type="text"
                        value={routeFilter}
                        onChange={(e) => setRouteFilter(e.target.value)}
                        placeholder={t("admin.servicesHub.routeSearchPlaceholder")}
                        aria-label={t("admin.servicesHub.routeSearchPlaceholder")}
                        className={formInputSmCls}
                    />
                    <div className="divide-y divide-border rounded-control border border-border">
                        {modalRoutes.map((route) => (
                            <div
                                key={`${route.method}:${route.path}`}
                                className="flex items-center gap-3 px-3 py-2 text-caption"
                            >
                                <span className="w-16 shrink-0 rounded bg-surface-muted px-2 py-0.5 text-center text-micro font-semibold text-ink">
                                    {route.method}
                                </span>
                                <span className="break-all text-ink-secondary">
                                    {route.path}
                                </span>
                            </div>
                        ))}
                        {modalRoutes.length === 0 && (
                            <div className="p-4 text-caption text-ink-muted">
                                {t("admin.servicesHub.noMatchingRoutes")}
                            </div>
                        )}
                    </div>
                </div>
            </Modal>

            <Modal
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
                width="540px"
                height="460px"
                footer={
                    <div className="flex justify-end gap-2">
                        <Button
                            type="button"
                            variant="secondary"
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
                    </div>
                }
            >
                <form
                    id="service-governance-form"
                    onSubmit={saveGovernance}
                    className="space-y-4"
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
                        <div role="alert" className="text-caption text-danger-fg">
                            {govError}
                        </div>
                    )}
                </form>
            </Modal>
        </div>
    );
}
