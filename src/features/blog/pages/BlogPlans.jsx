import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import {
    Ban,
    CalendarClock,
    Eye,
    Pause,
    Pencil,
    Play,
    Plus,
    Sparkles,
    Trash2,
    Zap,
    RefreshCw,
} from "lucide-react";
import DataTable from "@shared/ui/data-display/DataTable";
import RowActionsMenu from "@shared/ui/overlays/RowActionsMenu";
import { blogPlanService, PLAN_STATUS } from "../services/blogPlanService";
import useBlogPlans from "../hooks/useBlogPlans";
import { usePlanActions } from "../hooks/usePlanActions";
import PlanStatusBadge from "../components/plans/PlanStatusBadge";
import PlanFormModal from "../components/plans/PlanFormModal";
import PlanAiGenerateModal from "../components/plans/PlanAiGenerateModal";
import PlanSeriesList from "../components/plans/PlanSeriesList";
import Button from "@shared/ui/primitives/Button";

/**
 * 定时发文计划：空间化单屏列表 + 自定义/AI 生成抽屉 + 点击行直达详情
 */
const BlogPlans = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [formOpen, setFormOpen] = useState(false);
    const [aiOpen, setAiOpen] = useState(false);
    const [editingPlan, setEditingPlan] = useState(null);
    const [series, setSeries] = useState([]);
    const [editingSeries, setEditingSeries] = useState(null);

    const loadSeries = useCallback(async () => {
        try {
            setSeries((await blogPlanService.listSeries()) || []);
        } catch {
            setSeries([]);
        }
    }, []);
    useEffect(() => {
        loadSeries();
    }, [loadSeries]);

    const {
        plans,
        loadError,
        total,
        loading,
        page,
        pageSize,
        setPage,
        setPageSize,
        loadPlans,
    } = useBlogPlans();

    const actions = usePlanActions({ onChanged: loadPlans, t });
    const refreshPlansAndSeries = async () =>
        Promise.all([loadPlans(), loadSeries()]);

    const openCreate = () => {
        setEditingPlan(null);
        setFormOpen(true);
    };
    const openEdit = (plan) => {
        setEditingPlan(plan);
        setFormOpen(true);
    };

    const columns = [
        {
            key: "topic",
            title: t("contentLibrary.topic"),
            width: "38%",
            render: (plan) => {
                const mainTag = plan.runOnce
                    ? t("blogPlans.oneShot")
                    : t(
                          plan.scheduleType === "WEEKLY"
                              ? "blogPlans.typeWeekly"
                              : "blogPlans.typeDaily",
                      );
                const secondaryTag =
                    plan.autoPublish === false
                        ? t("blog.saveDraft")
                        : t("blog.publishNow");

                return (
                    <div className="min-w-0 py-0.5">
                        <div
                            className="truncate text-body font-medium text-ink"
                            title={plan.topic}
                        >
                            {plan.topic}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-micro">
                            <span className="rounded-full bg-surface-muted px-2 py-0.5 font-medium text-ink-secondary">
                                {mainTag}
                            </span>
                            <span className="text-ink-faint">
                                {secondaryTag}
                            </span>
                        </div>
                    </div>
                );
            },
        },
        {
            key: "trigger",
            title: t("blogPlans.triggerTimeInfo", "每日触发时间 ⓘ"),
            width: "20%",
            render: (plan) => (
                <div className="min-w-0">
                    <span className="block truncate font-mono text-caption font-medium tabular-nums text-ink">
                        {plan.triggerTimes?.length > 0
                            ? plan.triggerTimes.join(" / ")
                            : plan.triggerTime}
                    </span>
                    <span className="mt-0.5 block truncate text-micro text-ink-muted">
                        {plan.timezone}
                    </span>
                </div>
            ),
        },
        {
            key: "nextRun",
            title: t("blogPlans.nextRun", "下次执行"),
            width: "22%",
            render: (plan) => (
                <div className="min-w-0">
                    <span
                        className="block truncate text-caption font-medium tabular-nums text-ink"
                        title={plan.nextRunAt}
                    >
                        {plan.nextRunAt
                            ? new Date(plan.nextRunAt).toLocaleString(
                                  undefined,
                                  { timeZone: plan.timezone || undefined },
                              )
                            : "—"}
                    </span>
                    <span className="mt-0.5 block truncate text-micro text-ink-faint">
                        {plan.timezone || ""}
                    </span>
                </div>
            ),
        },
        {
            key: "status",
            title: t("blogPlans.status", "状态"),
            width: "12%",
            render: (plan) => <PlanStatusBadge status={plan.status} />,
        },
        {
            key: "actions",
            title: t("blogPlans.actions", "操作"),
            width: "76px",
            sticky: "right",
            render: (plan) => {
                const items = [];
                if (
                    plan.status === PLAN_STATUS.ACTIVE ||
                    plan.status === PLAN_STATUS.PAUSED
                ) {
                    if (!plan.runOnce) {
                        items.push({
                            key: "trigger",
                            label: t("blogPlans.triggerNow"),
                            icon: Zap,
                            disabled:
                                !!actions.busyId ||
                                plan.status === PLAN_STATUS.RUNNING,
                            loading: actions.busyId === plan.id,
                            loadingLabel: t("blogPlans.triggerNow"),
                            onClick: () => actions.trigger(plan),
                        });
                    }
                    items.push(
                        plan.status === PLAN_STATUS.ACTIVE
                            ? {
                                  key: "pause",
                                  label: t("blogPlans.pause"),
                                  icon: Pause,
                                  disabled: !!actions.busyId,
                                  onClick: () => actions.pause(plan),
                              }
                            : {
                                  key: "resume",
                                  label: t("blogPlans.resume"),
                                  icon: Play,
                                  disabled: !!actions.busyId,
                                  onClick: () => actions.resume(plan),
                              },
                    );
                    if (!plan.runOnce) {
                        items.push({
                            key: "edit",
                            label: t("blogPlans.edit"),
                            icon: Pencil,
                            disabled: !!actions.busyId,
                            onClick: () => openEdit(plan),
                        });
                    }
                }
                if (
                    plan.status !== PLAN_STATUS.RUNNING &&
                    plan.status !== PLAN_STATUS.CANCELLED &&
                    plan.status !== PLAN_STATUS.FINISHED &&
                    plan.status !== PLAN_STATUS.FAILED
                ) {
                    items.push({
                        key: "cancel",
                        label: t("blogPlans.cancel"),
                        icon: Ban,
                        disabled: !!actions.busyId,
                        onClick: () => actions.cancel(plan),
                    });
                }
                if (plan.status !== PLAN_STATUS.RUNNING) {
                    items.push({
                        key: "delete",
                        label: t("blogPlans.delete"),
                        icon: Trash2,
                        danger: true,
                        disabled: !!actions.busyId,
                        onClick: () => actions.remove(plan),
                    });
                }
                items.push({
                    key: "detail",
                    label: t("blogPlans.detail"),
                    icon: Eye,
                    onClick: () =>
                        navigate(`/app?view=plans&planId=${plan.id}`),
                });

                return (
                    <div
                        className="flex justify-end"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <RowActionsMenu align="right" actions={items} />
                    </div>
                );
            },
        },
    ];

    return (
        <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col overflow-hidden bg-canvas px-4 pb-5 pt-2 sm:px-8 2xl:max-w-[1440px] 2xl:px-10 3xl:max-w-[1800px] 3xl:px-12">
            <header className="flex shrink-0 flex-wrap items-end justify-between gap-4 pb-4">
                <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                        <div className="text-display font-semibold tracking-tight text-ink">
                            {t("contentLibrary.plans")}
                        </div>
                        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-micro font-medium tabular-nums text-ink-muted">
                            {t("contentLibrary.total", { count: total })}
                        </span>
                    </div>
                    <div className="mt-1 text-caption text-ink-muted">
                        {t("blogPlans.subtitle")} · {t("contentLibrary.planHint")}
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="ghost"
                        size="sm"
                        icon={RefreshCw}
                        loading={loading}
                        onClick={refreshPlansAndSeries}
                        aria-label={t("contentLibrary.refresh")}
                        className="rounded-full"
                    />
                    <Button
                        variant="outline"
                        size="sm"
                        icon={Sparkles}
                        onClick={() => setAiOpen(true)}
                        className="rounded-full px-3.5"
                    >
                        {t("blogPlans.aiGenerate")}
                    </Button>
                    <Button
                        variant="ink"
                        size="sm"
                        icon={Plus}
                        onClick={openCreate}
                        className="rounded-full px-4"
                    >
                        {t("blogPlans.createCustom")}
                    </Button>
                </div>
            </header>

            <PlanSeriesList
                t={t}
                series={series}
                onEdit={(item) => {
                    setEditingSeries(item);
                    setAiOpen(true);
                }}
                onChanged={refreshPlansAndSeries}
            />

            <div className="flex min-h-0 flex-1 flex-col">
                <DataTable
                    columns={columns}
                    rows={plans}
                    onRowClick={(plan) =>
                        navigate(`/app?view=plans&planId=${plan.id}`)
                    }
                    loading={loading}
                    error={loadError ? t("blogPlans.loadFailed") : ""}
                    onRetry={loadPlans}
                    onRetryLabel={t("contentLibrary.refresh")}
                    emptyTitle={t("blogPlans.empty")}
                    emptyHint={t("blogPlans.emptyHint")}
                    emptyIcon={CalendarClock}
                    minWidth="820px"
                    page={page}
                    pageSize={pageSize}
                    total={total}
                    onPageChange={setPage}
                    onPageSizeChange={(size) => {
                        setPageSize(size);
                        setPage(1);
                    }}
                    paginationDisabled={loading}
                    className="bg-surface-elevated"
                />
            </div>

            <PlanFormModal
                isOpen={formOpen}
                plan={editingPlan}
                onClose={() => setFormOpen(false)}
                onSaved={loadPlans}
            />
            <PlanAiGenerateModal
                isOpen={aiOpen}
                initialDraft={editingSeries}
                onClose={() => {
                    setAiOpen(false);
                    setEditingSeries(null);
                }}
                onSaved={refreshPlansAndSeries}
            />
        </div>
    );
};

export default BlogPlans;
