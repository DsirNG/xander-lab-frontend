import { Fragment, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronRight } from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import { formInputSmCls } from "@shared/ui/forms/formStyles";
import { adminService } from "../services/adminService";
import { useAdminResource } from "../hooks/useAdminResource";
import { LoadError, OperationsHeader, PeriodSelect } from "../components/OperationsUI";

const loader = (params, config) => adminService.generationTasks(params, config);
const pretty = (value) => JSON.stringify(value ?? null, null, 2);
const getOutcome = (record) => record.outcome && typeof record.outcome === "object" ? record.outcome : {};
const getResult = (record) => {
    const outcome = getOutcome(record);
    return outcome.result && typeof outcome.result === "object" ? outcome.result : {};
};
const getImages = (result) => Array.isArray(result.images) ? result.images : result.url ? [result] : [];

export default function AdminGenerationTasksPage() {
    const { t, i18n } = useTranslation();
    const [search, setSearch] = useSearchParams();
    const [days, setDays] = useState(30);
    const [page, setPage] = useState(1);
    const size = 20;
    const [expanded, setExpanded] = useState(null);
    const userId = search.get("userId") || "";
    const params = useMemo(() => ({ days, page, size, ...(userId ? { userId } : {}) }), [days, page, size, userId]);
    const { data, loading, error, reload } = useAdminResource(loader, params);
    const records = data?.records || [];
    const totalPages = Math.max(1, Math.ceil((data?.total || 0) / size));
    const when = (value) => value ? new Date(value).toLocaleString(i18n.language) : "—";
    const isFailed = (record) => Boolean(getOutcome(record).error);

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col">
            <OperationsHeader title={t("admin.ops.generationTasks")} description={t("admin.ops.generationTasksHint")} reload={reload} loading={loading}>
                <label className="text-caption text-ink-muted">
                    <span className="sr-only">{t("admin.ops.userFilter")}</span>
                    <input aria-label={t("admin.ops.userFilter")} type="number" min="1" placeholder={t("admin.ops.userFilter")} className={`${formInputSmCls} w-36`} value={userId}
                        onChange={(event) => {
                            const next = new URLSearchParams(search);
                            if (event.target.value) next.set("userId", event.target.value);
                            else next.delete("userId");
                            setSearch(next, { replace: true });
                            setPage(1);
                        }} />
                </label>
                <PeriodSelect days={days} onChange={(value) => { setDays(value); setPage(1); }} />
            </OperationsHeader>
            <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-6">
                {error ? <LoadError reload={reload} /> : null}
                <div className="mb-3 text-caption text-ink-muted">{t("admin.ops.generationTaskTotal", { count: data?.total || 0 })}</div>
                <div className="overflow-hidden rounded-2xl border border-border bg-canvas">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[820px] text-left text-caption">
                            <thead className="bg-surface-muted text-ink-muted"><tr>
                                <th className="w-10 px-3 py-3" />
                                <th className="px-3 py-3">{t("admin.ops.recordId")}</th>
                                <th className="px-3 py-3">{t("admin.ops.user")}</th>
                                <th className="px-3 py-3">{t("admin.ops.kind")}</th>
                                <th className="px-3 py-3">{t("admin.ops.state")}</th>
                                <th className="px-3 py-3">{t("admin.ops.createdAt")}</th>
                            </tr></thead>
                            <tbody className="divide-y divide-border">
                                {!loading && records.length === 0 ? <tr><td colSpan="6" className="px-4 py-12 text-center text-ink-muted">{t("admin.ops.empty")}</td></tr> : null}
                                {records.map((record) => {
                                    const open = expanded === record.id;
                                    const result = getResult(record);
                                    const images = getImages(result);
                                    const upstreamRequests = result.images?.map((image) => image.upstreamRequest).filter(Boolean) || (result.upstreamRequest ? [result.upstreamRequest] : []);
                                    const upstreamResponses = result.images?.map((image) => image.upstreamResponse).filter(Boolean) || (result.upstreamResponse ? [result.upstreamResponse] : []);
                                    return <Fragment key={record.id}>
                                        <tr className="cursor-pointer hover:bg-surface-muted/50" onClick={() => setExpanded(open ? null : record.id)}>
                                            <td className="px-3 py-3">{open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</td>
                                            <td className="px-3 py-3">#{record.id}</td>
                                            <td className="px-3 py-3" onClick={(event) => event.stopPropagation()}>{record.userId ? <Link className="underline" to={`/admin/users/${record.userId}`}>#{record.userId}</Link> : "—"}</td>
                                            <td className="px-3 py-3">{record.tool || "image_generate"}</td>
                                            <td className={`px-3 py-3 ${isFailed(record) ? "text-danger-fg" : "text-success-fg"}`}>{isFailed(record) ? t("admin.ops.status.FAILED") : images.length ? t("admin.ops.status.SUCCEEDED") : t("admin.ops.status.RUNNING")}</td>
                                            <td className="px-3 py-3">{when(record.createdAt)}</td>
                                        </tr>
                                        {open ? <tr><td colSpan="6" className="bg-surface-muted/40 p-4 sm:p-6">
                                            <div className="grid gap-4 lg:grid-cols-2">
                                                <section><h3 className="mb-2 font-semibold">{t("admin.ops.requestParams")}</h3><pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-canvas p-3 text-micro">{pretty(record.request)}</pre></section>
                                                <section><h3 className="mb-2 font-semibold">{t("admin.ops.upstreamRequest")}</h3><pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-canvas p-3 text-micro">{pretty(upstreamRequests.length ? upstreamRequests : getOutcome(record).error ? { error: getOutcome(record).error } : null)}</pre></section>
                                                <section><h3 className="mb-2 font-semibold">{t("admin.ops.upstreamResponse")}</h3><pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-canvas p-3 text-micro">{pretty(upstreamResponses.length ? upstreamResponses : getOutcome(record).error || getOutcome(record))}</pre></section>
                                                <section><h3 className="mb-2 font-semibold">{t("admin.ops.responseResult")}</h3><pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-canvas p-3 text-micro">{pretty(result)}</pre></section>
                                            </div>
                                            {images.length ? <div className="mt-5"><h3 className="mb-3 font-semibold">{t("admin.ops.generatedImages", { count: images.length })}</h3><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{images.map((image, index) => image.url ? <a key={image.assetId || image.url || index} href={image.url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl border border-border bg-canvas"><img src={image.url} alt={image.title || `${t("admin.ops.generatedImage")} ${index + 1}`} loading="lazy" className="aspect-square w-full object-cover" /><div className="truncate p-2 text-micro">{image.title || `${t("admin.ops.generatedImage")} ${index + 1}`}</div></a> : null)}</div></div> : null}
                                        </td></tr> : null}
                                    </Fragment>;
                                })}
                            </tbody>
                        </table>
                    </div>
                    <div className="flex items-center justify-between border-t border-border px-4 py-3 text-caption">
                        <span>{t("admin.ops.pageInfo", { page, pages: totalPages })}</span>
                        <div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>{t("admin.ops.previousPage")}</Button><Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)}>{t("admin.ops.nextPage")}</Button></div>
                    </div>
                </div>
            </div>
        </div>
    );
}
