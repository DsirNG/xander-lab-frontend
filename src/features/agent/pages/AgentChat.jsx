import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ShieldAlert } from "lucide-react";
import { useToast } from "@shared/hooks/useToast";
import useIsMobile from "@shared/hooks/useIsMobile";
import { useAgentConversation } from "../hooks/useAgentConversation";
import useAgentArtifact from "../hooks/useAgentArtifact";
import useAgentAttachments from "../hooks/useAgentAttachments";
import useAgentQueryBootstrap from "../hooks/useAgentQueryBootstrap";
import { workspaceOutputs } from "../utils/workspaceOutputs";
import AgentSessionSearchModal from "../components/AgentSessionSearchModal";
import AgentArtifactPanel from "../components/AgentArtifactPanel";
import AgentChatSidebar from "../components/AgentChatSidebar";
import AgentChatHeader from "../components/AgentChatHeader";
import AgentChatEmptyState from "../components/AgentChatEmptyState";
import AgentChatInputBar from "../components/AgentChatInputBar";
import AgentConversationTimeline from "../components/AgentConversationTimeline";
import ImageToolResult from "../components/ImageToolResult";
import {
    ArtifactMessage,
    ImageToolProgressPanel,
    PlanCard,
    QuizMessage,
    ThinkingIndicator,
} from "../components/AgentMessageParts";
import { mergeLiveTraces, mergeToolTraces } from "../components/agentTrace";
import {
    imageUrlsFromMessages,
    imageUrlsFromSteps,
} from "../components/imageResult";
import {
    getActiveImageGeneration,
    hasStreamingAnswer,
} from "../utils/conversationState";
import AgentImagesPage from "./AgentImagesPage";
import { ProfileModal } from "@features/profile";
import { useAuthSession } from "@features/auth";

/**
 * 自动滚动的最小间隔（毫秒）。滚动本身会触发动画与重排，
 * 而流式期间相关的数组每个动画帧都在变，逐帧滚动会与渲染互相拖累。
 */
const SCROLL_THROTTLE_INTERVAL_MS = 120;
const EMPTY_ITEMS = [];

// 仍然从这里导出，保持既有调用方与测试的导入路径不变。
export { ImageToolResult };

export {
    ArtifactMessage,
    ImageToolProgressPanel,
    PlanCard,
    QuizMessage,
    ThinkingIndicator,
};

