import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import { adminService } from "../services/adminService";
import { useAdminResource } from "../hooks/useAdminResource";
import {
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
    const params = useMemo(() => ({ days }), [days]);
    const { data, loading, error, reload } = useAdminResource(
        loadOverview,
        params,
    );
    if (!data && loading) return <LoadingSpinner fullScreen />;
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
                className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6"
                aria-busy={loading}
            >
                {error && <LoadError reload={reload} />}
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                        ["totalUsers", core?.totalUsers, "users"],
                        ["newUsers", core?.newUsers, "users"],
                        [
                            "activeUsers",
                            agent?.summary?.activeUsers,
                            "tasks?owner=agent",
                        ],
                        ["subscribers", core?.subscribers, "users"],
                        ["calls", core?.calls, "usage"],
                        [
                            "consumedMilli",
                            core?.consumedMilli,
                            "usage",
                            "points",
                        ],
                        ["paidCents", payment?.summary?.paidCents, "orders"],
                        ["failedTasks", content?.summary?.failed, "tasks"],
                    ].map(([key, value, to, format]) => (
                        <Metric
                            key={key}
                            label={t(`admin.ops.${key}`)}
                            value={value}
                            format={format}
                            hint={t(`admin.ops.${key}Hint`)}
                            to={
                                <Link
                                    className="mt-3 inline-block text-caption text-ink underline"
                                    to={`/admin/${to}`}
                                >
                                    {t("admin.ops.details")}
                                </Link>
                            }
                        />
                    ))}
                </div>
                <div className="grid gap-4 xl:grid-cols-2">
                    {core ? (
                        <TrendChart
                            title={t("admin.ops.registrationTrend")}
                            rows={rows}
                            field="registrations"
                        />
                    ) : (
                        <LoadError reload={reload} />
                    )}
                    {core ? (
                        <TrendChart
                            title={t("admin.ops.consumptionTrend")}
                            rows={rows}
                            field="consumedMilli"
                            points
                        />
                    ) : (
                        <LoadError reload={reload} />
                    )}
                    {agent ? (
                        <TrendChart
                            title={t("admin.ops.activityTrend")}
                            rows={rows}
                            field="activeUsers"
                        />
                    ) : (
                        <LoadError reload={reload} />
                    )}
                    <section className="rounded-card border border-border bg-canvas p-5">
                        <div className="text-title text-ink">
                            {t("admin.ops.serviceStatus")}
                        </div>
                        <div className="mt-1 text-caption text-ink-muted">
                            {t("admin.ops.serviceStatusHint")}
                        </div>
                        <div className="mt-4 space-y-3">
                            {["overview", "agent", "payment", "content"].map(
                                (owner) => (
                                    <div
                                        key={owner}
                                        className="flex items-center justify-between gap-3"
                                    >
                                        <span className="text-body text-ink-secondary">
                                            {t(`admin.ops.owner.${owner}`)}
                                        </span>
                                        <span
                                            className={`text-caption ${data?.[owner] ? "text-success-fg" : "text-danger-fg"}`}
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
                        <div className="mt-5 border-t border-border pt-4 text-caption text-ink-muted">
                            <div>{t("admin.ops.missingMetrics")}</div>
                            <Link
                                to="/admin/services"
                                className="mt-2 inline-block text-ink underline"
                            >
                                {t("admin.servicesHub.openFromOverview")}
                            </Link>
                        </div>
                    </section>
                </div>
                <div className="grid gap-4 xl:grid-cols-2">
                    <section className="rounded-card border border-border p-5">
                        <div className="text-title text-ink">
                            {t("admin.ops.latestUsers")}
                        </div>
                        <div className="mt-4 divide-y divide-border">
                            {core?.latestUsers?.map((user) => (
                                <Link
                                    key={user.id}
                                    to={`/admin/users/${user.id}`}
                                    className="flex items-center justify-between gap-3 py-3 text-body text-ink"
                                >
                                    <span className="truncate">
                                        {user.nickname || user.username}
                                    </span>
                                    <span className="shrink-0 text-caption text-ink-muted">
                                        {new Date(
                                            user.createdAt,
                                        ).toLocaleDateString(i18n.language)}
                                    </span>
                                </Link>
                            ))}
                            {!core?.latestUsers?.length && (
                                <div className="py-4 text-caption text-ink-muted">
                                    {t(
                                        core
                                            ? "admin.ops.empty"
                                            : "admin.ops.unavailable",
                                    )}
                                </div>
                            )}
                        </div>
                    </section>
                    <section className="rounded-card border border-border p-5">
                        <div className="text-title text-ink">
                            {t("admin.ops.features")}
                        </div>
                        <div className="mt-4 space-y-3">
                            {core?.features?.map((row) => (
                                <div
                                    key={row.feature}
                                    className="flex justify-between gap-3 text-caption text-ink-secondary"
                                >
                                    <span>{row.feature}</span>
                                    <span className="tabular-nums">
                                        {t("admin.ops.featureUsage", {
                                            count: row.calls,
                                            points: new Intl.NumberFormat(
                                                i18n.language,
                                                { maximumFractionDigits: 3 },
                                            ).format(row.consumedMilli / 1000),
                                        })}
                                    </span>
                                </div>
                            ))}
                            {!core?.features?.length && (
                                <div className="text-caption text-ink-muted">
                                    {t(
                                        core
                                            ? "admin.ops.empty"
                                            : "admin.ops.unavailable",
                                    )}
                                </div>
                            )}
                        </div>
                    </section>
                </div>
                <div className="text-micro text-ink-faint">
                    {t("admin.ops.utcHint")} ·{" "}
                    {t("admin.ops.generatedAt", {
                        time: core?.generatedAt
                            ? new Date(core.generatedAt).toLocaleString(
                                  i18n.language,
                              )
                            : t("admin.ops.unavailable"),
                    })}
                </div>
            </div>
        </div>
    );
}
