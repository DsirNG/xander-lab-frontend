import { Link } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    ArrowDown,
    ArrowUp,
    ExternalLink,
    KeyRound,
    Pencil,
    Plus,
    ShieldCheck,
    Trash2,
    Zap,
} from "lucide-react";
import {
    authorizeTavilyConsoleSession,
    getPlatformConnectorInfo,
} from "@features/platformIntegrations";
import { useAdminResource } from "../hooks/useAdminResource";
import { LoadError, OperationsHeader } from "../components/OperationsUI";
import Button from "@shared/ui/primitives/Button";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import { formInputCls } from "@shared/ui/forms/formStyles";
import Modal from "@shared/ui/overlays/Modal";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import { useToast } from "@shared/hooks/useToast";
import { adminService } from "../services/adminService";

const searchParams = { days: 30, size: 1, scope: "search" };
const loadSearchMetrics = (params, config) =>
    adminService.operations("agent", params, config);

const THRESHOLD_VALUES = [60, 70, 80, 85, 90, 95, 100];

function formatShortTime(iso) {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString(undefined, {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function routeBadgeMeta(status, t) {
    switch (status) {
        case "active":
            return {
                label: t("webResearchAdmin.routeActive"),
                cls: "bg-success-soft text-success-fg",
            };
        case "threshold_reached":
            return {
                label: t("webResearchAdmin.routeThreshold"),
                cls: "bg-warning-soft text-warning-fg",
            };
        case "exhausted":
            return {
                label: t("webResearchAdmin.routeExhausted"),
                cls: "bg-danger-soft text-danger-fg",
            };
        case "disabled":
            return {
                label: t("webResearchAdmin.routeDisabled"),
                cls: "bg-surface-muted text-ink-muted",
            };
        default:
            return {
                label: t("webResearchAdmin.routeStandby"),
                cls: "bg-surface-muted text-ink-secondary",
            };
    }
}

function syncBadgeMeta(syncStatus, t) {
    switch (syncStatus) {
        case "live":
            return {
                label: t("webResearchAdmin.syncLive"),
                cls: "bg-success-soft text-success-fg",
            };
        case "cached":
            return {
                label: t("webResearchAdmin.syncCached"),
                cls: "bg-warning-soft text-warning-fg",
            };
        default:
            return {
                label: t("webResearchAdmin.syncUnavailable"),
                cls: "bg-danger-soft text-danger-fg",
            };
    }
}

function summarizePoolFromKeys(keys, fallbackSummary = {}) {
    const enabledKeys = keys.filter((k) => k.enabled);
    const keysWithQuota = enabledKeys.filter(
        (k) =>
            typeof k.quota?.limit === "number" &&
            typeof k.quota?.used === "number",
    );
    const limit =
        keysWithQuota.length > 0
            ? keysWithQuota.reduce((sum, k) => sum + k.quota.limit, 0)
            : null;
    const used =
        keysWithQuota.length > 0
            ? keysWithQuota.reduce((sum, k) => sum + k.quota.used, 0)
            : null;
    const remaining =
        limit !== null && used !== null ? Math.max(0, limit - used) : null;
    const percentUsed =
        limit !== null && limit > 0 && used !== null
            ? Math.min(100, Math.round((used / limit) * 1000) / 10)
            : null;
    const liveSyncedKeys = enabledKeys.filter(
        (k) => k.quota?.syncStatus === "live",
    ).length;
    const staleKeys = enabledKeys.filter(
        (k) => k.quota?.syncStatus && k.quota.syncStatus !== "live",
    ).length;
    return {
        ...fallbackSummary,
        totalKeys: keys.length,
        enabledKeys: enabledKeys.length,
        liveSyncedKeys,
        staleKeys,
        used,
        remaining,
        limit,
        percentUsed,
    };
}

/** Platform-wide multi-key Tavily pool, credit quota dashboard, and threshold failover settings. */
export default function AdminAgentWebSearchPage() {
    const { t } = useTranslation();
    const toast = useToast();
    const metrics = useAdminResource(loadSearchMetrics, searchParams);

    const [settings, setSettings] = useState(null);
    const [loading, setLoading] = useState(true);
    const [reload, setReload] = useState(0);
    const [error, setError] = useState("");
    const [busyAction, setBusyAction] = useState("");
    const [probeById, setProbeById] = useState({});
    const [modalState, setModalState] = useState(null);
    const [consoleModal, setConsoleModal] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);

    const lock = useRef(false);
    const lifetime = useRef(null);

    useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        setLoading(true);
        setError("");
        adminService
            .getAgentWebSearch({ _silent: true, signal: controller.signal })
            .then((data) => {
                if (controller.signal.aborted) return;
                setSettings(data);
            })
            .catch(() => {
                if (!controller.signal.aborted) setError("loadFailed");
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [reload]);

    const thresholdOptions = useMemo(() => {
        const current = settings?.switchThresholdPercent ?? 90;
        const values = THRESHOLD_VALUES.includes(current)
            ? THRESHOLD_VALUES
            : [...THRESHOLD_VALUES, current].sort((a, b) => a - b);
        return values.map((val) => ({
            value: String(val),
            label:
                val === 90
                    ? t("webResearchAdmin.thresholdOptionRecommended", { value: val })
                    : t("webResearchAdmin.thresholdOption", { value: val }),
        }));
    }, [settings?.switchThresholdPercent, t]);

    const runAction = async (actionKey, work, successToastKey) => {
        if (lock.current || lifetime.current?.signal.aborted) return false;
        lock.current = true;
        setBusyAction(actionKey);
        setError("");
        const signal = lifetime.current.signal;
        try {
            const next = await work({ _silent: true, signal });
            if (signal.aborted) return false;
            if (next && typeof next === "object" && Array.isArray(next.keys)) {
                setSettings(next);
            }
            if (successToastKey) {
                toast.success(t(`webResearchAdmin.${successToastKey}`));
            }
            return true;
        } catch (err) {
            if (!signal.aborted) {
                const msg =
                    err?.response?.data?.message ||
                    err?.message ||
                    t("webResearchAdmin.saveFailed");
                toast.error(msg);
            }
            return false;
        } finally {
            lock.current = false;
            if (!signal.aborted) setBusyAction("");
        }
    };

    const keys = settings?.keys || [];
    const pool = settings?.poolSummary || {};
    const threshold = settings?.switchThresholdPercent ?? 90;
    const activeKey =
        keys.find((item) => item.routeStatus === "active") ||
        keys.find((item) => item.enabled) ||
        null;

    const callStats = useMemo(() => {
        const breakdown = metrics.data?.breakdown || [];
        const of = (name) =>
            Number(breakdown.find((row) => row.feature === name)?.calls || 0);
        const searches = of("search_web");
        const reads = of("read_webpage");
        const images = of("search_images");
        return {
            total: searches + reads + images,
            searches,
            reads,
            images,
        };
    }, [metrics.data]);

    const openCreateModal = () => {
        const nextOrder =
            keys.length > 0
                ? Math.max(...keys.map((k) => Number(k.sortOrder || 0))) + 1
                : 0;
        setModalState({
            mode: "create",
            id: null,
            name: "",
            apiKey: "",
            apiKeyHint: null,
            sortOrder: String(nextOrder),
            enabled: "true",
        });
    };

    const openEditModal = (row) => {
        setModalState({
            mode: "edit",
            id: row.id,
            name: row.name || "",
            apiKey: "",
            apiKeyHint: row.apiKeyHint || null,
            sortOrder: String(row.sortOrder ?? 0),
            enabled: row.enabled ? "true" : "false",
        });
    };

    const handleToggleGlobal = () => {
        if (!settings) return;
        const nextEnabled = !settings.enabled;
        void runAction(
            "globalToggle",
            (config) =>
                adminService.saveAgentWebSearch(
                    {
                        enabled: nextEnabled,
                        switchThresholdPercent: threshold,
                    },
                    config,
                ),
            "strategySavedToast",
        );
    };

    const handleChangeThreshold = (val) => {
        const parsed = Number(val);
        if (!settings || !Number.isInteger(parsed) || parsed === threshold) return;
        void runAction(
            "threshold",
            (config) =>
                adminService.saveAgentWebSearch(
                    {
                        enabled: settings.enabled,
                        switchThresholdPercent: parsed,
                    },
                    config,
                ),
            "strategySavedToast",
        );
    };

    const handleTestKey = async (row) => {
        if (lock.current || lifetime.current?.signal.aborted) return;
        lock.current = true;
        setBusyAction(`test:${row.id}`);
        const signal = lifetime.current.signal;
        try {
            const result = await adminService.testAgentWebSearchKey(row.id, {
                _silent: true,
                signal,
            });
            if (signal.aborted) return;
            setProbeById((prev) => ({
                ...prev,
                [row.id]: {
                    ok: true,
                    latencyMs: result.latencyMs,
                    resultCount: result.resultCount,
                },
            }));
            if (result.quota) {
                setSettings((prev) => {
                    if (!prev) return prev;
                    const nextKeys = (prev.keys || []).map((k) =>
                        k.id === row.id
                            ? { ...k, quota: result.quota, lastError: null }
                            : k,
                    );
                    return {
                        ...prev,
                        keys: nextKeys,
                        poolSummary: summarizePoolFromKeys(
                            nextKeys,
                            prev.poolSummary,
                        ),
                    };
                });
            }
        } catch (err) {
            if (!signal.aborted) {
                const msg =
                    err?.response?.data?.message ||
                    t("webResearchAdmin.probeFailed");
                setProbeById((prev) => ({
                    ...prev,
                    [row.id]: { ok: false, message: msg },
                }));
                toast.error(msg);
            }
        } finally {
            lock.current = false;
            if (!signal.aborted) setBusyAction("");
        }
    };

    const handleToggleKey = (row) => {
        void runAction(
            `toggle:${row.id}`,
            (config) =>
                adminService.updateAgentWebSearchKey(
                    row.id,
                    { enabled: !row.enabled },
                    config,
                ),
            "keySavedToast",
        );
    };

    const handleMoveKey = (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= keys.length) return;
        const current = keys[index];
        const neighbor = keys[targetIndex];
        void runAction(`move:${current.id}`, async (config) => {
            await adminService.updateAgentWebSearchKey(
                current.id,
                { sortOrder: targetIndex },
                config,
            );
            return adminService.updateAgentWebSearchKey(
                neighbor.id,
                { sortOrder: index },
                config,
            );
        });
    };

    const handleModalSubmit = async (event) => {
        event.preventDefault();
        if (!modalState) return;
        const name = modalState.name.trim();
        const rawKey = modalState.apiKey.trim();
        const sortOrder = Math.max(
            0,
            Math.min(999, Number.parseInt(modalState.sortOrder, 10) || 0),
        );
        const enabled = modalState.enabled === "true";

        if (modalState.mode === "create") {
            const ok = await runAction(
                "modalSave",
                (config) =>
                    adminService.createAgentWebSearchKey(
                        { name, apiKey: rawKey, sortOrder, enabled },
                        config,
                    ),
                "keySavedToast",
            );
            if (ok) setModalState(null);
        } else {
            const payload = {
                name,
                sortOrder,
                enabled,
                ...(rawKey ? { apiKey: rawKey } : {}),
            };
            const ok = await runAction(
                "modalSave",
                (config) =>
                    adminService.updateAgentWebSearchKey(
                        modalState.id,
                        payload,
                        config,
                    ),
                "keySavedToast",
            );
            if (ok) setModalState(null);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        const targetId = deleteTarget.id;
        const ok = await runAction(
            `delete:${targetId}`,
            (config) => adminService.deleteAgentWebSearchKey(targetId, config),
            "keyDeletedToast",
        );
        if (ok) setDeleteTarget(null);
    };

    const runExtensionConsoleAuth = async (row) => {
        if (lock.current || lifetime.current?.signal.aborted) return;
        lock.current = true;
        setBusyAction(`console:${row.id}`);
        const signal = lifetime.current.signal;
        try {
            const authRes = await authorizeTavilyConsoleSession({
                openLoginIfMissing: true,
            });
            if (signal.aborted) return;
            if (authRes?.ok && authRes.appSession) {
                const next =
                    await adminService.authorizeAgentWebSearchKeyConsole(
                        row.id,
                        { appSession: authRes.appSession },
                        { _silent: true, signal },
                    );
                if (signal.aborted) return;
                if (next && typeof next === "object" && Array.isArray(next.keys)) {
                    setSettings(next);
                }
                setConsoleModal(null);
                toast.success(t("webResearchAdmin.consoleAuthSuccessToast"));
                return;
            }
            if (
                authRes?.errorCode === "TAVILY_NOT_LOGGED_IN" ||
                authRes?.errorCode === "TAVILY_SESSION_EXPIRED"
            ) {
                toast.info(t("webResearchAdmin.consoleAuthOpenedLoginToast"));
                return;
            }
            setConsoleModal({
                row,
                connectorReady: false,
                manualInput: "",
            });
        } catch (err) {
            if (!signal.aborted) {
                const msg =
                    err?.response?.data?.message ||
                    err?.message ||
                    t("webResearchAdmin.saveFailed");
                toast.error(msg);
            }
        } finally {
            lock.current = false;
            if (!signal.aborted) setBusyAction("");
        }
    };

    const handleAuthorizeConsoleClick = async (row) => {
        if (lock.current || lifetime.current?.signal.aborted) return;
        const info = await getPlatformConnectorInfo();
        if (lifetime.current?.signal.aborted) return;
        if (info.available && info.tavilyConsoleSupported) {
            await runExtensionConsoleAuth(row);
            return;
        }
        setConsoleModal({
            row,
            connectorReady: false,
            manualInput: "",
        });
    };

    const handleManualConsoleSubmit = async (event) => {
        event.preventDefault();
        if (!consoleModal?.row || !consoleModal.manualInput.trim()) return;
        const targetId = consoleModal.row.id;
        const raw = consoleModal.manualInput.trim();
        const ok = await runAction(
            `console:${targetId}`,
            (config) =>
                adminService.authorizeAgentWebSearchKeyConsole(
                    targetId,
                    { curl: raw },
                    config,
                ),
            "consoleAuthSuccessToast",
        );
        if (ok) setConsoleModal(null);
    };

    const handleClearConsoleAuth = async () => {
        if (!consoleModal?.row) return;
        const targetId = consoleModal.row.id;
        const ok = await runAction(
            `console:${targetId}`,
            (config) =>
                adminService.authorizeAgentWebSearchKeyConsole(
                    targetId,
                    { clear: true },
                    config,
                ),
            "consoleAuthClearedToast",
        );
        if (ok) setConsoleModal(null);
    };

    if (loading && !settings) return <PageSkeleton variant="form" />;

    const hasPoolQuota =
        typeof pool.used === "number" &&
        typeof pool.limit === "number" &&
        pool.limit > 0;
    const poolPct = hasPoolQuota
        ? Math.min(100, Math.round((pool.used / pool.limit) * 1000) / 10)
        : 0;
    const poolBarCls =
        poolPct >= 100
            ? "bg-danger"
            : poolPct >= threshold
              ? "bg-warning"
              : "bg-ink";

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col">
            <OperationsHeader
                title={t("webResearchAdmin.title")}
                description={t("webResearchAdmin.description")}
                reload={() => {
                    setReload((value) => value + 1);
                    metrics.reload();
                }}
                loading={loading || metrics.loading}
            >
                <Button
                    variant="ink"
                    size="sm"
                    disabled={!!busyAction || !settings?.encryptionReady}
                    onClick={openCreateModal}
                >
                    <Plus size={15} className="mr-1.5" />
                    {t("webResearchAdmin.addKey")}
                </Button>
                <a
                    className="inline-flex h-9 items-center gap-1.5 rounded-menu-item border border-border bg-surface-elevated px-3 text-caption font-medium text-ink-secondary shadow-subtle transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink"
                    href={settings?.consoleUrl || "https://app.tavily.com/home"}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    {t("webResearchAdmin.openConsole")}
                    <ExternalLink size={13} />
                </a>
                <Link
                    className="inline-flex h-9 items-center rounded-menu-item border border-border bg-surface-elevated px-3 text-caption font-medium text-ink-secondary shadow-subtle transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink"
                    to="/admin/tasks?owner=agent&scope=search"
                >
                    {t("admin.ops.searchRecords")}
                </Link>
                <Link
                    to="/admin/search-defaults"
                    className="text-caption font-medium text-ink-secondary underline underline-offset-4"
                >
                    {t("admin.settings.titles.search")}
                </Link>
            </OperationsHeader>

            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                <div className="mx-auto max-w-7xl space-y-5">
                    {error ? (
                        <div
                            role="alert"
                            className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-danger-soft px-4 py-3 text-caption font-medium text-danger-fg"
                        >
                            <span>{t(`webResearchAdmin.${error}`)}</span>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setReload((value) => value + 1)}
                            >
                                {t("webResearchAdmin.retry")}
                            </Button>
                        </div>
                    ) : null}

                    {settings && !settings.encryptionReady ? (
                        <div
                            role="status"
                            className="rounded-card border border-border bg-warning-soft px-4 py-3 text-caption text-warning-fg"
                        >
                            {t("webResearchAdmin.encryptionMissing")}
                        </div>
                    ) : null}

                    {/* Section 1: 4-Card KPI Overview Grid */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        {/* Card 1: Used Credits */}
                        <div className="flex flex-col justify-between rounded-card border border-border bg-surface-elevated p-4 shadow-subtle">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-caption font-medium text-ink-secondary">
                                    {t("webResearchAdmin.kpiUsedTitle")}
                                </span>
                                {typeof pool.liveSyncedKeys === "number" &&
                                (pool.enabledKeys || 0) > 0 ? (
                                    <span
                                        className={`rounded-full px-2 py-0.5 text-micro font-medium ${
                                            pool.staleKeys === 0
                                                ? "bg-success-soft text-success-fg"
                                                : "bg-warning-soft text-warning-fg"
                                        }`}
                                    >
                                        {pool.staleKeys === 0
                                            ? t("webResearchAdmin.syncLive")
                                            : t("webResearchAdmin.kpiSyncStatusPartial", {
                                                  live: pool.liveSyncedKeys,
                                                  stale: pool.staleKeys || 0,
                                              })}
                                    </span>
                                ) : null}
                            </div>
                            {hasPoolQuota ? (
                                <>
                                    <div className="mt-2 flex items-baseline gap-1.5">
                                        <span className="text-display tabular-nums text-ink">
                                            {pool.used.toLocaleString()}
                                        </span>
                                        <span className="text-caption text-ink-muted">
                                            {t("webResearchAdmin.creditsUnit")}
                                        </span>
                                    </div>
                                    <div className="mt-3 space-y-1.5">
                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                                            <div
                                                className={`h-full rounded-full transition-all ${poolBarCls}`}
                                                style={{ width: `${poolPct}%` }}
                                            />
                                        </div>
                                        <div className="text-micro text-ink-muted">
                                            {t("webResearchAdmin.kpiUsedSub", {
                                                percent: poolPct,
                                                count: pool.enabledKeys || 0,
                                            })}
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="mt-2 text-title text-ink-muted">
                                        {t("webResearchAdmin.kpiNoQuota")}
                                    </div>
                                    <div className="mt-3 text-micro text-ink-muted">
                                        {t("webResearchAdmin.kpiNoQuotaSub")}
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Card 2: Remaining Credits */}
                        <div className="flex flex-col justify-between rounded-card border border-border bg-surface-elevated p-4 shadow-subtle">
                            <div className="text-caption font-medium text-ink-secondary">
                                {t("webResearchAdmin.kpiRemainingTitle")}
                            </div>
                            {hasPoolQuota ? (
                                <>
                                    <div className="mt-2 flex items-baseline gap-1.5">
                                        <span
                                            className={`text-display tabular-nums ${
                                                pool.remaining === 0
                                                    ? "text-danger-fg"
                                                    : poolPct >= threshold
                                                      ? "text-warning-fg"
                                                      : "text-success-fg"
                                            }`}
                                        >
                                            {pool.remaining.toLocaleString()}
                                        </span>
                                        <span className="text-caption text-ink-muted">
                                            {t("webResearchAdmin.creditsUnit")}
                                        </span>
                                    </div>
                                    <div className="mt-3 text-micro text-ink-muted">
                                        {t("webResearchAdmin.kpiRemainingSub", {
                                            limit: pool.limit.toLocaleString(),
                                        })}
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="mt-2 text-title text-ink-muted">
                                        --
                                    </div>
                                    <div className="mt-3 text-micro text-ink-muted">
                                        {t("webResearchAdmin.creditsBillingHint")}
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Card 3: Active Primary Key */}
                        <div className="flex flex-col justify-between rounded-card border border-border bg-surface-elevated p-4 shadow-subtle">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-caption font-medium text-ink-secondary">
                                    {t("webResearchAdmin.kpiActiveKeyTitle")}
                                </span>
                                {settings?.enabled && activeKey ? (
                                    <span className="rounded-full bg-success-soft px-2 py-0.5 text-micro font-medium text-success-fg">
                                        {t("webResearchAdmin.globalEnabledBadge")}
                                    </span>
                                ) : (
                                    <span className="rounded-full bg-surface-muted px-2 py-0.5 text-micro font-medium text-ink-muted">
                                        {t("webResearchAdmin.globalDisabledBadge")}
                                    </span>
                                )}
                            </div>
                            <div className="mt-2 min-w-0">
                                <div className="truncate text-title text-ink">
                                    {activeKey
                                        ? activeKey.name
                                        : t("webResearchAdmin.kpiActiveKeyNone")}
                                </div>
                                {activeKey?.apiKeyHint ? (
                                    <div className="mt-0.5 truncate text-caption text-ink-muted">
                                        {activeKey.apiKeyHint}
                                    </div>
                                ) : null}
                            </div>
                            <div className="mt-3 text-micro text-ink-muted">
                                {t("webResearchAdmin.kpiActiveKeySub", {
                                    threshold,
                                })}
                            </div>
                        </div>

                        {/* Card 4: 30-Day Calls */}
                        <div className="flex flex-col justify-between rounded-card border border-border bg-surface-elevated p-4 shadow-subtle">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-caption font-medium text-ink-secondary">
                                    {t("webResearchAdmin.kpiCallsTitle")}
                                </span>
                                <span className="text-micro text-ink-muted">
                                    {t("admin.ops.days", { count: 30 })}
                                </span>
                            </div>
                            {metrics.error ? (
                                <div className="mt-2">
                                    <LoadError reload={metrics.reload} />
                                </div>
                            ) : (
                                <>
                                    <div className="mt-2 text-display tabular-nums text-ink">
                                        {metrics.loading
                                            ? "..."
                                            : callStats.total.toLocaleString()}
                                    </div>
                                    <div className="mt-3 text-micro text-ink-muted">
                                        {t("webResearchAdmin.kpiCallsSub", {
                                            searches: callStats.searches,
                                            reads: callStats.reads,
                                            images: callStats.images,
                                        })}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Section 2: Global Switch & Auto-Failover Threshold Bar */}
                    {settings ? (
                        <div className="rounded-card border border-border bg-surface-elevated p-4 shadow-subtle sm:px-5">
                            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                                <div className="flex flex-wrap items-center gap-3">
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-surface-muted text-ink">
                                        <Zap size={17} />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-body font-semibold text-ink">
                                                {t("webResearchAdmin.globalSwitchLabel")}
                                            </span>
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-micro font-medium ${
                                                    settings.enabled
                                                        ? "bg-success-soft text-success-fg"
                                                        : "bg-surface-muted text-ink-muted"
                                                }`}
                                            >
                                                {settings.enabled
                                                    ? t("webResearchAdmin.globalEnabledBadge")
                                                    : t("webResearchAdmin.globalDisabledBadge")}
                                            </span>
                                        </div>
                                        <div className="mt-0.5 text-caption text-ink-muted">
                                            {settings.budgets
                                                ? t("admin.ops.searchBudgets", settings.budgets)
                                                : t("webResearchAdmin.budget")}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-3">
                                    <div className="flex items-center gap-2">
                                        <span className="text-caption font-medium text-ink-secondary">
                                            {t("webResearchAdmin.thresholdLabel")}
                                        </span>
                                        <div className="w-52">
                                            <CustomSelect
                                                size="sm"
                                                value={String(threshold)}
                                                disabled={!!busyAction}
                                                options={thresholdOptions}
                                                onChange={handleChangeThreshold}
                                            />
                                        </div>
                                    </div>
                                    <Button
                                        size="sm"
                                        variant={settings.enabled ? "outline" : "ink"}
                                        loading={busyAction === "globalToggle"}
                                        disabled={
                                            !!busyAction ||
                                            (!settings.enabled && keys.filter((k) => k.enabled).length === 0)
                                        }
                                        onClick={handleToggleGlobal}
                                    >
                                        {settings.enabled
                                            ? t("webResearchAdmin.disableGlobal")
                                            : t("webResearchAdmin.enableGlobal")}
                                    </Button>
                                </div>
                            </div>
                            <div className="mt-3 border-t border-border-subtle pt-2.5 text-micro text-ink-muted">
                                {t("webResearchAdmin.multiAccountTip")}
                            </div>
                        </div>
                    ) : null}

                    {/* Section 3: Multi-Key Pool Table Card */}
                    <div className="overflow-hidden rounded-card border border-border bg-surface-elevated shadow-subtle">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
                            <div>
                                <div className="text-title text-ink">
                                    {t("webResearchAdmin.poolTitle")}
                                </div>
                                <div className="mt-0.5 text-caption text-ink-muted">
                                    {t("webResearchAdmin.poolSubtitle")}
                                </div>
                            </div>
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={!!busyAction || !settings?.encryptionReady}
                                onClick={openCreateModal}
                            >
                                <Plus size={14} className="mr-1" />
                                {t("webResearchAdmin.addKey")}
                            </Button>
                        </div>

                        {keys.length === 0 ? (
                            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
                                    <KeyRound size={20} />
                                </div>
                                <div className="mt-3 text-body font-semibold text-ink">
                                    {t("webResearchAdmin.emptyKeysTitle")}
                                </div>
                                <div className="mt-1 max-w-md text-caption text-ink-muted">
                                    {t("webResearchAdmin.emptyKeysHint")}
                                </div>
                                <div className="mt-4">
                                    <Button
                                        variant="ink"
                                        size="sm"
                                        disabled={!!busyAction || !settings?.encryptionReady}
                                        onClick={openCreateModal}
                                    >
                                        <Plus size={14} className="mr-1.5" />
                                        {t("webResearchAdmin.addKey")}
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[880px] border-collapse text-left">
                                    <thead>
                                        <tr className="border-b border-border bg-surface text-micro font-semibold text-ink-secondary">
                                            <th className="px-4 py-3 sm:pl-5">
                                                {t("webResearchAdmin.colPriorityName")}
                                            </th>
                                            <th className="px-4 py-3">
                                                {t("webResearchAdmin.colKeyPlan")}
                                            </th>
                                            <th className="w-[320px] px-4 py-3">
                                                {t("webResearchAdmin.colCredits")}
                                            </th>
                                            <th className="px-4 py-3">
                                                {t("webResearchAdmin.colStatus")}
                                            </th>
                                            <th className="px-4 py-3 text-right sm:pr-5">
                                                {t("webResearchAdmin.colActions")}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border-subtle text-body">
                                        {keys.map((row, index) => {
                                            const badge = routeBadgeMeta(row.routeStatus, t);
                                            const q = row.quota || {};
                                            const hasQuota =
                                                typeof q.used === "number" &&
                                                typeof q.limit === "number" &&
                                                q.limit > 0;
                                            const pct = hasQuota
                                                ? Math.min(100, q.percentUsed ?? 0)
                                                : 0;
                                            const barCls = q.exhausted
                                                ? "bg-danger"
                                                : q.thresholdReached
                                                  ? "bg-warning"
                                                  : "bg-ink";
                                            const rowProbe = probeById[row.id];

                                            return (
                                                <tr
                                                    key={row.id}
                                                    className="transition-colors hover:bg-surface-hover/50"
                                                >
                                                    {/* Col 1: Priority + Name + Route Badge */}
                                                    <td className="px-4 py-3.5 align-middle sm:pl-5">
                                                        <div className="flex items-center gap-2.5">
                                                            <div className="flex flex-col items-center gap-0.5">
                                                                <button
                                                                    type="button"
                                                                    aria-label={t("webResearchAdmin.moveUp")}
                                                                    disabled={!!busyAction || index === 0}
                                                                    onClick={() => handleMoveKey(index, -1)}
                                                                    className="rounded p-0.5 text-ink-muted hover:bg-surface-muted hover:text-ink disabled:opacity-30"
                                                                >
                                                                    <ArrowUp size={12} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    aria-label={t("webResearchAdmin.moveDown")}
                                                                    disabled={
                                                                        !!busyAction ||
                                                                        index === keys.length - 1
                                                                    }
                                                                    onClick={() => handleMoveKey(index, 1)}
                                                                    className="rounded p-0.5 text-ink-muted hover:bg-surface-muted hover:text-ink disabled:opacity-30"
                                                                >
                                                                    <ArrowDown size={12} />
                                                                </button>
                                                            </div>
                                                            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-surface-muted px-1.5 text-micro font-semibold tabular-nums text-ink-secondary">
                                                                #{index + 1}
                                                            </span>
                                                            <div className="min-w-0">
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <span className="font-semibold text-ink">
                                                                        {row.name}
                                                                    </span>
                                                                    <span
                                                                        className={`rounded-full px-2 py-0.5 text-micro font-medium ${badge.cls}`}
                                                                    >
                                                                        {badge.label}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Col 2: Masked Key + Plan */}
                                                    <td className="px-4 py-3.5 align-middle">
                                                        <div className="space-y-1">
                                                            <div className="text-caption font-medium text-ink">
                                                                {row.apiKeyHint || "--"}
                                                            </div>
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                {q.currentPlan ? (
                                                                    <span className="rounded border border-border bg-surface px-1.5 py-0.5 text-micro text-ink-secondary">
                                                                        {q.currentPlan}
                                                                    </span>
                                                                ) : null}
                                                                {q.limitScope && q.limitScope !== "unknown" ? (
                                                                    <span className="text-micro text-ink-muted">
                                                                        {q.limitScope === "key"
                                                                            ? t("webResearchAdmin.scopeKey")
                                                                            : t("webResearchAdmin.scopeAccount")}
                                                                    </span>
                                                                ) : null}
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Col 3: Explicit Used / Remaining / Total Credits + Threshold Progress Bar */}
                                                    <td className="px-4 py-3.5 align-middle">
                                                        {hasQuota ? (
                                                            <div className="space-y-1.5">
                                                                <div className="flex items-center justify-between gap-2 text-caption tabular-nums">
                                                                    <div className="flex flex-wrap items-center gap-2">
                                                                        <span className="font-semibold text-ink">
                                                                            {t("webResearchAdmin.usedShort", {
                                                                                count: q.used.toLocaleString(),
                                                                            })}
                                                                        </span>
                                                                        <span className="text-ink-faint">·</span>
                                                                        <span
                                                                            className={`font-semibold ${
                                                                                q.exhausted
                                                                                    ? "text-danger-fg"
                                                                                    : q.thresholdReached
                                                                                      ? "text-warning-fg"
                                                                                      : "text-success-fg"
                                                                            }`}
                                                                        >
                                                                            {t("webResearchAdmin.remainingShort", {
                                                                                count: q.remaining.toLocaleString(),
                                                                            })}
                                                                        </span>
                                                                        <span className="text-micro text-ink-muted">
                                                                            /{" "}
                                                                            {t("webResearchAdmin.totalShort", {
                                                                                count: q.limit.toLocaleString(),
                                                                            })}
                                                                        </span>
                                                                    </div>
                                                                    <span className="text-micro font-medium text-ink-secondary">
                                                                        {pct}%
                                                                    </span>
                                                                </div>
                                                                <div
                                                                    className="relative h-2 w-full overflow-hidden rounded-full bg-surface-muted"
                                                                    title={t(
                                                                        "webResearchAdmin.thresholdLineTitle",
                                                                        { threshold },
                                                                    )}
                                                                >
                                                                    <div
                                                                        className={`h-full rounded-full transition-all ${barCls}`}
                                                                        style={{ width: `${pct}%` }}
                                                                    />
                                                                    {threshold < 100 ? (
                                                                        <div
                                                                            className="pointer-events-none absolute bottom-0 top-0 w-0.5 bg-ink/40"
                                                                            style={{ left: `${threshold}%` }}
                                                                        />
                                                                    ) : null}
                                                                </div>
                                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-micro text-ink-muted">
                                                                    {q.consoleSessionExpired ? (
                                                                        <span className="rounded-full bg-danger-soft px-1.5 py-0.5 font-medium text-danger-fg">
                                                                            {t("webResearchAdmin.consoleExpiredBadge")}
                                                                        </span>
                                                                    ) : q.syncSource === "console_account" ? (
                                                                        <span className="rounded-full bg-success-soft px-1.5 py-0.5 font-medium text-success-fg">
                                                                            {t("webResearchAdmin.consoleSyncSourceConsole")}
                                                                        </span>
                                                                    ) : q.syncStatus ? (
                                                                        <span
                                                                            className={`rounded-full px-1.5 py-0.5 font-medium ${syncBadgeMeta(q.syncStatus, t).cls}`}
                                                                        >
                                                                            {syncBadgeMeta(q.syncStatus, t).label}
                                                                        </span>
                                                                    ) : null}
                                                                    {q.consoleAccountEmail ? (
                                                                        <span>
                                                                            {t("webResearchAdmin.consoleAccountBound", {
                                                                                email: q.consoleAccountEmail,
                                                                            })}
                                                                        </span>
                                                                    ) : null}
                                                                    {q.checkedAt ? (
                                                                        <span>
                                                                            {t("webResearchAdmin.syncedAt", {
                                                                                time: formatShortTime(q.checkedAt),
                                                                            })}
                                                                        </span>
                                                                    ) : null}
                                                                    {typeof q.keyUsage === "number" ? (
                                                                        <span>
                                                                            {t("webResearchAdmin.keyCallsCount", {
                                                                                count: q.keyUsage.toLocaleString(),
                                                                            })}
                                                                        </span>
                                                                    ) : null}
                                                                </div>
                                                                {q.syncStatus === "cached" && q.syncError ? (
                                                                    <div className="text-micro text-warning-fg">
                                                                        {t("webResearchAdmin.syncErrorReason", {
                                                                            reason: q.syncError,
                                                                        })}
                                                                    </div>
                                                                ) : null}
                                                            </div>
                                                        ) : (
                                                            <div className="space-y-1">
                                                                {q.syncStatus ? (
                                                                    <span
                                                                        className={`inline-block rounded-full px-1.5 py-0.5 text-micro font-medium ${syncBadgeMeta(q.syncStatus, t).cls}`}
                                                                    >
                                                                        {syncBadgeMeta(q.syncStatus, t).label}
                                                                    </span>
                                                                ) : null}
                                                                <div
                                                                    className={`text-caption ${
                                                                        q.syncError
                                                                            ? "text-danger-fg"
                                                                            : "text-ink-muted"
                                                                    }`}
                                                                >
                                                                    {q.syncError ||
                                                                        t("webResearchAdmin.creditsUnavailable")}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </td>

                                                    {/* Col 4: Status & Last Activity / Probe */}
                                                    <td className="px-4 py-3.5 align-middle">
                                                        <div className="space-y-1 text-caption">
                                                            {rowProbe ? (
                                                                rowProbe.ok ? (
                                                                    <div className="text-success-fg">
                                                                        {t("webResearchAdmin.probeSuccess", {
                                                                            latency: rowProbe.latencyMs,
                                                                            count: rowProbe.resultCount,
                                                                        })}
                                                                    </div>
                                                                ) : (
                                                                    <div className="text-danger-fg">
                                                                        {rowProbe.message}
                                                                    </div>
                                                                )
                                                            ) : row.lastError ? (
                                                                <div className="text-danger-fg">
                                                                    {row.lastError}
                                                                </div>
                                                            ) : row.lastUsedAt ? (
                                                                <div className="text-ink-muted">
                                                                    {t("webResearchAdmin.lastUsedAt", {
                                                                        time: formatShortTime(row.lastUsedAt),
                                                                    })}
                                                                </div>
                                                            ) : (
                                                                <div className="text-ink-muted">
                                                                    {t("webResearchAdmin.neverUsed")}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Col 5: Web Actions */}
                                                    <td className="px-4 py-3.5 text-right align-middle sm:pr-5">
                                                        <div className="inline-flex items-center justify-end gap-1.5">
                                                            <Button
                                                                size="sm"
                                                                variant={
                                                                    q.consoleSessionExpired
                                                                        ? "ink"
                                                                        : "outline"
                                                                }
                                                                loading={busyAction === `console:${row.id}`}
                                                                disabled={!!busyAction || !settings?.encryptionReady}
                                                                onClick={() => void handleAuthorizeConsoleClick(row)}
                                                            >
                                                                <ShieldCheck size={13} className="mr-1" />
                                                                {q.consoleSessionExpired
                                                                    ? t("webResearchAdmin.consoleReauthorizeBtn")
                                                                    : t("webResearchAdmin.consoleAuthorizeBtn")}
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                loading={busyAction === `test:${row.id}`}
                                                                disabled={!!busyAction}
                                                                onClick={() => void handleTestKey(row)}
                                                            >
                                                                {t("webResearchAdmin.test")}
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                loading={busyAction === `toggle:${row.id}`}
                                                                disabled={!!busyAction}
                                                                onClick={() => handleToggleKey(row)}
                                                            >
                                                                {row.enabled
                                                                    ? t("webResearchAdmin.disableKey")
                                                                    : t("webResearchAdmin.enableKey")}
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                aria-label={t("webResearchAdmin.editKey")}
                                                                disabled={!!busyAction}
                                                                onClick={() => openEditModal(row)}
                                                            >
                                                                <Pencil size={14} />
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                aria-label={t("webResearchAdmin.deleteKey")}
                                                                disabled={!!busyAction}
                                                                onClick={() => setDeleteTarget(row)}
                                                                className="text-danger-fg hover:text-danger-fg"
                                                            >
                                                                <Trash2 size={14} />
                                                            </Button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Add / Edit Key Modal */}
            <Modal
                isOpen={!!modalState}
                onClose={() => {
                    if (!busyAction) setModalState(null);
                }}
                title={
                    modalState?.mode === "edit"
                        ? t("webResearchAdmin.editKeyTitle")
                        : t("webResearchAdmin.addKeyTitle")
                }
                width="max-w-lg"
                height={480}
                closeOnOutsideClick={!busyAction}
                hideCloseButton={!!busyAction}
                footer={
                    <div className="flex justify-end gap-2">
                        <Button
                            variant="outline"
                            disabled={!!busyAction}
                            onClick={() => setModalState(null)}
                        >
                            {t("webResearchAdmin.cancel")}
                        </Button>
                        <Button
                            type="submit"
                            form="tavily-key-modal-form"
                            variant="ink"
                            loading={busyAction === "modalSave"}
                            disabled={
                                !!busyAction ||
                                !modalState?.name.trim() ||
                                (modalState?.mode === "create" &&
                                    !modalState?.apiKey.trim())
                            }
                        >
                            {t("webResearchAdmin.save")}
                        </Button>
                    </div>
                }
            >
                {modalState ? (
                    <form
                        id="tavily-key-modal-form"
                        className="space-y-4"
                        onSubmit={handleModalSubmit}
                    >
                        <FormField
                            htmlFor="tavily-key-name"
                            label={t("webResearchAdmin.keyNameLabel")}
                        >
                            <input
                                id="tavily-key-name"
                                className={formInputCls}
                                maxLength={60}
                                required
                                disabled={!!busyAction}
                                placeholder={t("webResearchAdmin.keyNamePlaceholder")}
                                value={modalState.name}
                                onChange={(e) =>
                                    setModalState((cur) => ({
                                        ...cur,
                                        name: e.target.value,
                                    }))
                                }
                            />
                        </FormField>

                        <FormField
                            htmlFor="tavily-key-secret"
                            label={t("webResearchAdmin.apiKey")}
                            hint={
                                modalState.mode === "edit"
                                    ? t("webResearchAdmin.keySecretEditHint")
                                    : t("webResearchAdmin.needKey")
                            }
                        >
                            <PasswordInput
                                id="tavily-key-secret"
                                autoComplete="new-password"
                                spellCheck={false}
                                maxLength={1000}
                                required={modalState.mode === "create"}
                                disabled={!!busyAction}
                                maskedHint={
                                    modalState.mode === "edit"
                                        ? modalState.apiKeyHint
                                        : null
                                }
                                placeholder={t(
                                    modalState.mode === "edit"
                                        ? "webResearchAdmin.keySaved"
                                        : "webResearchAdmin.keyPlaceholder",
                                )}
                                value={modalState.apiKey}
                                onChange={(e) =>
                                    setModalState((cur) => ({
                                        ...cur,
                                        apiKey: e.target.value,
                                    }))
                                }
                            />
                        </FormField>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <FormField
                                htmlFor="tavily-key-order"
                                label={t("webResearchAdmin.keyPriorityLabel")}
                            >
                                <input
                                    id="tavily-key-order"
                                    type="number"
                                    min={0}
                                    max={999}
                                    className={formInputCls}
                                    disabled={!!busyAction}
                                    value={modalState.sortOrder}
                                    onChange={(e) =>
                                        setModalState((cur) => ({
                                            ...cur,
                                            sortOrder: e.target.value,
                                        }))
                                    }
                                />
                            </FormField>

                            <FormField label={t("webResearchAdmin.keyStatusLabel")}>
                                <CustomSelect
                                    value={modalState.enabled}
                                    disabled={!!busyAction}
                                    options={[
                                        {
                                            value: "true",
                                            label: t("webResearchAdmin.statusEnabled"),
                                        },
                                        {
                                            value: "false",
                                            label: t("webResearchAdmin.statusDisabled"),
                                        },
                                    ]}
                                    onChange={(val) =>
                                        setModalState((cur) => ({
                                            ...cur,
                                            enabled: val,
                                        }))
                                    }
                                />
                            </FormField>
                        </div>
                    </form>
                ) : null}
            </Modal>

            {/* Console Session Authorization Modal (Fallback / Re-auth) */}
            <Modal
                isOpen={!!consoleModal}
                onClose={() => {
                    if (!busyAction) setConsoleModal(null);
                }}
                title={t("webResearchAdmin.consoleAuthModalTitle")}
                width="max-w-lg"
                height={520}
                closeOnOutsideClick={!busyAction}
                hideCloseButton={!!busyAction}
                footer={
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        {consoleModal?.row?.quota?.consoleAuthorized ? (
                            <Button
                                variant="ghost"
                                size="sm"
                                disabled={!!busyAction}
                                onClick={() => void handleClearConsoleAuth()}
                                className="text-danger-fg hover:text-danger-fg"
                            >
                                {t("webResearchAdmin.consoleAuthClear")}
                            </Button>
                        ) : (
                            <span />
                        )}
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                disabled={!!busyAction}
                                onClick={() => setConsoleModal(null)}
                            >
                                {t("webResearchAdmin.cancel")}
                            </Button>
                            <Button
                                type="submit"
                                form="tavily-console-auth-form"
                                variant="ink"
                                loading={
                                    busyAction ===
                                    `console:${consoleModal?.row?.id}`
                                }
                                disabled={
                                    !!busyAction ||
                                    !consoleModal?.manualInput.trim()
                                }
                            >
                                {t("webResearchAdmin.consoleAuthManualSubmit")}
                            </Button>
                        </div>
                    </div>
                }
            >
                {consoleModal ? (
                    <div className="space-y-4">
                        <p className="text-caption text-ink-secondary">
                            {t("webResearchAdmin.consoleAuthModalDesc")}
                        </p>
                        <div className="rounded-card border border-border bg-surface p-3.5 text-caption text-ink-secondary">
                            <p>
                                {consoleModal.connectorReady
                                    ? t("webResearchAdmin.consoleAuthExtReady")
                                    : t("webResearchAdmin.consoleAuthExtMissing")}
                            </p>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                <Button
                                    size="sm"
                                    variant="ink"
                                    loading={
                                        busyAction ===
                                        `console:${consoleModal.row.id}`
                                    }
                                    disabled={!!busyAction}
                                    onClick={() =>
                                        void handleAuthorizeConsoleClick(
                                            consoleModal.row,
                                        )
                                    }
                                >
                                    <ShieldCheck size={14} className="mr-1.5" />
                                    {t("webResearchAdmin.consoleAuthOneClick")}
                                </Button>
                                <a
                                    className="inline-flex h-8 items-center gap-1 rounded-menu-item border border-border bg-surface-elevated px-2.5 text-caption font-medium text-ink-secondary hover:border-border-strong hover:text-ink"
                                    href={
                                        settings?.consoleUrl ||
                                        "https://app.tavily.com/home"
                                    }
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    {t("webResearchAdmin.openConsole")}
                                    <ExternalLink size={12} />
                                </a>
                            </div>
                        </div>

                        <form
                            id="tavily-console-auth-form"
                            className="space-y-2"
                            onSubmit={handleManualConsoleSubmit}
                        >
                            <FormField
                                htmlFor="tavily-console-session-input"
                                label={t("webResearchAdmin.consoleAuthManualLabel")}
                            >
                                <textarea
                                    id="tavily-console-session-input"
                                    rows={5}
                                    spellCheck={false}
                                    disabled={!!busyAction}
                                    className={`${formInputCls} h-auto py-2 font-mono text-micro`}
                                    placeholder={t(
                                        "webResearchAdmin.consoleAuthManualPlaceholder",
                                    )}
                                    value={consoleModal.manualInput}
                                    onChange={(e) =>
                                        setConsoleModal((cur) => ({
                                            ...cur,
                                            manualInput: e.target.value,
                                        }))
                                    }
                                />
                            </FormField>
                        </form>
                    </div>
                ) : null}
            </Modal>

            {/* Delete Key Confirm Modal */}
            <ConfirmModal
                isOpen={!!deleteTarget}
                onClose={() => {
                    if (!busyAction) setDeleteTarget(null);
                }}
                title={t("webResearchAdmin.deleteKeyTitle")}
                message={t("webResearchAdmin.deleteKeyMessage", {
                    name: deleteTarget?.name || "",
                })}
                confirming={busyAction === `delete:${deleteTarget?.id}`}
                onConfirm={() => void handleConfirmDelete()}
            />
        </div>
    );
}
