import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronRight, ExternalLink } from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import Drawer from "@shared/ui/overlays/Drawer";
import { formInputSmCls } from "@shared/ui/forms/formStyles";
import { adminService } from "../services/adminService";
import { useAdminResource } from "../hooks/useAdminResource";
import {
    LoadError,
    OperationsHeader,
    PeriodSelect,
    StatusLabel,
} from "../components/OperationsUI";

const loader = (params, config) => adminService.generationTasks(params, config);
const pretty = (value) => JSON.stringify(value ?? null, null, 2);
const getOutcome = (record) =>
    record.outcome && typeof record.outcome === "object" ? record.outcome : {};
const getResult = (record) => {
    const outcome = getOutcome(record);
    return outcome.result && typeof outcome.result === "object"
        ? outcome.result
        : {};
};
const getImages = (result) =>
    Array.isArray(result.images) ? result.images : result.url ? [result] : [];

export default function AdminGenerationTasksPage() {
    const { t, i18n } = useTranslation();
    const [search, setSearch] = useSearchParams();
    const [days, setDays] = useState(30);
    const [page, setPage] = useState(1);
    const size = 20;
    const [selectedRecord, setSelectedRecord] = useState(null);
    const [activePayloadTab, setActivePayloadTab] = useState("request");
    const userId = search.get("userId") || "";
    const params = useMemo(
        () => ({ days, page, size, ...(userId ? { userId } : {}) }),
        [days, page, size, userId],
    );
    const { data, loading, error, reload } = useAdminResource(loader, params);
    const records = data?.records || [];
    const totalPages = Math.max(1, Math.ceil((data?.total || 0) / size));
    const when = (value) =>
        value ? new Date(value).toLocaleString(i18n.language) : "—";
    const isFailed = (record) => Boolean(getOutcome(record).error);
    const getRecordStatus = (record) => {
        if (isFailed(record)) return "FAILED";
        return getImages(getResult(record)).length ? "SUCCEEDED" : "RUNNING";
    };

    const inspected = useMemo(() => {
        if (!selectedRecord) return null;
        const result = getResult(selectedRecord);
        const images = getImages(result);
        const outcome = getOutcome(selectedRecord);
        const upstreamRequests =
            result.images
                ?.map((image) => image.upstreamRequest)
                .filter(Boolean) ||
            (result.upstreamRequest ? [result.upstreamRequest] : []);
        const upstreamResponses =
            result.images
                ?.map((image) => image.upstreamResponse)
                .filter(Boolean) ||
            (result.upstreamResponse ? [result.upstreamResponse] : []);
        return {
            result,
            images,
            tabs: [
                {
                    key: "request",
                    label: t("admin.ops.requestParams"),
                    content: selectedRecord.request,
                },
                {
                    key: "upstreamRequest",
                    label: t("admin.ops.upstreamRequest"),
                    content: upstreamRequests.length
                        ? upstreamRequests
                        : outcome.error
                          ? { error: outcome.error }
                          : null,
                },
                {
                    key: "upstreamResponse",
                    label: t("admin.ops.upstreamResponse"),
                    content: upstreamResponses.length
                        ? upstreamResponses
                        : outcome.error || outcome,
                },
                {
                    key: "response",
                    label: t("admin.ops.responseResult"),
                    content: result,
                },
            ],
        };
    }, [selectedRecord, t]);

    const currentTabData =
        inspected?.tabs.find((tab) => tab.key === activePayloadTab) ||
        inspected?.tabs[0];

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col">
            <OperationsHeader
                title={t("admin.ops.generationTasks")}
                description={t("admin.ops.generationTasksHint")}
                reload={reload}
                loading={loading}
            >
                <label className="text-caption text-ink-muted">
                    <span className="sr-only">{t("admin.ops.userFilter")}</span>
                    <input
                        aria-label={t("admin.ops.userFilter")}
                        type="number"
                        min="1"
                        placeholder={t("admin.ops.userFilter")}
                        className={`${formInputSmCls} w-36`}
                        value={userId}
                        onChange={(event) => {
                            const next = new URLSearchParams(search);
                            if (event.target.value)
                                next.set("userId", event.target.value);
                            else next.delete("userId");
                            setSearch(next, { replace: true });
                            setPage(1);
                        }}
                    />
                </label>
                <PeriodSelect
                    days={days}
                    onChange={(value) => {
                        setDays(value);
                        setPage(1);
                    }}
                />
            </OperationsHeader>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-4 sm:p-6">
                {error ? <LoadError reload={reload} /> : null}
                <div className="shrink-0 text-caption tabular-nums text-ink-muted">
                    {t("admin.ops.generationTaskTotal", {
                        count: data?.total || 0,
                    })}
                </div>
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-card border border-border bg-surface-elevated shadow-subtle">
                    <div className="min-h-0 flex-1 overflow-auto">
                        <table className="w-full min-w-[780px] text-left text-caption">
                            <thead className="sticky top-0 z-10 border-b border-border bg-surface text-micro font-medium text-ink-muted">
                                <tr>
                                    <th className="px-4 py-3 font-medium">
                                        {t("admin.ops.recordId")}
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        {t("admin.ops.user")}
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        {t("admin.ops.kind")}
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        {t("admin.ops.state")}
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        {t("admin.ops.createdAt")}
                                    </th>
                                    <th className="w-10 px-3 py-3" />
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border-subtle">
                                {!loading && records.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan="6"
                                            className="px-4 py-12 text-center text-ink-muted"
                                        >
                                            {t("admin.ops.empty")}
                                        </td>
                                    </tr>
                                ) : null}
                                {records.map((record) => {
                                    const active =
                                        selectedRecord?.id === record.id;
                                    return (
                                        <tr
                                            key={record.id}
                                            className={`cursor-pointer transition-colors hover:bg-surface-hover ${
                                                active ? "bg-surface-muted" : ""
                                            }`}
                                            onClick={() => {
                                                setSelectedRecord(record);
                                                setActivePayloadTab("request");
                                            }}
                                        >
                                            <td className="px-4 py-3 font-mono font-medium tabular-nums text-ink">
                                                #{record.id}
                                            </td>
                                            <td
                                                className="px-4 py-3"
                                                onClick={(event) =>
                                                    event.stopPropagation()
                                                }
                                            >
                                                {record.userId ? (
                                                    <Link
                                                        className="font-medium text-ink transition-colors hover:text-brand hover:underline underline-offset-4"
                                                        to={`/admin/users/${record.userId}`}
                                                    >
                                                        #{record.userId}
                                                    </Link>
                                                ) : (
                                                    "—"
                                                )}
                                            </td>
                                            <td className="px-4 py-3 font-mono text-micro text-ink-secondary">
                                                {record.tool || "image_generate"}
                                            </td>
                                            <td className="px-4 py-3">
                                                <StatusLabel
                                                    value={getRecordStatus(
                                                        record,
                                                    )}
                                                />
                                            </td>
                                            <td className="px-4 py-3 tabular-nums text-ink-muted">
                                                {when(record.createdAt)}
                                            </td>
                                            <td className="px-3 py-3 text-right text-ink-faint">
                                                <ChevronRight className="ml-auto h-4 w-4" />
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <div className="flex shrink-0 items-center justify-between border-t border-border-subtle bg-surface px-4 py-3 text-caption">
                        <span className="tabular-nums text-ink-muted">
                            {t("admin.ops.pageInfo", {
                                page,
                                pages: totalPages,
                            })}
                        </span>
                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page <= 1 || loading}
                                onClick={() => setPage((value) => value - 1)}
                            >
                                {t("admin.ops.previousPage")}
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page >= totalPages || loading}
                                onClick={() => setPage((value) => value + 1)}
                            >
                                {t("admin.ops.nextPage")}
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            <Drawer
                isOpen={Boolean(selectedRecord)}
                onClose={() => setSelectedRecord(null)}
                title={
                    selectedRecord
                        ? `#${selectedRecord.id} · ${selectedRecord.tool || "image_generate"}`
                        : ""
                }
                subtitle={
                    selectedRecord ? when(selectedRecord.createdAt) : undefined
                }
                width="max-w-2xl"
                footer={
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedRecord(null)}
                    >
                        {t("common.close")}
                    </Button>
                }
            >
                {selectedRecord && inspected ? (
                    <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface px-3.5 py-2.5 text-caption">
                            <div className="flex items-center gap-2.5">
                                <StatusLabel
                                    value={getRecordStatus(selectedRecord)}
                                />
                                {selectedRecord.userId ? (
                                    <Link
                                        className="font-medium text-ink transition-colors hover:text-brand hover:underline underline-offset-4"
                                        to={`/admin/users/${selectedRecord.userId}`}
                                    >
                                        {t("admin.ops.user")} #
                                        {selectedRecord.userId}
                                    </Link>
                                ) : null}
                            </div>
                            <span className="font-mono text-micro text-ink-faint">
                                {selectedRecord.tool || "image_generate"}
                            </span>
                        </div>

                        {inspected.images.length > 0 && (
                            <section className="space-y-2.5">
                                <h3 className="text-caption font-semibold text-ink">
                                    {t("admin.ops.generatedImages", {
                                        count: inspected.images.length,
                                    })}
                                </h3>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                    {inspected.images.map((image, index) =>
                                        image.url ? (
                                            <a
                                                key={
                                                    image.assetId ||
                                                    image.url ||
                                                    index
                                                }
                                                href={image.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="group overflow-hidden rounded-card border border-border bg-surface transition-colors hover:border-border-strong"
                                            >
                                                <img
                                                    src={image.url}
                                                    alt={
                                                        image.title ||
                                                        `${t("admin.ops.generatedImage")} ${index + 1}`
                                                    }
                                                    loading="lazy"
                                                    className="aspect-square w-full object-cover"
                                                />
                                                <div className="flex items-center justify-between gap-1 px-2.5 py-2 text-micro text-ink-secondary">
                                                    <span className="truncate">
                                                        {image.title ||
                                                            `${t("admin.ops.generatedImage")} ${index + 1}`}
                                                    </span>
                                                    <ExternalLink className="h-3 w-3 shrink-0 opacity-60 group-hover:opacity-100" />
                                                </div>
                                            </a>
                                        ) : null,
                                    )}
                                </div>
                            </section>
                        )}

                        <section className="space-y-3">
                            <div className="flex flex-wrap gap-1 rounded-control bg-surface-muted p-1">
                                {inspected.tabs.map((tab) => {
                                    const active =
                                        currentTabData?.key === tab.key;
                                    return (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={() =>
                                                setActivePayloadTab(tab.key)
                                            }
                                            className={`rounded-menu-item px-3 py-1.5 text-micro font-medium transition-colors ${
                                                active
                                                    ? "bg-surface-elevated text-ink shadow-subtle"
                                                    : "text-ink-muted hover:text-ink"
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    );
                                })}
                            </div>
                            <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-card border border-border bg-surface p-3.5 font-mono text-micro leading-relaxed text-ink-secondary">
                                {pretty(currentTabData?.content)}
                            </pre>
                        </section>
                    </div>
                ) : null}
            </Drawer>
        </div>
    );
}
