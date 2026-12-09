import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import Modal from "@shared/ui/overlays/Modal";
import { resultCardModel, cardFieldValue } from "./resultCardModel";
import { getKnowledgeMaterial } from "@features/knowledge";
import { getBlogAgentTask } from "@features/blog";
import AgentMarkdown from "./AgentMarkdown";
import { useAgentImagePreview } from "./AgentImagePreview";
import WebResearchResultCard from "./WebResearchResultCard";
import { isWebResearchTool } from "./webResearch";
import AudioToolResultCard from "./AudioToolResultCard";
import { isAudioTool } from "./audioTools";
import PresentationResultCard from "./PresentationResultCard";
import { presentationTools } from "./presentation";

const sanitizeDetailPayload = (raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
    const clean = { ...raw };
    delete clean.hint;
    delete clean.guidance;
    if (clean.result && typeof clean.result === "object" && !Array.isArray(clean.result)) {
        clean.result = sanitizeDetailPayload(clean.result);
    }
    if (clean.data && typeof clean.data === "object" && !Array.isArray(clean.data)) {
        clean.data = sanitizeDetailPayload(clean.data);
    }
    return clean;
};

const hasVisibleRowContent = (row, family) =>
    Boolean(
        family === "memory" ||
            row.title ||
            row.id ||
            row.description ||
            row.status ||
            row.fields.length ||
            row.topics.length ||
            row.actions.length,
    );

