import { Link } from "react-router-dom";
import { useAdminResource } from "../hooks/useAdminResource";
import { Metric, LoadError } from "../components/OperationsUI";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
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

    if (loading) return <LoadingSpinner fullScreen />;
    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col">
            <div className="shrink-0 border-b border-border px-4 py-5 sm:px-6">
                <h1 className="text-title text-ink">
                    {t("webResearchAdmin.title")}
                </h1>
                <p className="mt-2 max-w-3xl text-caption text-ink-muted">
                    {t("webResearchAdmin.description")}
                </p>
            </div>
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
                <section className="space-y-3">
                    <div className="text-title text-ink">
                        {t("admin.ops.searchMetrics")}
                    </div>
                    <div className="text-caption text-ink-muted">
                        {t("admin.ops.searchMetricsHint")}
                    </div>
                    {metrics.error && <LoadError reload={metrics.reload} />}
                    <div className="grid gap-3 sm:grid-cols-3">
                        {["search_web", "read_webpage", "search_images"].map(
                            (feature) => (
                                <Metric
                                    key={feature}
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
                    </div>
                    <div className="text-caption text-ink-muted">
                        {t("admin.ops.searchQuota")}
                    </div>
                    {settings?.budgets && (
                        <div className="text-caption text-ink-muted">
                            {t("admin.ops.searchBudgets", settings.budgets)}
                        </div>
                    )}
                    <Link
                        className="inline-block text-caption text-ink underline"
                        to="/admin/tasks?owner=agent&scope=search"
                    >
                        {t("admin.ops.searchRecords")}
                    </Link>
                </section>
                {error ? (
                    <p role="alert" className="mb-4 text-caption text-danger">
                        {t(`webResearchAdmin.${error}`)}
                    </p>
                ) : null}
                {!settings ? (
                    <Button onClick={() => setReload((value) => value + 1)}>
                        {t("webResearchAdmin.retry")}
                    </Button>
                ) : (
                    <form
                        className="flex w-full flex-col gap-5 rounded-panel border border-border bg-canvas p-4 sm:p-6"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void submit("save");
                        }}
                    >
                        <div>
                            <span className="text-caption text-ink-muted">
                                {t("webResearchAdmin.provider")}
                            </span>
                            <p className="mt-1 text-body font-semibold text-ink">
                                Tavily
                            </p>
                        </div>
                        <label className="flex items-center gap-3 text-body text-ink">
                            <input
                                type="checkbox"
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
                        <FormField
                            htmlFor="agent-web-api-key"
                            label={t("webResearchAdmin.apiKey")}
                            hint={t(
                                settings.apiKeyConfigured
                                    ? "webResearchAdmin.keepKey"
                                    : "webResearchAdmin.needKey",
                            )}
                        >
                            <PasswordInput
                                id="agent-web-api-key"
                                autoComplete="new-password"
                                spellCheck={false}
                                value={apiKey}
                                maxLength={1000}
                                disabled={!!pending || clearApiKey}
                                maskedHint={
                                    !clearApiKey ? settings.apiKeyHint : null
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
                            <label className="flex items-start gap-3 text-caption text-ink-secondary">
                                <input
                                    type="checkbox"
                                    checked={clearApiKey}
                                    disabled={!!pending}
                                    onChange={(event) => {
                                        setClearApiKey(event.target.checked);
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
                                className="text-caption text-warning-fg"
                            >
                                {t("webResearchAdmin.encryptionMissing")}
                            </p>
                        ) : null}
                        <p className="text-caption text-ink-muted">
                            {t("webResearchAdmin.budget")}
                        </p>
                        <p className="text-caption text-ink-muted">
                            {t("webResearchAdmin.probeHint")}
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <Button
                                type="submit"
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
                                variant="secondary"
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
                    </form>
                )}
            </div>
        </div>
    );
}
