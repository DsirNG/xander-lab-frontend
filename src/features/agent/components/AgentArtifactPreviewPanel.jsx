import React, { useEffect, useMemo, useState } from "react";
import { Check, Code2, Copy, Download, Eye, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import SyntaxHighlighter from "@shared/ui/data-display/SyntaxHighlighter";
import {
    oneLight,
    vscDarkPlus,
} from "react-syntax-highlighter/dist/esm/styles/prism";
import Button from "@shared/ui/primitives/Button";
import FileArtifactIcon from "./FileArtifactIcon";
import AgentCodePreview from "./AgentCodePreview";
import {
    artifactBytes,
    artifactFilename,
    isDocumentArtifact,
} from "./fileArtifact";
import { useAgentImagePreview } from "./AgentImagePreview";
import { agentConversationService } from "../services/agentConversationService";
import styles from "./AgentPresentationPanel.module.css";

const PREVIEWABLE = new Set(["html", "htm", "svg", "abc"]);

const languageOf = (file) => {
    if (file?.language) return String(file.language).toLowerCase();
    const path = String(file?.path || "");
    const dot = path.lastIndexOf(".");
    return dot > 0 ? path.slice(dot + 1).toLowerCase() : "text";
};

export default function AgentArtifactPreviewPanel({ artifact }) {
    const { t } = useTranslation();
    const previewContext = useAgentImagePreview();
    const openArtifact = previewContext?.openArtifact;
    const files = useMemo(
        () => (Array.isArray(artifact?.files) ? artifact.files : []),
        [artifact],
    );
    const entry = useMemo(() => {
        const requested = files.find((file) => file.path === artifact?.entry);
        return (requested || files[0])?.path;
    }, [files, artifact?.entry]);

    const [selected, setSelected] = useState(entry);
    const [copied, setCopied] = useState(false);
    const [downloadError, setDownloadError] = useState(null);
    const [isDarkTheme, setIsDarkTheme] = useState(
        () =>
            typeof document !== "undefined" &&
            document.documentElement.dataset.theme === "dark",
    );

    const active = files.find((file) => file.path === selected) || files[0];
    const language = languageOf(active);
    const canPreview = PREVIEWABLE.has(language);
    const [modeByPath, setModeByPath] = useState({});
    const activeMode = canPreview
        ? modeByPath[active?.path] || "preview"
        : "code";

    useEffect(() => {
        const root = document.documentElement;
        const syncTheme = () => setIsDarkTheme(root.dataset.theme === "dark");
        const observer = new MutationObserver(syncTheme);
        syncTheme();
        observer.observe(root, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });
        return () => observer.disconnect();
    }, []);

    if (!files.length || !active) return null;

    const title = artifact?.name?.trim() || t("blog.agentChat.artifactTitle");
    const downloadFormat = files.length === 1 ? artifact?.format : undefined;
    const activeFilename = artifactFilename(active, downloadFormat);

    const setMode = (nextMode) => {
        setModeByPath((current) => ({ ...current, [active.path]: nextMode }));
    };

    const handleCopy = async () => {
        if (!active.content) return;
        try {
            await navigator.clipboard.writeText(active.content);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            // clipboard may be unavailable
        }
    };

    const handleDownload = async (file) => {
        setDownloadError(null);
        const attachmentId =
            Number.isSafeInteger(Number(file?.attachmentId)) &&
            Number(file?.attachmentId) > 0
                ? Number(file.attachmentId)
                : null;
        const remoteUrl = typeof file.url === "string" ? file.url.trim() : "";
        if (!attachmentId && !remoteUrl && isDocumentArtifact(file, artifact)) {
            setDownloadError("blog.agentChat.artifactDocumentUnavailable");
            return;
        }
        const filename = artifactFilename(file, downloadFormat);
        if (attachmentId) {
            let objectUrl;
            let anchor;
            try {
                const bytes =
                    await agentConversationService.readAttachment(attachmentId);
                objectUrl = URL.createObjectURL(
                    new Blob([bytes], {
                        type: file.contentType || "application/octet-stream",
                    }),
                );
                anchor = document.createElement("a");
                anchor.href = objectUrl;
                anchor.download = filename;
                document.body.appendChild(anchor);
                anchor.click();
            } catch {
                setDownloadError("blog.agentChat.artifactDownloadFailed");
            } finally {
                anchor?.remove();
                if (objectUrl) {
                    const urlToRevoke = objectUrl;
                    window.setTimeout(() => URL.revokeObjectURL(urlToRevoke), 1000);
                }
            }
            return;
        }
        let objectUrl;
        let anchor;
        try {
            if (!remoteUrl) {
                const generated = artifactBytes(file);
                objectUrl = URL.createObjectURL(
                    new Blob([generated.bytes], { type: generated.type }),
                );
            }
            anchor = document.createElement("a");
            anchor.href = remoteUrl || objectUrl;
            anchor.download = filename;
            if (remoteUrl) {
                anchor.target = "_blank";
                anchor.rel = "noopener noreferrer";
            }
            document.body.appendChild(anchor);
            anchor.click();
        } catch {
            setDownloadError("blog.agentChat.artifactDownloadFailed");
        } finally {
            anchor?.remove();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        }
    };

    return (
        <aside
            aria-label={title}
            className={`${styles.panel} bg-canvas text-ink`}
            onKeyDown={(event) => {
                if (event.key === "Escape") {
                    event.stopPropagation();
                    openArtifact?.(null);
                }
            }}
        >
            <header className="flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <FileArtifactIcon
                        filename={active.path}
                        format={downloadFormat}
                        className="h-8 w-8 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                        <div className="truncate text-body font-semibold text-ink">
                            {title}
                        </div>
                        <div className="flex items-center gap-1.5 truncate text-caption text-ink-muted">
                            <span className="truncate">{activeFilename}</span>
                            {artifact?.framework ? (
                                <span className="shrink-0 rounded bg-surface-muted px-1.5 py-0.5 text-micro font-medium text-ink-secondary">
                                    {artifact.framework}
                                </span>
                            ) : null}
                        </div>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                    {canPreview ? (
                        <div
                            role="group"
                            aria-label={t("blog.preview")}
                            className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5 text-caption"
                        >
                            <button
                                type="button"
                                onClick={() => setMode("preview")}
                                aria-pressed={activeMode === "preview"}
                                className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 transition ${
                                    activeMode === "preview"
                                        ? "bg-canvas font-medium text-ink shadow-subtle"
                                        : "text-ink-muted hover:text-ink"
                                }`}
                            >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span className="hidden sm:inline">
                                    {t("blog.agentChat.artifactViewPreview")}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setMode("code")}
                                aria-pressed={activeMode === "code"}
                                className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 transition ${
                                    activeMode === "code"
                                        ? "bg-canvas font-medium text-ink shadow-subtle"
                                        : "text-ink-muted hover:text-ink"
                                }`}
                            >
                                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span className="hidden sm:inline">
                                    {t("blog.agentChat.artifactViewCode")}
                                </span>
                            </button>
                        </div>
                    ) : null}

                    {active.content ? (
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={handleCopy}
                            aria-label={
                                copied
                                    ? t("common.codeBlock.copied")
                                    : t("common.codeBlock.copy")
                            }
                            title={
                                copied
                                    ? t("common.codeBlock.copied")
                                    : t("common.codeBlock.copy")
                            }
                            className={copied ? "text-success" : ""}
                        >
                            {copied ? <Check size={16} /> : <Copy size={16} />}
                        </Button>
                    ) : null}

                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDownload(active)}
                        aria-label={t("blog.agentChat.artifactDownloadFile", {
                            name: activeFilename,
                        })}
                        title={t("blog.agentChat.artifactDownload")}
                    >
                        <Download size={16} />
                    </Button>

                    <Button
                        size="sm"
                        variant="ghost"
                        aria-label={t("presentation.close")}
                        onClick={() => openArtifact?.(null)}
                        autoFocus
                    >
                        <X size={18} />
                    </Button>
                </div>
            </header>

            {files.length > 1 ? (
                <div
                    role="tablist"
                    aria-label={t("blog.agentChat.artifactFiles")}
                    aria-orientation="horizontal"
                    className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-border bg-surface/40 px-4 py-2"
                >
                    {files.map((file) => {
                        const current = file.path === active.path;
                        return (
                            <button
                                key={file.path}
                                type="button"
                                role="tab"
                                aria-selected={current}
                                title={file.path}
                                onClick={() => setSelected(file.path)}
                                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-caption transition ${
                                    current
                                        ? "border-border-strong bg-canvas font-medium text-ink shadow-subtle"
                                        : "border-transparent text-ink-muted hover:bg-surface-hover hover:text-ink"
                                }`}
                            >
                                <FileArtifactIcon
                                    filename={file.path}
                                    format={downloadFormat}
                                    className="h-4 w-4"
                                />
                                <span className="max-w-[14rem] truncate">
                                    {file.path}
                                </span>
                                {file.path === entry ? (
                                    <span className="rounded bg-surface-muted px-1 text-micro font-medium text-ink-muted">
                                        {t("blog.agentChat.artifactEntry")}
                                    </span>
                                ) : null}
                            </button>
                        );
                    })}
                </div>
            ) : null}

            {downloadError ? (
                <div
                    role="alert"
                    className="shrink-0 border-b border-border bg-danger-soft px-4 py-2 text-caption text-danger-fg"
                >
                    {t(downloadError)}
                </div>
            ) : null}

            <div
                role="tabpanel"
                aria-label={active.path}
                className="min-h-0 min-w-0 flex-1 overflow-auto"
            >
                {activeMode === "preview" && canPreview ? (
                    <AgentCodePreview
                        code={active.content}
                        language={language}
                        title={active.path}
                        fullHeight
                        minHeight={520}
                        maxHeight={960}
                    />
                ) : (
                    <div
                        className="min-h-full"
                        style={{
                            backgroundColor:
                                "var(--color-code-block-conversation)",
                        }}
                    >
                        <SyntaxHighlighter
                            codeTagProps={{
                                style: { background: "transparent", padding: 0 },
                            }}
                            language={language === "htm" ? "html" : language}
                            style={isDarkTheme ? vscDarkPlus : oneLight}
                            customStyle={{
                                margin: 0,
                                padding: "1rem 1.25rem",
                                fontSize: "0.875rem",
                                background: "transparent",
                                lineHeight: "1.6",
                            }}
                            showLineNumbers
                            wrapLongLines
                        >
                            {active.content || ""}
                        </SyntaxHighlighter>
                    </div>
                )}
            </div>

            {active.truncated || artifact?.runHint ? (
                <footer className="shrink-0 space-y-2 border-t border-border bg-surface/50 px-4 py-2.5">
                    {active.truncated ? (
                        <div className="rounded-lg bg-warning-soft px-3 py-1.5 text-caption text-warning-fg">
                            {t("blog.agentChat.artifactTruncated")}
                        </div>
                    ) : null}
                    {artifact?.runHint ? (
                        <div>
                            <div className="text-micro font-semibold uppercase tracking-wide text-ink-muted">
                                {t("blog.agentChat.artifactRunHint")}
                            </div>
                            <div className="mt-0.5 break-words font-mono text-caption text-ink-secondary">
                                {artifact.runHint}
                            </div>
                        </div>
                    ) : null}
                </footer>
            ) : null}
        </aside>
    );
}
