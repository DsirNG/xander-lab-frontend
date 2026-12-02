import { FileText } from "lucide-react";
import { useAgentImagePreview } from "./AgentImagePreview";
import AgentMarkdown from "./AgentMarkdown";
import AgentMessageActions from "./AgentMessageActions";
import { AgentThoughtCard } from "./AgentConversationMessage";
import { cleanImageMarkdown } from "./imageResult";

const formatMessageTime = (value) => {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
};

export const WorkspaceAgentThoughtCard = AgentThoughtCard;

const MessageAttachments = ({ attachments = [] }) => {
    const imagePreview = useAgentImagePreview();
    if (!attachments.length) return null;

    return (
        <div className="mb-2 flex max-w-full flex-wrap gap-2">
            {attachments.map((attachment) =>
                attachment.contentType?.startsWith("image/") ? (
                    imagePreview?.openImage ? (
                        <button
                            key={`${attachment.url}-${attachment.name}`}
                            type="button"
                            onClick={() =>
                                imagePreview.openImage({
                                    url: attachment.url,
                                    title: attachment.name,
                                })
                            }
                            aria-label={attachment.name}
                            className="group/img block overflow-hidden rounded-control border border-border transition-all duration-150 hover:border-border-strong hover:shadow-subtle"
                        >
                            <img
                                src={attachment.url}
                                alt={attachment.name}
                                className="h-20 w-20 object-cover transition-transform duration-200 group-hover/img:scale-[1.04]"
                            />
                        </button>
                    ) : (
                        <a
                            key={`${attachment.url}-${attachment.name}`}
                            href={attachment.url}
                            target="_blank"
                            rel="noreferrer"
                            className="block"
                        >
                            <img
                                src={attachment.url}
                                alt={attachment.name}
                                className="h-20 w-20 rounded-control border border-border object-cover"
                            />
                        </a>
                    )
                ) : imagePreview?.openFile ? (
                    <button
                        key={`${attachment.url}-${attachment.name}`}
                        type="button"
                        onClick={() => imagePreview.openFile(attachment)}
                        className="flex max-w-64 items-center gap-2 rounded-control border border-border bg-surface-elevated px-3 py-2 text-caption text-ink transition-colors duration-150 hover:border-border-strong hover:bg-surface-hover"
                    >
                        <FileText className="h-4 w-4 shrink-0 text-ink-muted" />
                        <span className="truncate">{attachment.name}</span>
                    </button>
                ) : (
                    <a
                        key={`${attachment.url}-${attachment.name}`}
                        href={attachment.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex max-w-64 items-center gap-2 rounded-control border border-border bg-surface-elevated px-3 py-2 text-caption text-ink transition-colors duration-150 hover:border-border-strong hover:bg-surface-hover"
                    >
                        <FileText className="h-4 w-4 shrink-0 text-ink-muted" />
                        <span className="truncate">{attachment.name}</span>
                    </a>
                ),
            )}
        </div>
    );
};

const WorkspaceAgentConversationMessage = ({
    role,
    content,
    attachments,
    imageUrls,
    isStreaming,
    createdAt,
    onEdit,
    onRegenerate,
    children,
}) => {
    const formattedTime = formatMessageTime(createdAt);
    const isUser = role === "user";

    return (
        <div
            className={`group/msg flex w-full ${isUser ? "justify-end" : "justify-start"}`}
        >
            <div
                className={
                    isUser
                        ? "max-w-[85%] text-[15px] leading-7 text-ink sm:max-w-[75%]"
                        : "w-full min-w-0 py-1 text-[15px] leading-7 text-ink"
                }
            >
                {isUser ? (
                    <div className="rounded-2xl border border-border-subtle bg-surface-muted/85 px-4 py-2.5 shadow-subtle">
                        <MessageAttachments attachments={attachments} />
                        <span className="whitespace-pre-wrap">{content}</span>
                    </div>
                ) : isStreaming ? (
                    content ? (
                        <AgentMarkdown
                            content={cleanImageMarkdown(content, imageUrls)}
                            isStreaming
                        />
                    ) : (
                        <span
                            className="inline-flex items-center gap-1 px-1"
                            role="status"
                            aria-live="polite"
                        >
                            {[0, 1, 2].map((index) => (
                                <span
                                    key={index}
                                    className="h-1.5 w-1.5 animate-bounce rounded-full bg-current opacity-70"
                                    style={{
                                        animationDelay: `${index * 140}ms`,
                                    }}
                                />
                            ))}
                        </span>
                    )
                ) : (
                    <AgentMarkdown
                        content={cleanImageMarkdown(content, imageUrls)}
                    />
                )}
                {role === "assistant" && children ? (
                    <div className="mt-4 flex min-w-0 flex-col gap-4">
                        {children}
                    </div>
                ) : null}

                {!isStreaming && (content || formattedTime) ? (
                    <div
                        className={`mt-1.5 flex items-center gap-2.5 text-micro transition-opacity duration-150 ${
                            isUser
                                ? "justify-end opacity-0 group-hover/msg:opacity-100 group-focus-within/msg:opacity-100"
                                : "justify-start opacity-60 group-hover/msg:opacity-100 group-focus-within/msg:opacity-100"
                        }`}
                    >
                        {isUser && formattedTime ? (
                            <span className="text-micro tabular-nums text-ink-faint">
                                {formattedTime}
                            </span>
                        ) : null}
                        <AgentMessageActions
                            content={content}
                            role={role}
                            isStreaming={isStreaming}
                            onEdit={onEdit}
                            onRegenerate={onRegenerate}
                        />
                        {!isUser && formattedTime ? (
                            <span className="text-micro tabular-nums text-ink-faint">
                                {formattedTime}
                            </span>
                        ) : null}
                    </div>
                ) : null}
            </div>
        </div>
    );
};

export default WorkspaceAgentConversationMessage;
