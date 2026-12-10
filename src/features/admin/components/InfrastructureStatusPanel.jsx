import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Cloud,
    Cpu,
    Database,
    HardDrive,
    Layers,
    Server,
    Zap,
} from "lucide-react";
import CloudflareAccountsPanel from "./CloudflareAccountsPanel";

function metricBarColor(percent) {
    if (percent == null) return "bg-ink-faint";
    if (percent >= 85) return "bg-danger";
    if (percent >= 70) return "bg-warning";
    return "bg-success";
}

function badgeStyle(status) {
    if (status === "ready" || status === "ok" || status === "external_managed") {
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
    if (
        status === "unavailable" ||
        status === "unconfigured" ||
        status === "offline"
    ) {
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

function extractUrlHost(rawUrl) {
    if (!rawUrl) return null;
    try {
        return new URL(rawUrl).host || null;
    } catch {
        return null;
    }
}

function summarizeStatuses(statuses) {
    if (statuses.length === 0) return "unknown";
    if (statuses.every((s) => s === "ready")) return "ready";
    if (statuses.every((s) => s === "unconfigured")) return "unconfigured";
    if (statuses.some((s) => s === "ready")) return "degraded";
    if (statuses.some((s) => s === "maintenance")) return "maintenance";
    if (statuses.some((s) => s === "degraded")) return "degraded";
    return "unavailable";
}

function normalizeInfrastructure(topology, services, standaloneRegistered) {
    const rawInfra = topology?.infrastructure;

    const serverMap = new Map();
    const baseServers = Array.isArray(rawInfra?.servers)
        ? rawInfra.servers
        : [];

    for (const srv of baseServers) {
        serverMap.set(srv.id, {
            ...srv,
            regions: Array.isArray(srv.regions) ? [...srv.regions] : [],
            services: Array.isArray(srv.services) ? [...srv.services] : [],
            databases: Array.isArray(srv.databases) ? [...srv.databases] : [],
            hostMetrics: srv.hostMetrics || null,
        });
    }

    // Fallback derivation when topology response does not include infrastructure yet
    if (baseServers.length === 0 && services.length > 0) {
        const primaryServices = [];
        const primaryDatabases = [];
        for (const svc of services) {
            if (svc.registered) continue;
            if (svc.kind === "gateway" || svc.kind === "worker") {
                primaryServices.push({
                    name: svc.name,
                    workerName: svc.workerName,
                    kind: svc.kind,
                    status: svc.health?.status || "unknown",
                    latencyMs: svc.health?.latencyMs ?? null,
                });
                if (svc.hasDatabase) {
                    primaryDatabases.push({
                        id: `db:${svc.name}`,
                        name: svc.databaseName || svc.name,
                        engine: "Cloudflare D1",
                        ownerService: svc.name,
                        status: svc.health?.database || "unknown",
                        appliedMigrations: svc.health?.appliedMigrations ?? null,
                    });
                }
            }
        }
        if (primaryServices.length > 0) {
            serverMap.set("cloudflare:primary", {
                id: "cloudflare:primary",
                kind: "cloudflare_primary",
                provider: "cloudflare",
                host: null,
                transport: "service_binding",
                regions: [],
                status: summarizeStatuses(
                    primaryServices.map((item) => item.status),
                ),
                serviceCount: primaryServices.length,
                readyServiceCount: primaryServices.filter(
                    (item) => item.status === "ready",
                ).length,
                databaseCount: primaryDatabases.length,
                avgLatencyMs: null,
                services: primaryServices,
                databases: primaryDatabases,
                hostMetrics: null,
            });
        }
    }

    // Merge manually registered standalone services by their healthUrl host
    for (const row of standaloneRegistered || []) {
        const host = extractUrlHost(row.healthUrl);
        const key = host ? `server:${host.toLowerCase()}` : `registry:${row.id}`;
        const existing = serverMap.get(key);
        const entry = {
            name: `registry:${row.id}`,
            workerName: row.name,
            kind: "registered",
            status: row.status || "unknown",
            latencyMs: row.latencyMs ?? null,
        };
        if (existing) {
            if (!existing.services.some((s) => s.name === entry.name)) {
                existing.services.push(entry);
                existing.serviceCount = existing.services.length;
                existing.readyServiceCount = existing.services.filter(
                    (s) => s.status === "ready",
                ).length;
                existing.status = summarizeStatuses(
                    existing.services.map((s) => s.status),
                );
            }
        } else {
            const lowerHost = (host || "").toLowerCase();
            const provider = lowerHost.endsWith(".workers.dev")
                ? "cloudflare"
                : lowerHost.endsWith(".aliyuncs.com")
                  ? "aliyun"
                  : lowerHost.startsWith("localhost") ||
                      lowerHost.startsWith("127.0.0.1")
                    ? "local"
                    : "external_server";
            serverMap.set(key, {
                id: key,
                kind: provider === "local" ? "local" : "external_server",
                provider,
                host,
                transport: "https",
                regions: [],
                status: entry.status,
                serviceCount: 1,
                readyServiceCount: entry.status === "ready" ? 1 : 0,
                avgLatencyMs: entry.latencyMs,
                services: [entry],
            });
        }
    }

    const databases = Array.isArray(rawInfra?.databases)
        ? rawInfra.databases
        : services
              .filter((svc) => svc.hasDatabase && !svc.registered)
              .map((svc) => ({
                  id: `db:${svc.name}`,
                  name: svc.databaseName || svc.name,
                  engine:
                      svc.kind === "external"
                          ? svc.databaseName || "SQLite"
                          : "Cloudflare D1",
                  ownerService: svc.name,
                  status: svc.health?.database || "unknown",
                  appliedMigrations: svc.health?.appliedMigrations ?? null,
                  latencyMs: svc.health?.latencyMs ?? null,
              }));

    const redis = Array.isArray(rawInfra?.redis)
        ? rawInfra.redis
        : services
              .filter((svc) => svc.health?.redis)
              .map((svc) => ({
                  id: `redis:${svc.name}`,
                  ownerService: svc.name,
                  provider: svc.health.redis.provider || "none",
                  endpointHost: svc.health.redis.endpointHost || null,
                  status: svc.health.redis.status || "unknown",
                  latencyMs: svc.health.redis.latencyMs ?? null,
                  checkedAt: svc.health.redis.checkedAt || null,
                  usage: Array.isArray(svc.health.redis.usage)
                      ? svc.health.redis.usage
                      : [],
              }));

    return {
        servers: [...serverMap.values()],
        databases,
        redis,
    };
}

export default function InfrastructureStatusPanel({
    topology,
    services,
    standaloneRegistered,
    onSelectService,
    formatNumber,
}) {
    const { t, i18n } = useTranslation();
    const [category, setCategory] = useState("all");

    const { servers, databases, redis } = useMemo(
        () =>
            normalizeInfrastructure(topology, services, standaloneRegistered),
        [topology, services, standaloneRegistered],
    );

    const readyServers = servers.filter((s) => s.status === "ready").length;
    const readyServices = services.filter(
        (s) => s.health?.status === "ready",
    ).length;
    const readyDatabases = databases.filter((d) => d.status === "ok").length;
    const readyRedis = redis.filter((r) => r.status === "ready").length;

    const categoryCards = [
        {
            key: "servers",
            icon: Cloud,
            label: t("admin.servicesHub.infra.categories.servers"),
            ready: readyServers,
            total: servers.length,
        },
        {
            key: "services",
            icon: Layers,
            label: t("admin.servicesHub.infra.categories.services"),
            ready: readyServices,
            total: services.length,
        },
        {
            key: "databases",
            icon: Database,
            label: t("admin.servicesHub.infra.categories.databases"),
            ready: readyDatabases,
            total: databases.length,
        },
        {
            key: "redis",
            icon: Zap,
            label: t("admin.servicesHub.infra.categories.redis"),
            ready: readyRedis,
            total: redis.length,
        },
    ];

    const statusLabel = (status) => {
        if (status === "ok") {
            return t("admin.servicesHub.infra.statusOk");
        }
        const prefix = ["offline", "paused", "disabled"].includes(status)
            ? "admin.serviceRegistry.statuses"
            : "admin.servicesHub.status";
        return t(`${prefix}.${status}`, { defaultValue: status });
    };

    const serverTitle = (srv) => {
        if (srv.kind === "cloudflare_primary") {
            return t("admin.servicesHub.infra.serverTitles.cloudflarePrimary");
        }
        if (srv.kind === "cloudflare_account") {
            return t("admin.servicesHub.infra.serverTitles.cloudflareAccount", {
                host: srv.host || "—",
            });
        }
        if (srv.kind === "local") {
            return t("admin.servicesHub.infra.serverTitles.local", {
                host: srv.host || "localhost",
            });
        }
        if (srv.kind === "unconfigured") {
            return t("admin.servicesHub.infra.serverTitles.unconfigured");
        }
        return srv.host || srv.id;
    };

    const serviceDisplayName = (name, fallback) => {
        if (name.startsWith("registry:")) return fallback || name;
        return t(`admin.servicesHub.serviceNames.${name}`, {
            defaultValue: fallback || name,
        });
    };

    return (
        <div className="space-y-6">
            {/* 4-Category Summary & Filter Strip */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {categoryCards.map((card) => {
                    const Icon = card.icon;
                    const active = category === card.key;
                    return (
                        <button
                            key={card.key}
                            type="button"
                            onClick={() =>
                                setCategory((prev) =>
                                    prev === card.key ? "all" : card.key,
                                )
                            }
                            aria-pressed={active}
                            className={`flex items-center justify-between rounded-card border p-4 text-left transition-all ${
                                active
                                    ? "border-brand bg-surface-elevated ring-1 ring-brand/30"
                                    : "border-border bg-surface-elevated hover:border-ink-faint"
                            }`}
                        >
                            <div className="min-w-0">
                                <div className="text-caption font-medium text-ink-muted">
                                    {card.label}
                                </div>
                                <div className="mt-1.5 flex items-baseline gap-1.5">
                                    <span className="text-title font-semibold tabular-nums text-ink">
                                        {card.ready}
                                    </span>
                                    <span className="text-caption text-ink-faint">
                                        / {card.total}
                                    </span>
                                </div>
                            </div>
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-ink-secondary">
                                <Icon className="h-5 w-5" aria-hidden="true" />
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* 0. Connected Cloudflare Accounts & Free-Tier Quota */}
            {(category === "all" || category === "servers") && (
                <CloudflareAccountsPanel
                    formatNumber={formatNumber}
                    servers={servers}
                />
            )}

            {/* 1. Servers / Cloud Accounts */}
            {(category === "all" || category === "servers") && (
                <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Server
                                className="h-4 w-4 text-ink-muted"
                                aria-hidden="true"
                            />
                            <h2 className="text-subtitle font-semibold text-ink">
                                {t("admin.servicesHub.infra.categories.servers")}
                            </h2>
                            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-micro font-medium text-ink-muted">
                                {servers.length}
                            </span>
                        </div>
                        <p className="text-micro text-ink-faint">
                            {t("admin.servicesHub.infra.autoDiscoverHint")}
                        </p>
                    </div>
                    {servers.length === 0 ? (
                        <div className="rounded-card border border-border bg-surface-elevated p-6 text-center text-caption text-ink-muted">
                            {t("admin.servicesHub.infra.emptyServers")}
                        </div>
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2">
                            {servers.map((srv) => {
                                const badge = badgeStyle(srv.status);
                                return (
                                    <div
                                        key={srv.id}
                                        className="flex flex-col justify-between rounded-card border border-border bg-surface-elevated p-4 shadow-subtle"
                                    >
                                        <div>
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <div className="truncate text-body font-semibold text-ink">
                                                        {serverTitle(srv)}
                                                    </div>
                                                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-micro text-ink-muted">
                                                        <span className="rounded bg-surface-muted px-1.5 py-0.5 font-medium">
                                                            {t(
                                                                `admin.servicesHub.infra.providers.${srv.provider}`,
                                                                {
                                                                    defaultValue:
                                                                        srv.provider,
                                                                },
                                                            )}
                                                        </span>
                                                        <span>·</span>
                                                        <span>
                                                            {t(
                                                                `admin.servicesHub.infra.transports.${srv.transport}`,
                                                                {
                                                                    defaultValue:
                                                                        srv.transport,
                                                                },
                                                            )}
                                                        </span>
                                                        {srv.regions?.length >
                                                            0 && (
                                                            <>
                                                                <span>·</span>
                                                                <span>
                                                                    {srv.regions.join(
                                                                        ", ",
                                                                    )}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                                <span
                                                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-micro font-medium ${badge.pill}`}
                                                >
                                                    <span
                                                        className={`h-1.5 w-1.5 rounded-full ${badge.dot}`}
                                                    />
                                                    {statusLabel(srv.status)}
                                                </span>
                                            </div>

                                            <div className="mt-3 flex flex-wrap gap-1.5">
                                                {srv.services.map((item) => {
                                                    const itemBadge =
                                                        badgeStyle(item.status);
                                                    return (
                                                        <button
                                                            key={item.name}
                                                            type="button"
                                                            onClick={() =>
                                                                onSelectService?.(
                                                                    item.name,
                                                                )
                                                            }
                                                            className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-micro text-ink-secondary transition-colors hover:border-ink-faint hover:text-ink"
                                                        >
                                                            <span
                                                                className={`h-1.5 w-1.5 rounded-full ${itemBadge.dot}`}
                                                            />
                                                            <span>
                                                                {serviceDisplayName(
                                                                    item.name,
                                                                    item.workerName,
                                                                )}
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            {/* Attached D1 / SQLite Databases on this Server / Account */}
                                            {srv.databases?.length > 0 && (
                                                <div className="mt-3 rounded-lg bg-surface-muted/60 p-2.5">
                                                    <div className="mb-1.5 flex items-center gap-1.5 text-micro font-medium text-ink-muted">
                                                        <Database
                                                            className="h-3.5 w-3.5"
                                                            aria-hidden="true"
                                                        />
                                                        <span>
                                                            {t(
                                                                "admin.servicesHub.infra.attachedDatabases",
                                                                {
                                                                    count: srv
                                                                        .databases
                                                                        .length,
                                                                },
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {srv.databases.map(
                                                            (db) => {
                                                                const dbBadge =
                                                                    badgeStyle(
                                                                        db.status,
                                                                    );
                                                                return (
                                                                    <span
                                                                        key={
                                                                            db.id
                                                                        }
                                                                        className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-surface-elevated px-2 py-0.5 text-micro text-ink-secondary"
                                                                    >
                                                                        <span
                                                                            className={`h-1.5 w-1.5 rounded-full ${dbBadge.dot}`}
                                                                        />
                                                                        <span className="font-mono">
                                                                            {
                                                                                db.name
                                                                            }
                                                                        </span>
                                                                        <span className="text-ink-faint">
                                                                            (
                                                                            {
                                                                                db.engine
                                                                            }
                                                                            )
                                                                        </span>
                                                                    </span>
                                                                );
                                                            },
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Host CPU / Memory / Disk Metrics (for external cloud servers) */}
                                            {srv.hostMetrics && (
                                                <div className="mt-3 space-y-2 rounded-lg border border-border-subtle bg-surface p-2.5">
                                                    <div className="flex items-center justify-between text-micro font-medium text-ink-muted">
                                                        <span className="inline-flex items-center gap-1.5">
                                                            <Cpu
                                                                className="h-3.5 w-3.5"
                                                                aria-hidden="true"
                                                            />
                                                            {t(
                                                                "admin.servicesHub.infra.hostMetrics.title",
                                                            )}
                                                        </span>
                                                        {srv.hostMetrics
                                                            .cpuCores !=
                                                            null && (
                                                            <span className="font-mono text-ink-faint">
                                                                {t(
                                                                    "admin.servicesHub.infra.hostMetrics.coresLoad",
                                                                    {
                                                                        cores: srv
                                                                            .hostMetrics
                                                                            .cpuCores,
                                                                        load:
                                                                            srv
                                                                                .hostMetrics
                                                                                .load1m ??
                                                                            "—",
                                                                    },
                                                                )}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="grid gap-2 sm:grid-cols-3">
                                                        {[
                                                            {
                                                                key: "cpu",
                                                                label: t(
                                                                    "admin.servicesHub.infra.hostMetrics.cpu",
                                                                ),
                                                                percent:
                                                                    srv
                                                                        .hostMetrics
                                                                        .cpuPercent,
                                                                detail:
                                                                    srv
                                                                        .hostMetrics
                                                                        .cpuPercent !=
                                                                    null
                                                                        ? `${formatNumber(srv.hostMetrics.cpuPercent)}%`
                                                                        : "—",
                                                            },
                                                            {
                                                                key: "memory",
                                                                label: t(
                                                                    "admin.servicesHub.infra.hostMetrics.memory",
                                                                ),
                                                                percent:
                                                                    srv
                                                                        .hostMetrics
                                                                        .memoryPercent,
                                                                detail:
                                                                    srv
                                                                        .hostMetrics
                                                                        .memoryPercent !=
                                                                    null
                                                                        ? `${formatNumber(srv.hostMetrics.memoryPercent)}% (${formatNumber(srv.hostMetrics.memoryUsedMb)}/${formatNumber(srv.hostMetrics.memoryTotalMb)} MB)`
                                                                        : "—",
                                                            },
                                                            {
                                                                key: "disk",
                                                                label: t(
                                                                    "admin.servicesHub.infra.hostMetrics.disk",
                                                                ),
                                                                percent:
                                                                    srv
                                                                        .hostMetrics
                                                                        .diskPercent,
                                                                detail:
                                                                    srv
                                                                        .hostMetrics
                                                                        .diskPercent !=
                                                                    null
                                                                        ? `${formatNumber(srv.hostMetrics.diskPercent)}% (${formatNumber(srv.hostMetrics.diskUsedGb)}/${formatNumber(srv.hostMetrics.diskTotalGb)} GB)`
                                                                        : "—",
                                                            },
                                                        ].map((metric) => (
                                                            <div
                                                                key={metric.key}
                                                                className="space-y-1"
                                                            >
                                                                <div className="flex items-center justify-between gap-1 text-micro">
                                                                    <span className="text-ink-muted">
                                                                        {
                                                                            metric.label
                                                                        }
                                                                    </span>
                                                                    <span className="truncate font-mono text-ink-secondary">
                                                                        {
                                                                            metric.detail
                                                                        }
                                                                    </span>
                                                                </div>
                                                                <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                                                                    <div
                                                                        className={`h-full rounded-full transition-all ${metricBarColor(metric.percent)}`}
                                                                        style={{
                                                                            width: `${Math.max(0, Math.min(100, metric.percent ?? 0))}%`,
                                                                        }}
                                                                    />
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-2.5 text-micro text-ink-faint">
                                            <span>
                                                {t(
                                                    "admin.servicesHub.infra.serverReadyCount",
                                                    {
                                                        ready: srv.readyServiceCount,
                                                        total: srv.serviceCount,
                                                    },
                                                )}
                                            </span>
                                            <span>
                                                {srv.avgLatencyMs != null
                                                    ? `${formatNumber(srv.avgLatencyMs)} ms`
                                                    : "—"}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            )}

            {/* 2. Databases */}
            {(category === "all" || category === "databases") && (
                <section className="space-y-3">
                    <div className="flex items-center gap-2">
                        <Database
                            className="h-4 w-4 text-ink-muted"
                            aria-hidden="true"
                        />
                        <h2 className="text-subtitle font-semibold text-ink">
                            {t("admin.servicesHub.infra.categories.databases")}
                        </h2>
                        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-micro font-medium text-ink-muted">
                            {databases.length}
                        </span>
                    </div>
                    {databases.length === 0 ? (
                        <div className="rounded-card border border-border bg-surface-elevated p-6 text-center text-caption text-ink-muted">
                            {t("admin.servicesHub.infra.emptyDatabases")}
                        </div>
                    ) : (
                        <div className="overflow-hidden rounded-card border border-border bg-surface-elevated shadow-subtle">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-caption">
                                    <thead className="bg-surface-muted text-micro text-ink-muted">
                                        <tr>
                                            <th className="px-4 py-2.5 font-medium">
                                                {t(
                                                    "admin.servicesHub.infra.columns.database",
                                                )}
                                            </th>
                                            <th className="px-4 py-2.5 font-medium">
                                                {t(
                                                    "admin.servicesHub.infra.columns.engine",
                                                )}
                                            </th>
                                            <th className="px-4 py-2.5 font-medium">
                                                {t(
                                                    "admin.servicesHub.infra.columns.ownerService",
                                                )}
                                            </th>
                                            <th className="px-4 py-2.5 font-medium">
                                                {t(
                                                    "admin.servicesHub.infra.columns.migrations",
                                                )}
                                            </th>
                                            <th className="px-4 py-2.5 font-medium">
                                                {t(
                                                    "admin.servicesHub.infra.columns.status",
                                                )}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border-subtle">
                                        {databases.map((db) => {
                                            const badge = badgeStyle(db.status);
                                            return (
                                                <tr key={db.id}>
                                                    <td className="px-4 py-3 font-medium text-ink">
                                                        {db.name}
                                                    </td>
                                                    <td className="px-4 py-3 text-ink-secondary">
                                                        {db.engine}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <button
                                                            type="button"
                                                            className="text-ink hover:underline"
                                                            onClick={() =>
                                                                onSelectService?.(
                                                                    db.ownerService,
                                                                )
                                                            }
                                                        >
                                                            {serviceDisplayName(
                                                                db.ownerService,
                                                            )}
                                                        </button>
                                                    </td>
                                                    <td className="px-4 py-3 tabular-nums text-ink-secondary">
                                                        {db.appliedMigrations !=
                                                        null
                                                            ? db.appliedMigrations
                                                            : "—"}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-micro font-medium ${badge.pill}`}
                                                        >
                                                            <span
                                                                className={`h-1.5 w-1.5 rounded-full ${badge.dot}`}
                                                            />
                                                            {statusLabel(
                                                                db.status,
                                                            )}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </section>
            )}

            {/* 3. Redis */}
            {(category === "all" || category === "redis") && (
                <section className="space-y-3">
                    <div className="flex items-center gap-2">
                        <Zap
                            className="h-4 w-4 text-ink-muted"
                            aria-hidden="true"
                        />
                        <h2 className="text-subtitle font-semibold text-ink">
                            {t("admin.servicesHub.infra.categories.redis")}
                        </h2>
                        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-micro font-medium text-ink-muted">
                            {redis.length}
                        </span>
                    </div>
                    {redis.length === 0 ? (
                        <div className="rounded-card border border-border bg-surface-elevated p-6 text-center text-caption text-ink-muted">
                            {t("admin.servicesHub.infra.emptyRedis")}
                        </div>
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2">
                            {redis.map((item) => {
                                const badge = badgeStyle(item.status);
                                return (
                                    <div
                                        key={item.id}
                                        className="rounded-card border border-border bg-surface-elevated p-4 shadow-subtle"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-body font-semibold text-ink">
                                                        {t(
                                                            `admin.servicesHub.infra.redisProviders.${item.provider}`,
                                                            {
                                                                defaultValue:
                                                                    item.provider,
                                                            },
                                                        )}
                                                    </span>
                                                    <span className="rounded bg-surface-muted px-1.5 py-0.5 text-micro text-ink-muted">
                                                        {serviceDisplayName(
                                                            item.ownerService,
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="mt-1 truncate font-mono text-micro text-ink-muted">
                                                    {item.endpointHost ||
                                                        t(
                                                            "admin.servicesHub.infra.unconfiguredEndpoint",
                                                        )}
                                                </div>
                                            </div>
                                            <span
                                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-micro font-medium ${badge.pill}`}
                                            >
                                                <span
                                                    className={`h-1.5 w-1.5 rounded-full ${badge.dot}`}
                                                />
                                                {statusLabel(item.status)}
                                            </span>
                                        </div>

                                        {item.usage?.length > 0 && (
                                            <div className="mt-3 flex flex-wrap gap-1.5">
                                                {item.usage.map((tag) => (
                                                    <span
                                                        key={tag}
                                                        className="rounded-md bg-surface-muted px-2 py-0.5 text-micro text-ink-secondary"
                                                    >
                                                        {t(
                                                            `admin.servicesHub.infra.redisUsage.${tag}`,
                                                            {
                                                                defaultValue:
                                                                    tag,
                                                            },
                                                        )}
                                                    </span>
                                                ))}
                                            </div>
                                        )}

                                        <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-2.5 text-micro text-ink-faint">
                                            <span>
                                                {t(
                                                    "admin.servicesHub.infra.checkedAt",
                                                    {
                                                        time: item.checkedAt
                                                            ? new Date(
                                                                  item.checkedAt,
                                                              ).toLocaleTimeString(
                                                                  i18n.language,
                                                              )
                                                            : "—",
                                                    },
                                                )}
                                            </span>
                                            <span>
                                                {item.latencyMs != null
                                                    ? `${formatNumber(item.latencyMs)} ms`
                                                    : "—"}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            )}

            {/* 4. Services Status Overview */}
            {(category === "all" || category === "services") && (
                <section className="space-y-3">
                    <div className="flex items-center gap-2">
                        <HardDrive
                            className="h-4 w-4 text-ink-muted"
                            aria-hidden="true"
                        />
                        <h2 className="text-subtitle font-semibold text-ink">
                            {t("admin.servicesHub.infra.categories.services")}
                        </h2>
                        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-micro font-medium text-ink-muted">
                            {services.length}
                        </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {services.map((svc) => {
                            const status = svc.health?.status || "unknown";
                            const badge = badgeStyle(status);
                            return (
                                <button
                                    key={svc.name}
                                    type="button"
                                    onClick={() => onSelectService?.(svc.name)}
                                    className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface-elevated p-3.5 text-left transition-colors hover:border-ink-faint"
                                >
                                    <div className="min-w-0">
                                        <div className="truncate text-body font-medium text-ink">
                                            {serviceDisplayName(
                                                svc.name,
                                                svc.registered?.name ||
                                                    svc.workerName,
                                            )}
                                        </div>
                                        <div className="mt-0.5 truncate text-micro text-ink-faint">
                                            {svc.workerName}
                                            {svc.health?.latencyMs != null
                                                ? ` · ${formatNumber(svc.health.latencyMs)} ms`
                                                : ""}
                                        </div>
                                    </div>
                                    <span
                                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-micro font-medium ${badge.pill}`}
                                    >
                                        <span
                                            className={`h-1.5 w-1.5 rounded-full ${badge.dot}`}
                                        />
                                        {statusLabel(status)}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}
        </div>
    );
}
