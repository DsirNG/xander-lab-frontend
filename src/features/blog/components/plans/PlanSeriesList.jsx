import { useState } from "react";
import { Pause, Play, X, Pencil, RotateCcw } from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import PlanStatusBadge from "./PlanStatusBadge";
import { blogPlanService } from "../../services/blogPlanService";
import { useToast } from "@shared/hooks/useToast";

const PlanSeriesList = ({ t, series, onEdit, onChanged }) => {
    const toast = useToast();
    const [busyId, setBusyId] = useState(null);
    const [pendingConfirm, setPendingConfirm] = useState(null);

    const executeAction = async (item, action) => {
        setBusyId(item.id);
        try {
            await blogPlanService.updateSeriesStatus(item.id, action);
            setPendingConfirm(null);
            await onChanged?.();
        } catch (error) {
            toast.error(
                error?.response?.data?.message || t("blogPlans.actionFailed"),
            );
        } finally {
            setBusyId(null);
        }
    };

    const act = (item, action) => {
        if (action === "CANCEL" || action === "RETRY_FAILED") {
            setPendingConfirm({ item, action });
            return;
        }
        void executeAction(item, action);
    };

    if (!series.length) return null;

    return (
        <section className="mb-4 shrink-0">
            <div className="mb-2.5 flex items-center justify-between">
                <div className="text-caption font-semibold text-ink-secondary">
                    {t("blogPlans.seriesDrafts")}
                </div>
                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-micro tabular-nums text-ink-muted">
                    {series.length}
                </span>
            </div>
            <div className="grid max-h-52 grid-cols-1 gap-3 overflow-y-auto xl:grid-cols-2">
                {series.map((item) => (
                    <article
                        key={item.id}
                        className="rounded-card border border-border bg-surface-elevated p-4 shadow-subtle transition-colors hover:border-border-strong"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <div className="truncate text-body font-semibold text-ink">
                                    {item.title}
                                </div>
                                <div className="mt-0.5 truncate text-caption text-ink-muted">
                                    {item.topic}
                                </div>
                            </div>
                            <PlanStatusBadge status={item.status} />
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-micro tabular-nums text-ink-muted">
                            <span>
                                {t("blogPlans.seriesProgress", {
                                    done: item.finishedItems || 0,
                                    total: item.topics.length,
                                })}
                            </span>
                            <span>
                                {item.startDate} · {item.triggerTime} ·{" "}
                                {item.timezone}
                            </span>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                            {item.failedItems > 0 &&
                                ["ACTIVE", "FAILED"].includes(item.status) && (
                                    <Button
                                        size="xs"
                                        variant="outline"
                                        icon={RotateCcw}
                                        disabled={busyId === item.id}
                                        onClick={() =>
                                            act(item, "RETRY_FAILED")
                                        }
                                    >
                                        {t("blogPlans.seriesRetryFailed", {
                                            count: item.failedItems,
                                        })}
                                    </Button>
                                )}
                            {item.status === "DRAFT" && (
                                <Button
                                    size="xs"
                                    variant="outline"
                                    icon={Pencil}
                                    onClick={() => onEdit(item)}
                                >
                                    {t("blogPlans.edit")}
                                </Button>
                            )}
                            {item.status === "ACTIVE" && (
                                <Button
                                    size="xs"
                                    variant="outline"
                                    icon={Pause}
                                    disabled={busyId === item.id}
                                    onClick={() => act(item, "PAUSE")}
                                >
                                    {t("blogPlans.pause")}
                                </Button>
                            )}
                            {item.status === "PAUSED" && (
                                <Button
                                    size="xs"
                                    variant="outline"
                                    icon={Play}
                                    disabled={busyId === item.id}
                                    onClick={() => act(item, "RESUME")}
                                >
                                    {t("blogPlans.resume")}
                                </Button>
                            )}
                            {["ACTIVE", "PAUSED", "FAILED"].includes(
                                item.status,
                            ) && (
                                <Button
                                    size="xs"
                                    variant="ghost"
                                    icon={X}
                                    disabled={busyId === item.id}
                                    onClick={() => act(item, "CANCEL")}
                                >
                                    {t("blogPlans.cancel")}
                                </Button>
                            )}
                        </div>
                    </article>
                ))}
            </div>

            <ConfirmModal
                isOpen={Boolean(pendingConfirm)}
                onClose={() => !busyId && setPendingConfirm(null)}
                onConfirm={() =>
                    pendingConfirm &&
                    executeAction(pendingConfirm.item, pendingConfirm.action)
                }
                confirming={Boolean(busyId)}
                danger={pendingConfirm?.action === "CANCEL"}
                title={
                    pendingConfirm?.action === "CANCEL"
                        ? t("blogPlans.cancel")
                        : t("blogPlans.seriesDrafts")
                }
                message={
                    pendingConfirm?.action === "CANCEL"
                        ? t("blogPlans.seriesCancelConfirm")
                        : t("blogPlans.seriesRetryConfirm")
                }
                confirmText={t("common.confirm")}
                cancelText={t("common.cancel")}
            />
        </section>
    );
};

export default PlanSeriesList;