/** Business result cards share the same projection and action keys with the Mini Program. */
export default function AgentResultCard({
    tool,
    result,
    onPrompt,
    disabled = false,
}) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const previewContext = useAgentImagePreview();
    const [busy, setBusy] = useState(null);
    const [error, setError] = useState(false);
    const [detail, setDetail] = useState(null);
    const lock = useRef(false);
    const card = resultCardModel(tool, result);
    const label = (key) => t(`agentCards.${key}`);
    if (presentationTools.has(tool)) return <PresentationResultCard result={result} />;
    if (isWebResearchTool(tool)) return <WebResearchResultCard tool={tool} result={result} />;
    if (isAudioTool(tool)) return <AudioToolResultCard tool={tool} result={result} />;
    if (tool === "run_python") return null;
    if (
        ["image", "quiz", "files", "steps", "skill"].includes(card.family) &&
        !card.failed
    )
        return null;
    const isReadOnlyAction = (action) =>
        action.kind === "navigate" || action.kind === "external";
    const perform = async (action, row) => {
        if (lock.current || (disabled && !isReadOnlyAction(action))) return;
        if (action.kind === "external") {
            window.open(action.id, "_blank", "noopener,noreferrer");
            return;
        }
        if (
            action.kind === "navigate" &&
            !["openKnowledge", "openArticle"].includes(action.key)
        ) {
            if (action.key === "openPost") {
                if (previewContext?.openPost) {
                    previewContext.openPost({
                        id: action.id,
                        title: row?.title || "",
                        previewStyle:
                            row?.platform === "wechat_mp"
                                ? "wechat"
                                : undefined,
                    });
                } else {
                    navigate(`/app?view=publish&id=${action.id}`);
                }
            }
            if (action.key === "openPlan")
                navigate(`/app?view=plans&planId=${action.id}`);
            return;
        }
        lock.current = true;
        setBusy(`${action.key}:${action.id}`);
        setError(false);
        try {
            if (action.key === "openKnowledge")
                setDetail({
                    kind: "knowledge",
                    ...(await getKnowledgeMaterial(action.id)),
                });
            else if (action.key === "openArticle") {
                const response = await getBlogAgentTask(action.id);
                setDetail({
                    kind: "article",
                    title: response.task?.title || "",
                    content:
                        response.task?.content ||
                        response.versions?.[0]?.content ||
                        "",
                });
            } else if (
                !onPrompt ||
                (await onPrompt(
                    t(`agentCards.prompts.${action.key}`, { id: action.id }),
                )) === false
            )
                setError(true);
        } catch {
            setError(true);
        } finally {
            lock.current = false;
            setBusy(null);
        }
    };
    const visibleRows = card.rows.filter((row) =>
        hasVisibleRowContent(row, card.family),
    );
    const isCompactFallback =
        visibleRows.length === 0 &&
        !card.notice &&
        !card.error &&
        !card.empty &&
        card.summary.length === 0;
    const statusText = label(
        card.statusLabel ||
            (card.failed
                ? "failed"
                : card.partial
                  ? "partial"
                  : "completed"),
    );

    return (
        <section
            className={`min-w-0 rounded-card border border-border bg-canvas text-body text-ink ${
                isCompactFallback ? "w-full max-w-xl px-3.5 py-2.5" : "p-4"
            }`}
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                    <span className={isCompactFallback ? "font-semibold" : "text-title"}>
                        {label(card.family)}
                    </span>
                    {card.family === "tool" && tool ? (
                        <span className="max-w-[14rem] truncate rounded bg-surface-muted px-1.5 py-0.5 text-micro font-medium text-ink-secondary">
                            {tool}
                        </span>
                    ) : null}
                </div>
                <div className="flex items-center gap-2">
                    <span
                        className={`text-caption ${card.failed ? "text-danger" : "text-ink-muted"}`}
                    >
                        {statusText}
                    </span>
                    {isCompactFallback ? (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDetail(sanitizeDetailPayload(result))}
                        >
                            {label("details")}
                        </Button>
                    ) : null}
                </div>
            </div>
            {card.notice ? (
                <div className="mt-2 text-caption text-ink-muted">{label(card.notice)}</div>
            ) : null}
            {card.error ? (
                <div role="alert" className="mt-2 break-words text-danger">
                    {card.error}
                </div>
            ) : null}
            {card.empty ? (
                <div className="mt-2 text-ink-muted">{label("empty")}</div>
            ) : null}
            {card.summary.map((field) => (
                <span
                    key={field.key}
                    className="mr-3 text-caption text-ink-muted"
                >
                    {label(`fields.${field.key}`)}: {cardFieldValue(field, t)}
                </span>
            ))}
            {visibleRows.length > 0 ? (
                <div className="max-h-96 overflow-y-auto">
                    {visibleRows.map((row, index) => (
                        <div
                            key={`${row.id}:${index}`}
                            className="mt-3 min-w-0 border-t border-border pt-3"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <span className="flex min-w-0 flex-wrap items-center gap-1.5 break-words font-semibold">
                                    <span>
                                        {card.family === "memory"
                                            ? label("memory")
                                            : row.title ||
                                              (row.id
                                                  ? `#${row.id}`
                                                  : label(card.family))}
                                    </span>
                                    {card.family === "posts" &&
                                    row.title &&
                                    row.id ? (
                                        <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-micro font-normal text-ink-muted">
                                            #{row.id}
                                        </span>
                                    ) : null}
                                </span>
                                {row.status ? (
                                    <span className="text-caption text-ink-muted">
                                        {t(`agentCards.statuses.${row.status}`, {
                                            defaultValue: row.status,
                                        })}
                                    </span>
                                ) : null}
                            </div>
                            {row.description ? (
                                <div className="mt-1 whitespace-pre-wrap break-words text-ink-secondary">
                                    {row.description}
                                </div>
                            ) : null}
                            {row.fields
                                .filter(
                                    (field) =>
                                        card.family !== "memory" ||
                                        field.key !== "action",
                                )
                                .map((field) => (
                                    <div
                                        key={field.key}
                                        className="mt-1 break-words text-caption text-ink-muted"
                                    >
                                        {label(`fields.${field.key}`)}:{" "}
                                        {cardFieldValue(field, t)}
                                    </div>
                                ))}
                            {row.topics.length ? (
                                <ol className="mt-2 list-inside list-decimal space-y-1 break-words">
                                    {row.topics.map((topic, i) => (
                                        <li key={i}>{topic}</li>
                                    ))}
                                </ol>
                            ) : null}
                            {row.actions.length > 0 ? (
                                <div className="mt-2 flex flex-wrap gap-2">
                                    {row.actions.map((action) => (
                                        <Button
                                            key={action.key}
                                            variant="outline"
                                            size="sm"
                                            disabled={
                                                (!isReadOnlyAction(action) &&
                                                    disabled) ||
                                                busy !== null ||
                                                (action.kind === "prompt" &&
                                                    !onPrompt)
                                            }
                                            loading={
                                                busy ===
                                                `${action.key}:${action.id}`
                                            }
                                            onClick={() => perform(action, row)}
                                        >
                                            {label(`actions.${action.key}`)}
                                        </Button>
                                    ))}
                                </div>
                            ) : null}
                        </div>
                    ))}
                </div>
            ) : null}
            {error ? (
                <div role="alert" className="mt-2 text-danger">
                    {label("decisionFailed")}
                </div>
            ) : null}
            {!isCompactFallback ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-caption text-ink-muted">
                    <span />
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDetail(sanitizeDetailPayload(result))}
                    >
                        {label("details")}
                    </Button>
                </div>
            ) : null}
            <Modal
                isOpen={detail !== null}
                onClose={() => setDetail(null)}
                title={card.family === "tool" && tool ? `${label(card.family)} · ${tool}` : label(card.family)}
                width={640}
            >
                {["knowledge", "article"].includes(detail?.kind) ? (
                    <>
                        <div className="text-title">{detail.title}</div>
                        <AgentMarkdown content={detail.content || ""} />
                    </>
                ) : (
                    <pre className="whitespace-pre-wrap break-words text-caption text-ink-secondary">
                        {JSON.stringify(detail, null, 2)}
                    </pre>
                )}
            </Modal>
        </section>
    );
}
