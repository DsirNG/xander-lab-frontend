import { Link } from "react-router-dom";
import { useAdminResource } from "../hooks/useAdminResource";
import {
    Metric,
    MetricStrip,
    LoadError,
    OperationsHeader,
} from "../components/OperationsUI";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import { adminService } from "../services/adminService";

const searchParams = { days: 30, size: 1, scope: "search" };
const loadSearchMetrics = (params, config) =>
    adminService.operations("agent", params, config);

/** Platform-wide web research settings; saved credentials are never returned to the browser. */
export default function AdminAgentWebSearchPage() {
    const { t } = useTranslation();
    const metrics = useAdminResource(loadSearchMetrics, searchParams);
    const [settings, setSettings] = useState(null);
    const [loading, setLoading] = useState(true);
    const [reload, setReload] = useState(0);
    const [enabled, setEnabled] = useState(false);
    const [apiKey, setApiKey] = useState("");
    const [clearApiKey, setClearApiKey] = useState(false);
    const [pending, setPending] = useState("");
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [probe, setProbe] = useState(null);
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
                setEnabled(data.enabled);
            })
            .catch(() => {
                if (!controller.signal.aborted) setError("loadFailed");
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [reload]);

    const dirty =
        settings &&
        (enabled !== settings.enabled || !!apiKey.trim() || clearApiKey);
    const submit = async (kind) => {
        if (lock.current || !settings || lifetime.current?.signal.aborted)
            return;
        lock.current = true;
        setPending(kind);
        setError("");
        setNotice("");
        setProbe(null);
        const signal = lifetime.current.signal;
        try {
            if (kind === "save") {
                const data = await adminService.saveAgentWebSearch(
                    {
                        enabled,
                        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
                        clearApiKey,
                    },
                    { _silent: true, signal },
                );
                if (signal.aborted) return;
                setSettings(data);
                setEnabled(data.enabled);
                setApiKey("");
                setClearApiKey(false);
                setNotice("saved");
            } else {
                const data = await adminService.testAgentWebSearch({
                    _silent: true,
                    signal,
                });
                if (!signal.aborted) setProbe(data);
            }
        } catch {
            if (!signal.aborted)
                setError(kind === "save" ? "saveFailed" : "probeFailed");
        } finally {
            lock.current = false;
            if (!signal.aborted) setPending("");
        }
    };

    if (loading) return <PageSkeleton variant="form" />;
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
                <Link
                    className="inline-flex h-9 items-center rounded-menu-item border border-border bg-surface-elevated px-3 text-caption font-medium text-ink-secondary shadow-subtle transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink"
                    to="/admin/tasks?owner=agent&scope=search"
                >
                    {t("admin.ops.searchRecords")}
                </Link>
            <Link to="/admin/search-defaults" className="text-caption font-medium text-ink-secondary underline underline-offset-4">{t("admin.settings.titles.search")}</Link>
            </OperationsHeader>

            <div className="min-h-0 flex-1 overflow-y-auto">
                {/* Flush 3-col search call metrics — zero outer card border */}
                {metrics.error ? (
                    <div className="border-b border-border-subtle p-4 sm:px-6">
                        <LoadError reload={metrics.reload} />
                    </div>
                ) : (
                    <MetricStrip flush cols="sm:grid-cols-3">
                        {["search_web", "read_webpage", "search_images"].map(
                            (feature) => (
                                <Metric
                                    key={feature}
                                    borderless
                                    label={feature}
                                    value={
                                        metrics.data
                                            ? metrics.data.breakdown?.find(
                                                  (row) =>
                                                      row.feature === feature,
                                              )?.calls || 0
                                            : null
                                    }
                                    hint={t("admin.ops.days", { count: 30 })}
                                />
                            ),
                        )}
                    </MetricStrip>
                )}

                <div className="border-b border-border-subtle bg-surface/50 px-4 py-2.5 text-micro text-ink-muted sm:px-6">
                    <span>{t("admin.ops.searchMetricsHint")}</span>
                    <span className="mx-2 text-ink-faint">·</span>
                    <span>{t("admin.ops.searchQuota")}</span>
                    {settings?.budgets ? (
                        <>
                            <span className="mx-2 text-ink-faint">·</span>
                            <span>
                                {t("admin.ops.searchBudgets", settings.budgets)}
                            </span>
                        </>
                    ) : null}
                </div>

                {error ? (
                    <div className="border-b border-border-subtle px-4 py-3 sm:px-6">
                        <p
                            role="alert"
                            className="text-caption font-medium text-danger-fg"
                        >
                            {t(`webResearchAdmin.${error}`)}
                        </p>
                    </div>
                ) : null}

                {!settings ? (
                    <div className="p-4 sm:p-6">
                        <Button onClick={() => setReload((value) => value + 1)}>
                            {t("webResearchAdmin.retry")}
                        </Button>
                    </div>
                ) : (
                    <form
                        className="divide-y divide-border-subtle"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void submit("save");
                        }}
                    >
                        {/* Row 1: Provider & Enable Toggle */}
                        <div className="grid gap-4 px-4 py-5 sm:px-6 lg:grid-cols-12">
                            <div className="lg:col-span-4">
                                <div className="text-caption font-semibold text-ink">
                                    {t("webResearchAdmin.provider")} · Tavily
                                </div>
                                <p className="mt-1 text-micro leading-relaxed text-ink-muted">
                                    {t("webResearchAdmin.budget")}
                                </p>
                            </div>
                            <div className="flex flex-col justify-center gap-3 lg:col-span-8 lg:max-w-xl">
                                <label className="flex cursor-pointer items-center gap-3 text-body font-medium text-ink">
                                    <input
                                        type="checkbox"
                                        className="h-4 w-4 rounded border-border accent-ink"
                                        checked={enabled}
                                        disabled={!!pending}
                                        onChange={(event) => {
                                            setEnabled(event.target.checked);
                                            setNotice("");
                                            setProbe(null);
                                        }}
                                    />
                                    {t("webResearchAdmin.enabled")}
                                </label>
                            </div>
                        </div>

                        {/* Row 2: API Key */}
                        <div className="grid gap-4 px-4 py-5 sm:px-6 lg:grid-cols-12">
                            <div className="lg:col-span-4">
                                <div className="text-caption font-semibold text-ink">
                                    {t("webResearchAdmin.apiKey")}
                                </div>
                                <p className="mt-1 text-micro leading-relaxed text-ink-muted">
                                    {t(
                                        settings.apiKeyConfigured
                                            ? "webResearchAdmin.keepKey"
                                            : "webResearchAdmin.needKey",
                                    )}
                                </p>
                            </div>
                            <div className="space-y-3 lg:col-span-8 lg:max-w-xl">
                                <FormField
                                    htmlFor="agent-web-api-key"
                                    label={t("webResearchAdmin.apiKey")}
                                >
                                    <PasswordInput
                                        id="agent-web-api-key"
                                        autoComplete="new-password"
                                        spellCheck={false}
                                        value={apiKey}
                                        maxLength={1000}
                                        disabled={!!pending || clearApiKey}
                                        maskedHint={
                                            !clearApiKey
                                                ? settings.apiKeyHint
                                                : null
                                        }
                                        placeholder={t(
                                            settings.apiKeyConfigured
                                                ? "webResearchAdmin.keySaved"
                                                : "webResearchAdmin.keyPlaceholder",
                                        )}
                                        onChange={(event) => {
                                            setApiKey(event.target.value);
                                            setNotice("");
                                            setProbe(null);
                                        }}
                                    />
                                </FormField>
                                {settings.apiKeyConfigured ? (
                                    <label className="flex cursor-pointer items-start gap-2.5 text-caption text-ink-secondary">
                                        <input
                                            type="checkbox"
                                            className="mt-0.5 h-4 w-4 rounded border-border accent-ink"
                                            checked={clearApiKey}
                                            disabled={!!pending}
                                            onChange={(event) => {
                                                setClearApiKey(
                                                    event.target.checked,
                                                );
                                                if (event.target.checked) {
                                                    setEnabled(false);
                                                    setApiKey("");
                                                }
                                                setNotice("");
                                                setProbe(null);
                                            }}
                                        />
                                        {t("webResearchAdmin.clearKey")}
                                    </label>
                                ) : null}
                                {!settings.encryptionReady ? (
                                    <p
                                        role="status"
                                        className="rounded-control bg-warning-soft px-3 py-2 text-caption text-warning-fg"
                                    >
                                        {t("webResearchAdmin.encryptionMissing")}
                                    </p>
                                ) : null}
                            </div>
                        </div>

                        {/* Row 3: Probe & Actions */}
                        <div className="grid gap-4 px-4 py-5 sm:px-6 lg:grid-cols-12">
                            <div className="lg:col-span-4">
                                <div className="text-caption font-semibold text-ink">
                                    {t("webResearchAdmin.test")}
                                </div>
                                <p className="mt-1 text-micro leading-relaxed text-ink-muted">
                                    {t("webResearchAdmin.probeHint")}
                                </p>
                            </div>
                            <div className="space-y-3 lg:col-span-8 lg:max-w-xl">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <Button
                                        type="submit"
                                        variant="ink"
                                        loading={pending === "save"}
                                        disabled={
                                            !!pending ||
                                            !dirty ||
                                            (enabled &&
                                                !settings.apiKeyConfigured &&
                                                !apiKey.trim()) ||
                                            (!!apiKey.trim() &&
                                                !settings.encryptionReady)
                                        }
                                    >
                                        {t("webResearchAdmin.save")}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        loading={pending === "probe"}
                                        disabled={
                                            !!pending ||
                                            !!dirty ||
                                            !settings.enabled ||
                                            !settings.apiKeyConfigured
                                        }
                                        onClick={() => void submit("probe")}
                                    >
                                        {t("webResearchAdmin.test")}
                                    </Button>
                                </div>
                                {notice ? (
                                    <p
                                        role="status"
                                        className="text-caption text-success-fg"
                                    >
                                        {t(`webResearchAdmin.${notice}`)}
                                    </p>
                                ) : null}
                                {probe?.ok ? (
                                    <p
                                        role="status"
                                        className="text-caption text-success-fg"
                                    >
                                        {t("webResearchAdmin.probeSuccess", {
                                            latency: probe.latencyMs,
                                            count: probe.resultCount,
                                        })}
                                    </p>
                                ) : null}
                            </div>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
