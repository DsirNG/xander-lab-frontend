import { useTranslation } from "react-i18next";
import { RefreshCw } from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import CustomSelect from "@shared/ui/forms/CustomSelect";
export function OperationsHeader({
    title,
    description,
    children,
    reload,
    loading,
}) {
    const { t } = useTranslation();
    return (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-5 sm:px-6">
            <div className="min-w-0">
                <div className="text-heading text-ink">{title}</div>
                <div className="mt-1 text-caption text-ink-muted">
                    {description}
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                {children}
                {reload && (
                    <Button
                        variant="outline"
                        size="sm"
                        icon={RefreshCw}
                        loading={loading}
                        onClick={reload}
                    >
                        {t("admin.ops.refresh")}
                    </Button>
                )}
            </div>
        </div>
    );
}
export function PeriodSelect({ days, onChange }) {
    const { t } = useTranslation();
    return (
        <div className="w-40">
            <CustomSelect
                value={String(days)}
                onChange={(value) => onChange(Number(value))}
                placeholder={t("admin.ops.period")}
                options={[1, 7, 30, 90].map((value) => ({
                    value: String(value),
                    label: t("admin.ops.days", { count: value }),
                }))}
            />
        </div>
    );
}
export function Metric({ label, value, hint, to, format = "number" }) {
    const { t, i18n } = useTranslation();
    const display =
        value === null || value === undefined
            ? t("admin.ops.unavailable")
            : new Intl.NumberFormat(
                  i18n.language,
                  format === "points" ? { maximumFractionDigits: 3 } : {},
              ).format(format === "points" ? value / 1000 : value);
    return (
        <div className="min-w-0 rounded-card border border-border bg-canvas p-4">
            <div className="text-caption text-ink-muted">{label}</div>
            <div className="mt-3 break-words text-display tabular-nums text-ink">
                {display}
            </div>
            {hint && (
                <div className="mt-2 text-micro text-ink-muted">{hint}</div>
            )}
            {to}
        </div>
    );
}
export function LoadError({ reload }) {
    const { t } = useTranslation();
    return (
        <div
            role="alert"
            className="rounded-card border border-danger/30 bg-danger-soft p-4 text-caption text-danger-fg"
        >
            <div>{t("admin.ops.loadFailed")}</div>
            <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={reload}
            >
                {t("admin.ops.retry")}
            </Button>
        </div>
    );
}
export function StatusLabel({ value }) {
    const { t } = useTranslation();
    const known = [
        "QUEUED",
        "PENDING",
        "ACCEPTED",
        "FAILED",
        "UNKNOWN",
        "SUCCEEDED",
        "SENT",
        "SENDING",
        "RUNNING",
        "WAITING_APPROVAL",
        "CANCELLED",
        "PAID",
        "DELIVERED",
        "CLOSED",
        "REFUND_PENDING",
        "REFUNDED",
        "PAUSED",
        "CREATED",
        "COMPLETED",
        "GENERATING",
    ];
    const status = String(value || "UNKNOWN").toUpperCase();
    const color = ["FAILED", "UNKNOWN"].includes(status)
        ? "bg-danger-soft text-danger-fg"
        : [
                "ACCEPTED",
                "SUCCEEDED",
                "SENT",
                "DELIVERED",
                "COMPLETED",
                "PAID",
            ].includes(status)
          ? "bg-success-soft text-success-fg"
          : "bg-surface-muted text-ink-muted";
    return (
        <span
            className={`inline-flex rounded-full px-2 py-1 text-micro ${color}`}
        >
            {known.includes(status) ? t(`admin.ops.status.${status}`) : value}
        </span>
    );
}
export function TrendChart({ title, rows, field, points = false }) {
    const { t, i18n } = useTranslation();
    const max = Math.max(1, ...rows.map((row) => Number(row[field]) || 0));
    const format = (value) =>
        new Intl.NumberFormat(i18n.language, {
            maximumFractionDigits: 3,
        }).format(points ? value / 1000 : value);
    return (
        <section className="min-w-0 rounded-card border border-border bg-canvas p-4 sm:p-5">
            <div className="text-title text-ink">{title}</div>
            <div
                className="mt-5 flex h-40 items-end gap-1"
                role="img"
                aria-label={t("admin.ops.trendDescription", {
                    title,
                    total: format(
                        rows.reduce(
                            (sum, row) => sum + Number(row[field] || 0),
                            0,
                        ),
                    ),
                })}
            >
                {rows.map((row) => (
                    <div
                        key={row.day}
                        className="flex h-full min-w-0 flex-1 items-end"
                        title={`${row.day}: ${format(row[field] || 0)}`}
                    >
                        <div
                            className="w-full rounded-t bg-ink-muted/50"
                            style={{
                                height: `${Math.max(1, (100 * (Number(row[field]) || 0)) / max)}%`,
                            }}
                        />
                    </div>
                ))}
            </div>
            <div className="mt-2 flex justify-between text-micro text-ink-faint">
                <span>{rows[0]?.day}</span>
                <span>{rows.at(-1)?.day}</span>
            </div>
            <details className="mt-4 text-caption text-ink-muted">
                <summary className="cursor-pointer">
                    {t("admin.ops.viewData")}
                </summary>
                <div className="mt-2 max-h-48 overflow-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr>
                                <th>{t("admin.ops.date")}</th>
                                <th>{title}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => (
                                <tr key={row.day}>
                                    <td>{row.day}</td>
                                    <td>{format(row[field] || 0)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </details>
        </section>
    );
}
