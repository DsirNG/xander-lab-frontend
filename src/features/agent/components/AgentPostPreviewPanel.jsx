import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ExternalLink, X } from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import {
    getArticleDraft,
    PreviewStyleSwitch,
    WechatMpPreview,
} from "@features/blog";
import AgentMarkdown from "./AgentMarkdown";
import { useAgentImagePreview } from "./AgentImagePreview";
import styles from "./AgentPresentationPanel.module.css";

const statusKeyOf = (status) => {
    if (status === 1 || status === "1" || status === "published") return "published";
    if (status === -1 || status === "-1" || status === "trashed") return "trashed";
    return "draft";
};

/** Right-side article preview panel matching image/document/artifact previews in Workspace Agent. */
export default function AgentPostPreviewPanel({ post }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { openPost } = useAgentImagePreview();
    const [attempt, setAttempt] = useState(0);
    const [coverFailed, setCoverFailed] = useState(false);
    const [previewStyle, setPreviewStyle] = useState(
        post.previewStyle === "wechat" ? "wechat" : "web",
    );
    const [state, setState] = useState({ status: "loading", data: null });

    useEffect(() => {
        setPreviewStyle(post.previewStyle === "wechat" ? "wechat" : "web");
    }, [post.id, post.previewStyle]);

    useEffect(() => {
        const controller = new AbortController();
        const load = async () => {
            await Promise.resolve();
            if (controller.signal.aborted) return;
            setState({ status: "loading", data: null });
            setCoverFailed(false);
            try {
                const data = await getArticleDraft(post.id, {
                    signal: controller.signal,
                });
                if (controller.signal.aborted) return;
                setState({ status: "ready", data: data || null });
            } catch {
                if (!controller.signal.aborted) {
                    setState({ status: "failed", data: null });
                }
            }
        };
        load();
        return () => controller.abort();
    }, [post.id, attempt]);

    const data = state.data;
    const title = data?.title || post.title || t("blog.preview");
    const statusKey = data ? statusKeyOf(data.status) : null;
    const tags = Array.isArray(data?.tags) ? data.tags.filter(Boolean) : [];

    return (
        <aside
            aria-label={t("blog.preview")}
            className={`${styles.panel} bg-canvas text-ink`}
            onKeyDown={(event) => {
                if (event.key === "Escape") {
                    event.stopPropagation();
                    openPost(null);
                }
            }}
        >
            <header className="flex min-w-0 shrink-0 items-center gap-2 border-b border-border px-4 py-3">
                <div className="min-w-0 flex-1 truncate text-title">{title}</div>
                <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/app?view=publish&id=${post.id}`)}
                >
                    <ExternalLink size={14} className="mr-1.5" />
                    {t("blog.edit")}
                </Button>
                <Button
                    size="sm"
                    variant="ghost"
                    aria-label={t("presentation.close")}
                    onClick={() => openPost(null)}
                    autoFocus
                >
                    <X size={18} />
                </Button>
            </header>
            {state.status === "ready" && data ? (
                <div className="flex shrink-0 items-center justify-end border-b border-border-subtle bg-canvas/80 px-4 py-2">
                    <PreviewStyleSwitch
                        value={previewStyle}
                        onChange={setPreviewStyle}
                        layoutId="agent-post-preview-style"
                    />
                </div>
            ) : null}
            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-5 sm:p-6">
                {state.status === "loading" ? (
                    <div role="status" className="text-body text-ink-muted">
                        {t("attachmentPreview.loading")}
                    </div>
                ) : state.status === "failed" || !data ? (
                    <div className="space-y-3">
                        <div role="alert" className="text-body text-danger-fg">
                            {t("attachmentPreview.failed")}
                        </div>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setAttempt((value) => value + 1)}
                        >
                            {t("attachmentPreview.retry")}
                        </Button>
                    </div>
                ) : previewStyle === "wechat" ? (
                    <WechatMpPreview
                        title={title}
                        coverImage={data.coverImage}
                        author={data.authorName || data.author}
                        content={data.content || ""}
                    />
                ) : (
                    <article className="mx-auto max-w-2xl space-y-5">
                        {data.coverImage && !coverFailed ? (
                            <div className="overflow-hidden rounded-xl border border-border bg-surface-muted">
                                <img
                                    src={data.coverImage}
                                    alt={title}
                                    className="max-h-72 w-full object-cover"
                                    onError={() => setCoverFailed(true)}
                                />
                            </div>
                        ) : null}
                        <div className="space-y-2 border-b border-border pb-4">
                            <div className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
                                {statusKey ? (
                                    <span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-micro font-medium text-ink-secondary">
                                        {t(`agentCards.statuses.${statusKey}`)}
                                    </span>
                                ) : null}
                                {data.categoryName ? (
                                    <span>{data.categoryName}</span>
                                ) : null}
                                {data.readTime ? <span>{data.readTime}</span> : null}
                            </div>
                            <h1 className="text-heading font-semibold text-ink">
                                {title}
                            </h1>
                            {data.summary ? (
                                <p className="text-body leading-6 text-ink-secondary">
                                    {data.summary}
                                </p>
                            ) : null}
                            {tags.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                    {tags.map((tag) => (
                                        <span
                                            key={tag}
                                            className="rounded-md bg-surface-muted px-2 py-0.5 text-micro text-ink-secondary"
                                        >
                                            #{tag}
                                        </span>
                                    ))}
                                </div>
                            ) : null}
                        </div>
                        <div className="min-w-0">
                            <AgentMarkdown content={data.content || ""} />
                        </div>
                    </article>
                )}
            </div>
        </aside>
    );
}
