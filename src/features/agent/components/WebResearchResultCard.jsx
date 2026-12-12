import { useState } from "react";
import { AlertCircle, ChevronDown, ChevronRight, ExternalLink, Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { webResearchResult } from "./webResearch";

const timeValue = (value, language) => {
    const date = new Date(value ?? "");
    return Number.isFinite(date.getTime()) ? date.toLocaleString(language, { dateStyle: "medium", timeStyle: "short" }) : "";
};

const hostOf = (url) => {
    if (!url) return "";
    try {
        return new URL(url).hostname;
    } catch {
        return "";
    }
};

const badgeChar = (host) => {
    const clean = host.replace(/^www\./i, "");
    return (clean[0] || "W").toUpperCase();
};

const DomainBadges = ({ hosts }) => (
    <span className="inline-flex shrink-0 items-center -space-x-1" aria-hidden="true">
        {hosts.slice(0, 2).map((host, index) => (
            <span
                key={`${host}-${index}`}
                className={`inline-flex h-4 w-4 items-center justify-center rounded-full border border-canvas text-[10px] font-semibold ${
                    index === 0
                        ? "bg-ink text-canvas"
                        : "bg-surface-muted text-ink-secondary"
                }`}
            >
                {badgeChar(host)}
            </span>
        ))}
    </span>
);

/** Borderless expandable timeline row for search_web and read_webpage results. */
export default function WebResearchResultCard({ tool, result }) {
    const { t, i18n } = useTranslation();
    const [open, setOpen] = useState(false);
    const { sources, failed, errorCode, query, url } = webResearchResult(result);
    const isSearch = tool === "search_web";
    const errorText = t(`webResearch.errors.${errorCode}`, { defaultValue: t("webResearch.failed") });
    const uniqueHosts = [...new Set(sources.map((source) => hostOf(source.url)).filter(Boolean))];
    const targetHost = hostOf(url) || uniqueHosts[0] || "";
    const firstTitle = sources[0]?.title || targetHost;

    const summaryText = failed
        ? t(isSearch ? "webResearch.searchFailed" : "webResearch.readFailed")
        : isSearch
          ? query
              ? t("webResearch.searched", { value: query })
              : t("webResearch.searchedGeneric")
          : firstTitle
            ? t("webResearch.readDone", { value: firstTitle })
            : t("webResearch.readDoneGeneric");

    const Chevron = open ? ChevronDown : ChevronRight;

    return (
        <section
            className="w-full min-w-0 text-caption leading-5 text-ink-muted"
            aria-label={t("webResearch.sources")}
        >
            <button
                type="button"
                onClick={() => setOpen((current) => !current)}
                aria-expanded={open}
                className="group flex min-h-8 w-full min-w-0 items-center gap-2 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-surface-muted/50 hover:text-ink-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
                {failed ? (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-danger" aria-hidden="true" />
                ) : uniqueHosts.length > 0 ? (
                    <DomainBadges hosts={uniqueHosts} />
                ) : (
                    <Globe className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1 truncate">
                    <span className={failed ? "text-ink-secondary" : ""}>{summaryText}</span>
                    {failed && targetHost ? (
                        <span className="ml-1 text-ink-faint">{targetHost}</span>
                    ) : null}
                    {failed ? (
                        <span className="ml-1 text-danger">· {errorText}</span>
                    ) : null}
                </span>
                {!failed ? (
                    <span className="shrink-0 text-micro tabular-nums text-ink-faint">
                        {isSearch || sources.length !== 1 || !targetHost
                            ? t("webResearch.sourceCount", { count: sources.length })
                            : targetHost}
                    </span>
                ) : null}
                <Chevron
                    className="h-3.5 w-3.5 shrink-0 text-ink-faint transition-colors group-hover:text-ink-secondary"
                    aria-hidden="true"
                />
                <span className="sr-only">
                    {open ? t("blog.agentChat.traceHide") : t("blog.agentChat.traceShow")}
                </span>
            </button>

            {open ? (
                <div
                    className={`ml-2 mt-1 border-l py-1 pl-4 ${
                        failed ? "border-danger/40" : "border-border"
                    }`}
                >
                    {failed ? (
                        <div className="space-y-1">
                            <p role="alert" className="break-words text-caption text-danger">
                                {errorText}
                            </p>
                            {url ? (
                                <p className="break-all text-micro text-ink-muted">
                                    {t("webResearch.targetUrl", { url })}
                                </p>
                            ) : null}
                        </div>
                    ) : sources.length === 0 ? (
                        <p className="text-caption text-ink-muted">{t("webResearch.empty")}</p>
                    ) : (
                        <ol className="max-h-96 space-y-2.5 overflow-y-auto overscroll-contain">
                            {sources.map((source, index) => {
                                const published = timeValue(source.publishedAt, i18n.language);
                                const retrieved = timeValue(source.retrievedAt, i18n.language);
                                const host = hostOf(source.url);
                                return (
                                    <li
                                        key={source.sourceId}
                                        className="min-w-0 border-t border-border/60 pt-2 first:border-t-0 first:pt-0"
                                    >
                                        <div className="flex min-w-0 items-start justify-between gap-2">
                                            <a
                                                href={source.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex min-w-0 max-w-full items-start gap-1.5 rounded-control text-accent hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                                            >
                                                <span className="shrink-0 tabular-nums text-ink-faint">
                                                    {index + 1}.
                                                </span>
                                                <span className="min-w-0 break-words">
                                                    {source.title || host}
                                                </span>
                                                <ExternalLink
                                                    className="mt-0.5 h-3 w-3 shrink-0"
                                                    aria-hidden="true"
                                                />
                                            </a>
                                            {host ? (
                                                <span className="shrink-0 text-micro text-ink-faint">
                                                    {host}
                                                </span>
                                            ) : null}
                                        </div>
                                        {source.snippet ? (
                                            <p className="mt-1 whitespace-pre-wrap break-words text-caption text-ink-secondary">
                                                {source.snippet}
                                            </p>
                                        ) : null}
                                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-micro text-ink-faint">
                                            <span>
                                                {published
                                                    ? t("webResearch.published", { time: published })
                                                    : t("webResearch.unknownDate")}
                                            </span>
                                            {retrieved ? (
                                                <span>
                                                    {t("webResearch.retrieved", { time: retrieved })}
                                                </span>
                                            ) : null}
                                        </div>
                                        {source.content ? (
                                            <details className="mt-1.5 text-caption">
                                                <summary className="cursor-pointer text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-accent">
                                                    {t("webResearch.excerpt")}
                                                </summary>
                                                <p className="mt-1.5 max-h-64 overflow-y-auto whitespace-pre-wrap break-words text-ink-secondary">
                                                    {source.content}
                                                </p>
                                                {source.truncated ? (
                                                    <p className="mt-1 text-micro text-ink-muted">
                                                        {t("webResearch.truncated")}
                                                    </p>
                                                ) : null}
                                            </details>
                                        ) : null}
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </div>
            ) : null}
        </section>
    );
}