const AgentChat = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { conversationId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const requestedBlogTaskId = searchParams.get("blogTaskId");
    const queryParam = searchParams.get("q");
    const toast = useToast();
    const isMobile = useIsMobile(1024);
    const { userInfo } = useAuthSession();

    const displayName = userInfo?.nickname || userInfo?.username || "用户";
    const avatarText = (displayName || "XL").slice(0, 2).toUpperCase();
    const avatar = userInfo?.avatar;

    const [input, setInput] = useState("");
    const [view, setView] = useState("chat"); // 'chat' | 'images'：图片画廊是智能体对话内的视图
    const [mobileSessionsOpen, setMobileSessionsOpen] = useState(false);
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [isShareCopied, setIsShareCopied] = useState(false);
    const [shareLoading, setShareLoading] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);

    const {
        attachments,
        uploadingAttachments,
        handleFilesSelected,
        handleRemoveAttachment,
        clearAttachments,
    } = useAgentAttachments({ t, toast });

    const chatEndRef = useRef(null);
    const chatScrollRef = useRef(null);
    const stickToBottomRef = useRef(true);
    const routeConversationRef = useRef(conversationId);

    const {
        sessions,
        sessionsLoading,
        conversation,
        messages,
        workspaceResults = [],
        loading,
        creating,
        running,
        cancelling,
        approvals,
        decidingApprovalId,
        reconnecting,
        errorMessage,
        liveSteps,
        thoughtDurations,
        thinkingStartedAt,
        deepThinking,
        setDeepThinking,
        sendMessage,
        cancelTurn,
        decideApproval,
        createConversation,
        reset,
    } = useAgentConversation({ conversationId });

    const conversationMatchesRoute = conversationId
        ? String(conversation?.id ?? "") === String(conversationId)
        : !conversation?.id;
    const visibleMessages = conversationMatchesRoute ? messages : EMPTY_ITEMS;
    const visibleWorkspaceResults = conversationMatchesRoute
        ? workspaceResults
        : EMPTY_ITEMS;
    const visibleLiveSteps = conversationMatchesRoute ? liveSteps : EMPTY_ITEMS;
    const visibleApprovals = conversationMatchesRoute ? approvals : EMPTY_ITEMS;
    const pageLoading = loading || !conversationMatchesRoute;
    const isActive =
        conversationMatchesRoute &&
        (running || conversation?.status === "running");
    // 等待审批时这一轮并没有结束，只是卡在工具授权上：输入框和答题卡都要锁住，
    // 否则用户可以再发一轮把待审批的那一轮顶掉。
    const awaitingApproval =
        conversationMatchesRoute &&
        conversation?.status === "awaiting_approval";
    const locked = isActive || awaitingApproval || creating;
    const visibleThoughtDurations = conversationMatchesRoute
        ? thoughtDurations
        : EMPTY_ITEMS;
    const visibleThinkingStartedAt = conversationMatchesRoute
        ? thinkingStartedAt
        : null;
    const visibleReconnecting = conversationMatchesRoute && reconnecting;
    const visibleErrorMessage = conversationMatchesRoute ? errorMessage : null;
    const visibleCancelling = conversationMatchesRoute && cancelling;
    const articleOutput = useMemo(
        () =>
            conversationMatchesRoute
                ? workspaceOutputs(
                      visibleMessages,
                      visibleWorkspaceResults,
                      visibleLiveSteps,
                  ).article
                : null,
        [
            conversationMatchesRoute,
            visibleMessages,
            visibleWorkspaceResults,
            visibleLiveSteps,
        ],
    );
    const blogTaskId =
        conversationMatchesRoute &&
        articleOutput?.taskId === requestedBlogTaskId
            ? requestedBlogTaskId
            : null;

    const {
        artifactData,
        artifactLoading,
        artifactError,
        selectedVersionId,
        isPublishing,
        isSavingDraft,
        setSelectedVersionId,
        handleCloseArtifact,
        handlePublishArtifact,
        handleCreateArtifactDraft,
        handleViewPublished,
    } = useAgentArtifact({
        blogTaskId,
        navigate,
        searchParams,
        setSearchParams,
        t,
        toast,
    });

    useEffect(() => {
        if (routeConversationRef.current === conversationId) return;
        routeConversationRef.current = conversationId;
        setSearchParams((current) => {
            if (
                !current.has("blogTaskId") &&
                !current.has("closedTaskId") &&
                !current.has("draftPostId")
            )
                return current;
            const next = new URLSearchParams(current);
            next.delete("blogTaskId");
            next.delete("closedTaskId");
            next.delete("draftPostId");
            return next;
        }, { replace: true });
    }, [conversationId, setSearchParams]);

    const openArticle = () => {
        if (!articleOutput?.taskId) return;
        setSearchParams((current) => {
            const next = new URLSearchParams(current);
            next.set("blogTaskId", articleOutput.taskId);
            next.delete("closedTaskId");
            return next;
        }, { replace: true });
    };

    // 流式步骤先把同一次工具调用的 start/progress/delta/end 合成一条轨迹，
    // 否则收口时入参和输出会各自消失，用户看不到这一步到底做了什么。
    const steps = useMemo(
        () => mergeLiveTraces(visibleLiveSteps),
        [visibleLiveSteps],
    );

    /** 持久化消息同样先归并：刷新后仍要能展开回看每次工具调用。 */
    const timeline = useMemo(
        () => mergeToolTraces(visibleMessages),
        [visibleMessages],
    );

    const streamingAnswer = useMemo(() => hasStreamingAnswer(steps), [steps]);
    const activeImageGeneration = useMemo(
        () => getActiveImageGeneration(steps),
        [steps],
    );

    const historicalImageUrls = useMemo(
        () => imageUrlsFromMessages(visibleMessages),
        [visibleMessages],
    );

    const liveImageUrls = useMemo(() => imageUrlsFromSteps(steps), [steps]);

    useEffect(() => {
        if (!stickToBottomRef.current) return undefined;
        // 流式期间 steps 每个动画帧都在变，若直接在这里滚动就会每帧触发一次
        // 带动画重排；合并到一个时间窗内只滚一次，既跟得上又不拖慢渲染。
        const timer = setTimeout(() => {
            chatEndRef.current?.scrollIntoView({
                behavior: "auto",
                block: "end",
            });
        }, SCROLL_THROTTLE_INTERVAL_MS);
        return () => clearTimeout(timer);
    }, [visibleMessages, steps]);

    const handleSubmit = async () => {
        if (locked || uploadingAttachments) return;
        if (!input.trim() && attachments.length === 0) {
            toast.warning(t("blog.agentChat.inputRequired"));
            return;
        }
        await submitText(input, attachments);
    };

    /** 发送一段文本：无会话时先建会话壳再经流式接口发首条消息，否则直接发到当前会话。 */
    const submitText = useCallback(
        async (text, selectedAttachments = []) => {
            const trimmed =
                text.trim() || t("blog.agentChat.analyzeAttachments");
            if (!trimmed && selectedAttachments.length === 0) return;
            stickToBottomRef.current = true;
            setTimeout(() => {
                chatEndRef.current?.scrollIntoView({
                    behavior: "auto",
                    block: "end",
                });
            }, 10);

            if (!conversationId) {
                try {
                    const detail = await createConversation(
                        trimmed,
                        selectedAttachments,
                    );
                    if (!detail?.conversation?.id) return;
                    navigate(`/workspace/agent/${detail.conversation.id}`, {
                        replace: true,
                    });
                    setInput((current) => current === text ? "" : current);
                    clearAttachments(selectedAttachments);
                } catch (error) {
                    toast.error(
                        error.message || t("blog.agentChat.sendFailed"),
                    );
                }
                return;
            }
            setInput("");
            clearAttachments();
            await sendMessage(trimmed, { attachments: selectedAttachments });
        },
        [
            clearAttachments,
            conversationId,
            createConversation,
            navigate,
            sendMessage,
            t,
            toast,
        ],
    );

    const handleEditMessage = useCallback((content) => {
        setInput(content || "");
        requestAnimationFrame(() => document.querySelector("textarea")?.focus());
    }, []);

    const handleRegenerateMessage = useCallback(
        () => {
            const previousUser = [...visibleMessages]
                .reverse()
                .find((message) => message.role === "user");
            if (previousUser?.content) void sendMessage(previousUser.content);
        },
        [sendMessage, visibleMessages],
    );

    const handleNewConversation = () => {
        reset();
        setInput("");
        clearAttachments();
        setView("chat");
        navigate("/workspace/agent", { replace: true });
    };

    const handleStop = () => cancelTurn();

    const handleQuizSubmit = useCallback(
        async (payload) => {
            if (!conversationId || locked) return false;
            // 答题卡提交是内部协议；服务端会持久化为可读的 quiz_answer，不能先把 JSON 当作用户消息显示。
            // 把结果原样回给卡片：返回 false 时卡片要退回可编辑，不能锁死在"已提交"。
            return sendMessage(JSON.stringify(payload), {
                displayUserMessage: false,
            });
        },
        [conversationId, locked, sendMessage],
    );

    const handleApprovalDecision = useCallback(
        async (approvalId, approved, reason, location) => {
            try {
                await decideApproval(approvalId, approved, reason, location);
            } catch (error) {
                toast.error(error.message || t("blog.agentChat.sendFailed"));
            }
        },
        [decideApproval, t, toast],
    );

    useAgentQueryBootstrap({
        conversationId,
        creating,
        queryParam,
        searchParams,
        setInput,
        setSearchParams,
        submitText,
        t,
        toast,
    });

    /** 图片画廊内发起生成：与「新聊天」等价——总是新建会话，只是首条消息固定为生成图片指令。 */
    const handleImagesGenerate = useCallback(
        async (query) => {
            setView("chat");
            try {
                const detail = await createConversation(
                    `生成一张图片: ${query}`,
                );
                if (!detail?.conversation?.id) return;
                navigate(`/workspace/agent/${detail.conversation.id}`, {
                    replace: true,
                });
                setInput("");
            } catch (error) {
                toast.error(error.message || t("blog.agentChat.sendFailed"));
            }
        },
        [createConversation, navigate, t, toast],
    );

    const handleCopyShareLink = async () => {
        if (!conversationId) return;
        setShareLoading(true);
        try {
            const { post } = await import("@api");
            const token = await post(
                `/api/agent/conversations/${conversationId}/share`,
            );
            const shareUrl = `${window.location.origin}/agent/shared/${token}`;
            await navigator.clipboard.writeText(shareUrl);
            setIsShareCopied(true);
            toast.success(t("blog.shareLinkCopied", "分享链接已复制"));
            setTimeout(() => setIsShareCopied(false), 2000);
        } catch (error) {
            toast.error(error.message || t("blog.shareFailed", "分享失败"));
        } finally {
            setShareLoading(false);
        }
    };

    const navigationLocked = loading || creating;

    const statusLine = useMemo(() => {
        if (visibleCancelling) return t("blog.agentChat.stopping");
        if (visibleReconnecting) return t("blog.agentChat.reconnecting");
        if (isActive) return t("blog.agentChat.running");
        if (conversationMatchesRoute && conversation?.status === "failed")
            return conversation.errorMessage || t("blog.agentChat.failed");
        return t("blog.agentChat.ready");
    }, [visibleCancelling, visibleReconnecting, isActive, conversationMatchesRoute, conversation, t]);

    const showArtifact = Boolean(blogTaskId);
    const artifactPanel = (
        <AgentArtifactPanel
            loading={artifactLoading}
            error={artifactError}
            taskData={artifactData}
            selectedVersionId={selectedVersionId}
            isPublishing={isPublishing}
            isSavingDraft={isSavingDraft}
            onPublish={handlePublishArtifact}
            onCreateDraft={handleCreateArtifactDraft}
            onViewPublished={handleViewPublished}
            onSelectVersion={setSelectedVersionId}
            onClose={handleCloseArtifact}
        />
    );

    return (
        <div className="flex h-dvh flex-col bg-[#fcfcfc] font-chat text-ink">
            <div className="relative flex min-h-0 flex-1 overflow-hidden">
                <AgentChatSidebar
                    collapsed={sidebarCollapsed}
                    mobileOpen={mobileSessionsOpen}
                    sessions={sessions}
                    activeId={conversationId}
                    loading={sessionsLoading}
                    disableNew={navigationLocked}
                    imagesActive={view === "images"}
                    newChatActive={view === "chat" && !conversationId}
                    displayName={displayName}
                    avatarText={avatarText}
                    avatar={avatar}
                    onSelect={(id) => {
                        setView("chat");
                        navigate(`/workspace/agent/${id}`);
                    }}
                    onNew={handleNewConversation}
                    onCollapse={() => setSidebarCollapsed(true)}
                    onExpand={() => setSidebarCollapsed(false)}
                    onSearch={() => setSearchOpen(true)}
                    onImages={() => setView("images")}
                    onOpenSettings={() => setSettingsOpen(true)}
                    onMobileClose={() => setMobileSessionsOpen(false)}
                />

                <section
                    className={`relative flex min-h-0 min-w-0 flex-1 flex-col bg-canvas ${showArtifact && !isMobile ? "lg:max-w-[48%]" : ""}`}
                >
                    {view === "images" ? (
                        <div className="min-h-0 flex-1">
                            <AgentImagesPage
                                onGenerate={handleImagesGenerate}
                            />
                        </div>
                    ) : (
                        <>
                            <AgentChatHeader
                                sidebarCollapsed={sidebarCollapsed}
                                avatarText={avatarText}
                                avatar={avatar}
                                displayName={displayName}
                                shareOpen={isShareOpen}
                                conversationId={conversationId}
                                shareLoading={shareLoading}
                                shareCopied={isShareCopied}
                                onOpenMobileSessions={() =>
                                    setMobileSessionsOpen(true)
                                }
                                onExpandSidebar={() =>
                                    setSidebarCollapsed(false)
                                }
                                onOpenSearch={() => setSearchOpen(true)}
                                onToggleShare={() =>
                                    setIsShareOpen((open) => !open)
                                }
                                onCloseShare={() => setIsShareOpen(false)}
                                onCopyShare={handleCopyShareLink}
                            />

                            {pageLoading && visibleMessages.length > 0 && (
                                <div className="absolute top-14 left-0 right-0 z-10 h-0.5 overflow-hidden bg-border">
                                    <div className="h-full w-1/3 animate-pulse rounded-full bg-accent" />
                                </div>
                            )}

                            {visibleMessages.length === 0 &&
                            steps.length === 0 &&
                            !pageLoading ? (
                                <AgentChatEmptyState
                                    input={input}
                                    setInput={setInput}
                                    attachments={attachments}
                                    uploading={uploadingAttachments}
                                    isActive={isActive}
                                    isCancelling={visibleCancelling}
                                    creating={creating}
                                    onFilesSelected={handleFilesSelected}
                                    onRemoveAttachment={handleRemoveAttachment}
                                    onSubmit={handleSubmit}
                                    onStop={handleStop}
                                    deepThinking={deepThinking}
                                    onToggleDeepThinking={() =>
                                        setDeepThinking((current) => !current)
                                    }
                                />
                            ) : (
                                <>
                                    <AgentConversationTimeline
                            onCardPrompt={text => locked ? false : sendMessage(text)}
                            cardsDisabled={locked}
                                        chatScrollRef={chatScrollRef}
                                        stickToBottomRef={stickToBottomRef}
                                        chatEndRef={chatEndRef}
                                        loading={pageLoading}
                                        creating={creating}
                                        running={isActive}
                                        steps={steps}
                                        messages={visibleMessages}
                                        timeline={timeline}
                                        approvals={visibleApprovals}
                                        decidingApprovalId={decidingApprovalId}
                                        handleApprovalDecision={
                                            handleApprovalDecision
                                        }
                                        handleQuizSubmit={handleQuizSubmit}
                                        historicalImageUrls={
                                            historicalImageUrls
                                        }
                                        liveImageUrls={liveImageUrls}
                                        activeImageGeneration={
                                            activeImageGeneration
                                        }
                                        isActive={isActive}
                                        cancelling={visibleCancelling}
                                        streamingAnswer={streamingAnswer}
                                        articleOutput={articleOutput}
                                        onOpenArticle={openArticle}
                                        thoughtDurations={visibleThoughtDurations}
                                        thinkingStartedAt={visibleThinkingStartedAt}
                                        reconnecting={visibleReconnecting}
                                        errorMessage={visibleErrorMessage}
                                        statusLine={statusLine}
                                        onEditMessage={handleEditMessage}
                                        onRegenerateMessage={handleRegenerateMessage}
                                        t={t}
                                    />

                                    <div className="shrink-0 bg-gradient-to-t from-canvas via-canvas/80 to-transparent pt-4">
                                        <AgentChatInputBar
                                            t={t}
                                            input={input}
                                            setInput={setInput}
                                            attachments={attachments}
                                            uploading={uploadingAttachments}
                                            isActive={isActive}
                                            isCancelling={visibleCancelling}
                                            awaitingApproval={awaitingApproval}
                                            creating={creating}
                                            hasConversation={true}
                                            onFilesSelected={
                                                handleFilesSelected
                                            }
                                            onRemoveAttachment={
                                                handleRemoveAttachment
                                            }
                                            onSubmit={handleSubmit}
                                            onStop={handleStop}
                                            deepThinking={deepThinking}
                                            onToggleDeepThinking={() =>
                                                setDeepThinking(
                                                    (current) => !current,
                                                )
                                            }
                                        />
                                    </div>
                                </>
                            )}
                        </>
                    )}
                </section>

                {showArtifact && !isMobile && (
                    <aside className="hidden min-h-0 w-[52%] border-l border-border lg:block">
                        {artifactPanel}
                    </aside>
                )}

                {showArtifact && isMobile && (
                    <div className="absolute inset-0 z-30 bg-canvas">
                        {artifactPanel}
                    </div>
                )}
            </div>

            <ProfileModal
                open={settingsOpen}
                onClose={() => setSettingsOpen(false)}
            />

            <AgentSessionSearchModal
                open={searchOpen}
                sessions={sessions}
                onClose={() => setSearchOpen(false)}
                onSelect={(id) => {
                    // 从图片画廊里搜到会话时也要切回对话视图，否则会停在画廊上看旧图。
                    setView("chat");
                    navigate(`/workspace/agent/${id}`);
                }}
            />
        </div>
    );
};

export default AgentChat;
