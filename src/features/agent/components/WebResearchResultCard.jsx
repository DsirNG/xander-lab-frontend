import { ExternalLink, Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { webResearchResult } from "./webResearch";

const timeValue = (value, language) => {
    const date = new Date(value ?? "");
    return Number.isFinite(date.getTime()) ? date.toLocaleString(language, { dateStyle: "medium", timeStyle: "short" }) : "";
};

/** Public evidence is plain text with explicit source links, shared by live and restored results. */
export default function WebResearchResultCard({ tool, result }) {
    const { t, i18n } = useTranslation();
    const { sources, failed, errorCode, query } = webResearchResult(result);
    return (
        <section className="min-w-0 rounded-card border border-border bg-canvas p-4 text-body text-ink" aria-label={t("webResearch.sources")}>
            <div className="flex min-w-0 items-center gap-2 font-semibold">
                <Globe className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <span>{t(tool === "search_web" ? "webResearch.search" : "webResearch.read")}</span>
                <span className="ml-auto shrink-0 text-caption font-normal text-ink-muted">{t("webResearch.sourceCount", { count: sources.length })}</span>
            </div>
            {query ? <p className="mt-2 break-words text-caption text-ink-secondary">{query}</p> : null}
            {failed ? (
                <p role="alert" className="mt-2 text-caption text-danger">{t(`webResearch.errors.${errorCode}`, { defaultValue: t("webResearch.failed") })}</p>
            ) : sources.length === 0 ? (
                <p className="mt-2 text-caption text-ink-muted">{t("webResearch.empty")}</p>
            ) : null}
            <ol className="mt-2 max-h-96 space-y-3 overflow-y-auto overscroll-contain">
                {sources.map((source, index) => {
                    const published = timeValue(source.publishedAt, i18n.language);
                    const retrieved = timeValue(source.retrievedAt, i18n.language);
                    return (
                        <li key={source.sourceId} className="min-w-0 border-t border-border pt-3">
                            <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-start gap-2 rounded-control text-accent hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
                                <span className="shrink-0 text-caption tabular-nums">{index + 1}.</span>
                                <span className="min-w-0 break-words">{source.title || new URL(source.url).hostname}</span>
                                <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            </a>
                            <p className="mt-1 break-all text-micro text-ink-muted">{new URL(source.url).hostname}</p>
                            {source.snippet ? <p className="mt-1 whitespace-pre-wrap break-words text-caption text-ink-secondary">{source.snippet}</p> : null}
                            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-micro text-ink-muted">
                                <span>{published ? t("webResearch.published", { time: published }) : t("webResearch.unknownDate")}</span>
                                {retrieved ? <span>{t("webResearch.retrieved", { time: retrieved })}</span> : null}
                            </div>
                            {source.content ? (
                                <details className="mt-2 text-caption">
                                    <summary className="cursor-pointer text-ink-secondary focus-visible:outline focus-visible:outline-accent">{t("webResearch.excerpt")}</summary>
                                    <p className="mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap break-words text-ink-secondary">{source.content}</p>
                                    {source.truncated ? <p className="mt-1 text-micro text-ink-muted">{t("webResearch.truncated")}</p> : null}
                                </details>
                            ) : null}
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
