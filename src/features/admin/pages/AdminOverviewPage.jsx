import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import { adminService } from "../services/adminService";
import { useAdminResource } from "../hooks/useAdminResource";
import {
    AdminTabs,
    OperationsHeader,
    PeriodSelect,
    Metric,
    LoadError,
    TrendChart,
} from "../components/OperationsUI";

const loadOverview = async (params, config) => {
    const owners = ["overview", "agent", "payment", "content"];
    const results = await Promise.allSettled(
        owners.map((owner) => adminService.operations(owner, params, config)),
    );
    if (config.signal.aborted) throw new Error("cancelled");
    return Object.fromEntries(
        results.map((result, index) => [
            owners[index],
            result.status === "fulfilled" ? result.value : null,
        ]),
    );
};

export default function AdminOverviewPage() {
    const { t, i18n } = useTranslation();
    const [days, setDays] = useState(30);
    const [activeTrend, setActiveTrend] = useState("registrations");
    const params = useMemo(() => ({ days }), [days]);
    const { data, loading, error, reload } = useAdminResource(
        loadOverview,
        params,
    );
    if (!data && loading) return <PageSkeleton variant="dashboard" />;
    const core = data?.overview,
        agent = data?.agent,
        payment = data?.payment,
        content = data?.content;
    const dates = Array.from({ length: days }, (_, index) =>
        new Date(
            new Date(
                core?.start ||
                    agent?.start ||
                    new Date().toISOString().slice(0, 10),
            ).getTime() +
                index * 86400000,
        )
            .toISOString()
            .slice(0, 10),
    );
    const rows = dates.map((day) => ({
        day,
        ...core?.registrations?.find((row) => row.day === day),
        ...core?.usage?.find((row) => row.day === day),
        ...agent?.trend?.find((row) => row.day === day),
    }));

    const trendTabs = [
        {
            value: "registrations",
            label: t("admin.ops.registrationTrend"),
            field: "registrations",
            points: false,
            ready: Boolean(core),
        },
        {
            value: "consumption",
            label: t("admin.ops.consumptionTrend"),
            field: "consumedMilli",
            points: true,
            ready: Boolean(core),
        },
        {
            value: "activity",
            label: t("admin.ops.activityTrend"),
            field: "activeUsers",
            points: false,
            ready: Boolean(agent),
        },
    ];
    const currentTrend =
        trendTabs.find((tab) => tab.value === activeTrend) || trendTabs[0];

    const kpis = [
        ["totalUsers", core?.totalUsers, "users"],
        ["newUsers", core?.newUsers, "users"],
        ["activeUsers", agent?.summary?.activeUsers, "tasks?owner=agent"],
        ["subscribers", core?.subscribers, "users"],
        ["calls", core?.calls, "usage"],
        ["consumedMilli", core?.consumedMilli, "usage", "points"],
        ["paidCents", payment?.summary?.paidCents, "orders"],
        ["failedTasks", content?.summary?.failed, "tasks"],
    ];

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col">
            <OperationsHeader
                title={t("admin.ops.overview")}
                description={t("admin.ops.overviewHint")}
                reload={reload}
                loading={loading}
            >
                <PeriodSelect days={days} onChange={setDays} />
            </OperationsHeader>
            <div
                className="min-h-0 flex-1 overflow-y-auto"
                aria-busy={loading}
            >
                {error && (
                    <div className="border-b border-border-subtle p-4 sm:px-6">
                        <LoadError reload={reload} />
                    </div>
                )}

                {/* Row 1: Flush 4x2 KPI Strip — zero outer box frames */}
                <section className="grid grid-cols-1 border-b border-border-subtle bg-canvas sm:grid-cols-2 xl:grid-cols-4">
                    {kpis.map(([key, value, to, format], index) => (
                        <div
                            key={key}
                            className={`border-border-subtle ${
                                index >= 1 ? "border-t" : ""
                            } ${index < 2 ? "sm:border-t-0" : ""} ${
                                index < 4 ? "xl:border-t-0" : ""
                            } ${index % 2 === 1 ? "sm:border-l" : ""} ${
                                index % 4 !== 0
                                    ? "xl:border-l"
                                    : "xl:border-l-0"
                            }`}
                        >
                            <Metric
                                borderless
                                label={t(`admin.ops.${key}`)}
                                value={value}
                                format={format}
                                hint={t(`admin.ops.${key}Hint`)}
                                to={
                                    <Link
                                        className="mt-2 inline-flex items-center text-micro font-medium text-ink-muted transition-colors hover:text-ink hover:underline underline-offset-4"
                                        to={`/admin/${to}`}
                                    >
                                        {t("admin.ops.details")} →
                                    </Link>
                                }
                            />
                        </div>
                    ))}
                </section>

                {/* Row 2: Unified Interactive Master Chart (8 cols) + Service & Features Rail (4 cols) */}
                <section className="grid border-b border-border-subtle xl:grid-cols-12">
                    <div className="min-w-0 xl:col-span-8">
                        {currentTrend.ready ? (
                            <TrendChart
                                borderless
                                title={currentTrend.label}
                                rows={rows}
                                field={currentTrend.field}
                                points={currentTrend.points}
                                headerExtra={
                                    <AdminTabs
                                        layoutId="overview-trend-tabs"
                                        value={activeTrend}
                                        onChange={setActiveTrend}
                                        tabs={trendTabs}
                                    />
                                }
                            />
                        ) : (
                            <div className="space-y-4 p-4 sm:p-6">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="text-title text-ink">
                                        {currentTrend.label}
                                    </div>
                                    <AdminTabs
                                        layoutId="overview-trend-tabs"
                                        value={activeTrend}
                                        onChange={setActiveTrend}
                                        tabs={trendTabs}
                                    />
                                </div>
                                <LoadError reload={reload} />
                            </div>
                        )}
                    </div>

                    <div className="flex flex-col divide-y divide-border-subtle border-t border-border-subtle xl:col-span-4 xl:border-l xl:border-t-0">
                        <div className="p-4 sm:p-6">
                            <div className="flex items-center justify-between gap-2">
                                <div className="text-caption font-semibold text-ink">
                                    {t("admin.ops.serviceStatus")}
                                </div>
                                <Link
                                    to="/admin/services"
                                    className="text-micro font-medium text-ink-muted transition-colors hover:text-ink hover:underline underline-offset-4"
                                >
                                    {t("admin.servicesHub.openFromOverview")} →
                                </Link>
                            </div>
                            <div className="mt-1 text-micro text-ink-faint">
                                {t("admin.ops.serviceStatusHint")}
                            </div>
                            <div className="mt-3.5 divide-y divide-border-subtle">
                                {["overview", "agent", "payment", "content"].map(
                                    (owner) => (
                                        <div
                                            key={owner}
                                            className="flex items-center justify-between gap-3 py-2 text-caption first:pt-0 last:pb-0"
                                        >
                                            <span className="text-ink-secondary">
                                                {t(`admin.ops.owner.${owner}`)}
                                            </span>
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-micro font-medium ${data?.[owner] ? "bg-success-soft text-success-fg" : "bg-danger-soft text-danger-fg"}`}
                                            >
                                                {t(
                                                    data?.[owner]
                                                        ? "admin.ops.available"
                                                        : "admin.ops.unavailable",
                                                )}
                                            </span>
                                        </div>
                                    ),
                                )}
                            </div>
                            <div className="mt-3 text-micro text-ink-faint">
                                {t("admin.ops.missingMetrics")}
                            </div>
                        </div>

                        <div className="p-4 sm:p-6">
                            <div className="text-caption font-semibold text-ink">
                                {t("admin.ops.features")}
                            </div>
                            <div className="mt-3 divide-y divide-border-subtle">
                                {core?.features?.map((row) => (
                                    <div
                                        key={row.feature}
                                        className="flex items-center justify-between gap-3 py-2 text-caption first:pt-0 last:pb-0"
                                    >
                                        <span className="truncate font-mono text-micro text-ink-secondary">
                                            {row.feature}
                                        </span>
                                        <span className="shrink-0 tabular-nums text-ink-muted">
                                            {t("admin.ops.featureUsage", {
                                                count: row.calls,
                                                points: new Intl.NumberFormat(
                                                    i18n.language,
                                                    {
                                                        maximumFractionDigits: 3,
                                                    },
                                                ).format(
                                                    row.consumedMilli / 1000,
                                                ),
                                            })}
                                        </span>
                                    </div>
                                ))}
                                {!core?.features?.length && (
                                    <div className="py-2 text-caption text-ink-muted">
                                        {t(
                                            core
                                                ? "admin.ops.empty"
                                                : "admin.ops.unavailable",
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </section>

                {/* Row 3: Flush Recent Users Directory */}
                <section className="p-4 sm:p-6">
                    <div className="flex items-center justify-between gap-2">
                        <div className="text-caption font-semibold text-ink">
                            {t("admin.ops.latestUsers")}
                        </div>
                        <Link
                            to="/admin/users"
                            className="text-micro font-medium text-ink-muted transition-colors hover:text-ink hover:underline underline-offset-4"
                        >
                            {t("admin.ops.details")} →
                        </Link>
                    </div>
                    {core?.latestUsers?.length ? (
                        <div className="mt-3 grid divide-y divide-border-subtle border-t border-border-subtle md:grid-cols-2 md:gap-x-8 md:divide-y-0">
                            {core.latestUsers.map((user) => (
                                <Link
                                    key={user.id}
                                    to={`/admin/users/${user.id}`}
                                    className="flex items-center justify-between gap-3 border-b border-border-subtle py-2.5 text-caption text-ink transition-colors duration-150 hover:bg-surface-hover/50 md:px-2"
                                >
                                    <span className="truncate font-medium">
                                        {user.nickname || user.username}
                                    </span>
                                    <span className="shrink-0 text-micro tabular-nums text-ink-muted">
                                        {new Date(
                                            user.createdAt,
                                        ).toLocaleDateString(i18n.language)}
                                    </span>
                                </Link>
                            ))}
                        </div>
                    ) : (
                        <div className="mt-2 text-caption text-ink-muted">
                            {t(
                                core
                                    ? "admin.ops.empty"
                                    : "admin.ops.unavailable",
                            )}
                        </div>
                    )}

                    <div className="mt-5 text-micro text-ink-faint">
                        {t("admin.ops.utcHint")} ·{" "}
                        {t("admin.ops.generatedAt", {
                            time: core?.generatedAt
                                ? new Date(core.generatedAt).toLocaleString(
                                      i18n.language,
                                  )
                                : t("admin.ops.unavailable"),
                        })}
                    </div>
                </section>
            </div>
        </div>
    );
}
