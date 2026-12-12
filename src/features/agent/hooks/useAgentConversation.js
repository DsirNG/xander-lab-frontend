import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { agentConversationService } from "../services/agentConversationService";
import {
    abortableDelay,
    asId,
    collapsePlanUpdates,
    isAbortError,
    normalizeRunVersion,
    readDeepThinkingPreference,
    restorePlanMessage,
    saveDeepThinkingPreference,
} from "../utils/conversationState";
import { useAgentConversationLive } from "./useAgentConversationLive";
import { useAgentSessions } from "./useAgentSessions";
import { restoreResultMessages } from "../components/resultCardModel";

const MAX_RECONNECT_DELAY_MS = 5000;
/**
 * Dindor 对话状态：服务端快照是事实来源，SSE 仅负责增量反馈与断线续传。
 */
export const useAgentConversation = ({ conversationId, enabled = true }) => {
    const { t: translate } = useTranslation();
    const translateRef = useRef(translate);
    useEffect(() => {
        translateRef.current = translate;
    }, [translate]);
    // UI language changes must not recreate route loaders or abort an active stream.
    const t = useCallback((...args) => translateRef.current(...args), []);
    const routeConversationId = asId(conversationId);
    const {
        sessions,
        sessionsLoading,
        sessionsHasMore,
        sessionsLoadingMore,
        sessionsLoadError,
        sessionsLoadMoreError,
        loadSessions,
        loadMoreSessions,
        prependSession,
        markConversationRead,
        setConversationPinned,
        markSessionRunning,
    } = useAgentSessions({ enabled });
    const [conversation, setConversation] = useState(null);
    const [messages, setMessages] = useState([]);
    const [workspaceResults, setWorkspaceResults] = useState([]);
    const [loading, setLoading] = useState(Boolean(enabled && routeConversationId));
    const [creating, setCreating] = useState(false);
    const [running, setRunning] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [approvals, setApprovals] = useState([]);
    const [decidingApprovalId, setDecidingApprovalId] = useState(null);
    const approvalLockRef = useRef(false);
    const [liveSteps, setLiveSteps] = useState([]);
    const [reconnecting, setReconnecting] = useState(false);
    const [errorMessage, setErrorMessage] = useState(null);
    // 深度思考是使用习惯而不是会话状态，所以记在本地、跨会话与刷新都保持。
    const [deepThinking, setDeepThinkingState] = useState(
        readDeepThinkingPreference,
    );

    const activeIdRef = useRef(routeConversationId);
    const routeControllerRef = useRef(null);
    const turnControllerRef = useRef(null);
    const createControllerRef = useRef(null);
    const creatingRef = useRef(false);
    const runningRef = useRef(false);
    const cancellingRef = useRef(false);
    const cancelRequestRef = useRef(0);
    const clientTurnRef = useRef(null);
    const pendingFirstMessageRef = useRef(null);
    const readReportedRef = useRef(new Set());
    const deepThinkingRef = useRef(deepThinking);

    /** 切换深度思考：写回本地偏好，让下一轮请求带上新的选择。 */
    const setDeepThinking = useCallback((next) => {
        const value =
            typeof next === "function"
                ? Boolean(next(deepThinkingRef.current))
                : Boolean(next);
        deepThinkingRef.current = value;
        saveDeepThinkingPreference(value);
        setDeepThinkingState(value);
    }, []);

    // Update before effects run so late responses from the previous route are ignored
    // during the very first render after a conversation navigation.
    activeIdRef.current = routeConversationId;

    const isCurrent = useCallback((id) => activeIdRef.current === asId(id), []);

    const updateRunning = useCallback((value) => {
        runningRef.current = value;
        setRunning(value);
    }, []);

    const updateCancelling = useCallback((value) => {
        cancellingRef.current = value;
        setCancelling(value);
    }, []);

    const {
        applyEvent,
        beginRunGeneration,
        clearLiveState,
        cursorRef,
        pushStep,
        runVersionRef,
        runStartedAtRef,
        streamEpochRef,
        thinkingStartedAtRef,
        thoughtDurations,
    } = useAgentConversationLive({
        t,
        isCurrent,
        setConversation,
        setErrorMessage,
        setLiveSteps,
        updateRunning,
    });

    const applySnapshot = useCallback(
        (id, detail, { clearLive = false } = {}) => {
            if (!isCurrent(id) || !detail) return null;
            const snapshot = detail.conversation ?? null;
            const nextRunVersion = snapshot
                ? normalizeRunVersion(snapshot.runVersion)
                : null;
            const runChanged =
                runVersionRef.current !== null &&
                nextRunVersion !== null &&
                runVersionRef.current !== nextRunVersion;
            const runStartNeedsSync = runVersionRef.current === null || runChanged;
            if (runChanged) {
                cancelRequestRef.current += 1;
                beginRunGeneration(nextRunVersion, { clearLive: false });
            }
            if (nextRunVersion !== null) runVersionRef.current = nextRunVersion;

            if (snapshot?.status === "running") {
                const runStartedAt = Date.parse(
                    snapshot.runStartedAt || snapshot.updatedAt || "",
                );
                if (Number.isFinite(runStartedAt)) {
                    runStartedAtRef.current = runStartedAt;
                    if (runStartNeedsSync || !thinkingStartedAtRef.current)
                        thinkingStartedAtRef.current = runStartedAt;
                }
            }

            setConversation(snapshot);
            if (snapshot?.status === "awaiting_approval") {
                setLiveSteps(current => current.filter(step => step.type !== "user" && step.type !== "tool" && step.type !== "tool_delta"));
            }
            setWorkspaceResults(
                Array.isArray(detail.workspaceResults)
                    ? detail.workspaceResults
                    : [],
            );
            setMessages(
                collapsePlanUpdates(
                    restorePlanMessage(restoreResultMessages(detail.messages, detail.workspaceResults, snapshot?.id), snapshot),
                ),
            );
            const status = snapshot?.status;
            if (status === "running") {
                updateRunning(true);
                if (runChanged) updateCancelling(false);
            } else if (
                status === "ready" ||
                status === "failed" ||
                status === "awaiting_approval"
            ) {
                updateRunning(false);
                updateCancelling(false);
            }
            if (status === "failed") {
                setErrorMessage(
                    snapshot?.errorMessage || t("blog.agentChat.failed"),
                );
            } else if (
                status === "ready" ||
                status === "awaiting_approval" ||
                (status === "running" && runChanged)
            ) {
                setErrorMessage(null);
            }
            if (clearLive && !runChanged) clearLiveState({ preserveImagePreviews: status === "failed" });
            return { runChanged, runVersion: nextRunVersion, status };
        },
        [
            beginRunGeneration,
            clearLiveState,
            isCurrent,
            runStartedAtRef,
            runVersionRef,
            thinkingStartedAtRef,
            t,
            updateCancelling,
            updateRunning,
        ],
    );

    const refreshAfterClientError = useCallback(
        async (id, signal, fallbackMessage) => {
            try {
                const detail = await agentConversationService.get(id, {
                    _silent: true,
                    dedupe: false,
                    signal,
                });
                const result = applySnapshot(id, detail, {
                    clearLive: detail?.conversation?.status !== "running",
                });
                if (result?.status === "ready" || result?.status === "failed") {
                    setReconnecting(false);
                }
            } catch (error) {
                if (signal.aborted || isAbortError(error) || !isCurrent(id))
                    return;
                setErrorMessage(error.message || fallbackMessage);
                setReconnecting(false);
            }
        },
        [applySnapshot, isCurrent],
    );

    const loadApprovals = useCallback(
        async (id, signal) => {
            const items = await agentConversationService.listApprovals(id, {
                _silent: true,
                dedupe: false,
                signal,
            });
            if (isCurrent(id)) {
                setApprovals(
                    Array.isArray(items)
                        ? items.filter(
                              (approval) => approval?.status === "PENDING",
                          )
                        : [],
                );
            }
            return items;
        },
        [isCurrent],
    );

    useEffect(() => {
        const id = conversation?.id;
        if (!id || conversation?.status !== "awaiting_approval") {
            setApprovals([]);
            return undefined;
        }
        const controller = new AbortController();
        loadApprovals(id, controller.signal).catch((error) => {
            if (!controller.signal.aborted && isCurrent(id)) {
                setErrorMessage(
                    error.message || t("blog.agentChat.loadFailed"),
                );
            }
        });
        return () => controller.abort();
    }, [conversation?.id, conversation?.status, isCurrent, loadApprovals, t]);

    const refreshMessages = useCallback(
        async (id, config = {}) => {
            const detail = await agentConversationService.get(id, {
                _silent: true,
                ...config,
            });
            applySnapshot(id, detail, {
                clearLive: detail?.conversation?.status !== "running",
            });
            return detail;
        },
        [applySnapshot],
    );

    /** Reconnect until the durable snapshot reaches ready/failed or the route changes. */
    const recoverConversation = useCallback(
        async (id, signal, initialDetail = null) => {
            let detail = initialDetail;
            let reconnectAttempt = 0;

            while (!signal.aborted && isCurrent(id)) {
                try {
                    detail =
                        detail ||
                        (await agentConversationService.get(id, {
                            _silent: true,
                            dedupe: false,
                            signal,
                        }));
                    const snapshotResult = applySnapshot(id, detail);
                    if (!snapshotResult || signal.aborted || !isCurrent(id))
                        return;
                    if (
                        snapshotResult.status === "ready" ||
                        snapshotResult.status === "failed"
                    ) {
                        clearLiveState({ preserveImagePreviews: snapshotResult.status === "failed" });
                        setReconnecting(false);
                        return;
                    }
                    if (snapshotResult.status !== "running") return;

                    updateRunning(true);
                    setReconnecting(reconnectAttempt > 0);
                    const subscribedRunVersion = snapshotResult.runVersion;
                    const streamEpoch = ++streamEpochRef.current;
                    try {
                        await agentConversationService.subscribeEvents(
                            id,
                            cursorRef.current || undefined,
                            (payload) => applyEvent(id, streamEpoch, payload),
                            { _silent: true, signal, params: { runVersion: subscribedRunVersion } },
                        );
                    } finally {
                        if (streamEpochRef.current === streamEpoch)
                            streamEpochRef.current += 1;
                    }

                    if (signal.aborted || !isCurrent(id)) return;
                    detail = await agentConversationService.get(id, {
                        _silent: true,
                        dedupe: false,
                        signal,
                    });
                    const latestSnapshot = applySnapshot(id, detail);
                    if (!latestSnapshot || signal.aborted || !isCurrent(id))
                        return;
                    if (
                        latestSnapshot.status === "ready" ||
                        latestSnapshot.status === "failed"
                    ) {
                        clearLiveState({ preserveImagePreviews: latestSnapshot.status === "failed" });
                        setReconnecting(false);
                        return;
                    }
                    if (latestSnapshot.status !== "running") return;
                    if (
                        latestSnapshot.runChanged ||
                        latestSnapshot.runVersion !== subscribedRunVersion
                    ) {
                        reconnectAttempt = 0;
                        continue;
                    }
                    reconnectAttempt += 1;
                } catch (error) {
                    if (signal.aborted || isAbortError(error) || !isCurrent(id))
                        return;
                    if (error?.status && error.status < 500) {
                        await refreshAfterClientError(
                            id,
                            signal,
                            error.message || t("blog.agentChat.loadFailed"),
                        );
                        return;
                    }
                    detail = null;
                    reconnectAttempt += 1;
                    setReconnecting(true);
                }

                const delay = Math.min(
                    500 * 2 ** Math.max(0, reconnectAttempt - 1),
                    MAX_RECONNECT_DELAY_MS,
                );
                try {
                    await abortableDelay(delay, signal);
                } catch {
                    return;
                }
            }
        },
        [
            applyEvent,
            applySnapshot,
            clearLiveState,
            cursorRef,
            isCurrent,
            refreshAfterClientError,
            streamEpochRef,
            t,
            updateRunning,
        ],
    );

    const openConversation = useCallback(
        async (id, signal) => {
            try {
                const detail = await agentConversationService.get(id, {
                    _silent: true,
                    dedupe: false,
                    signal,
                });
                const snapshotResult = applySnapshot(id, detail);
                if (!snapshotResult || signal.aborted || !isCurrent(id)) return;
                setLoading(false);
                if (detail?.conversation?.status === "running") {
                    await recoverConversation(id, signal, detail);
                    if (!signal.aborted && isCurrent(id)) await loadSessions();
                } else {
                    clearLiveState();
                }
            } catch (error) {
                if (!signal.aborted && !isAbortError(error) && isCurrent(id)) {
                    setErrorMessage(
                        error.message || t("blog.agentChat.loadFailed"),
                    );
                }
            } finally {
                if (!signal.aborted && isCurrent(id)) setLoading(false);
            }
        },
        [
            applySnapshot,
            clearLiveState,
            isCurrent,
            loadSessions,
            recoverConversation,
            t,
        ],
    );

    /** Send subsequent turns. New conversations are started by create() on the server. */
    const sendMessage = useCallback(
        async (
            content,
            {
                displayUserMessage = true,
                attachments = [],
                deepThinking: deepThinkingOverride,
            } = {},
        ) => {
            const id = activeIdRef.current;
            const text = content?.trim();
            if (!id || !text || runningRef.current || creatingRef.current)
                return false;

            turnControllerRef.current?.abort();
            const controller = new AbortController();
            turnControllerRef.current = controller;
            beginRunGeneration(null, { clearLive: displayUserMessage });
            const clientTurnId = crypto.randomUUID();
            let acknowledge;
            const accepted = new Promise(resolve => { acknowledge = resolve; });
            clientTurnRef.current = { clientTurnId, accepted };
            cancelRequestRef.current += 1;
            updateCancelling(false);
            updateRunning(true);
            setConversation((current) =>
                current ? { ...current, status: "running" } : current,
            );
            markSessionRunning(id);
            if (displayUserMessage) {
                pushStep({
                    type: "user",
                    content: text,
                    ...(attachments.length > 0 ? { attachments } : {}),
                });
            }

            try {
                const streamEpoch = ++streamEpochRef.current;
                try {
                    await agentConversationService.sendMessageStream(
                        id,
                        text,
                        attachments,
                        (payload) => {
                            if (payload.event === "accepted" || payload.event === "started") {
                                const version = Number(payload.data?.runVersion);
                                if (Number.isSafeInteger(version) && version > 0) acknowledge(version);
                            }
                            applyEvent(id, streamEpoch, payload);
                        },
                        { _silent: true, signal: controller.signal, clientTurnId },
                        deepThinkingOverride ?? deepThinkingRef.current,
                    );
                } finally {
                    acknowledge(null);
                    if (streamEpochRef.current === streamEpoch)
                        streamEpochRef.current += 1;
                }
                if (!controller.signal.aborted && isCurrent(id)) {
                    await recoverConversation(id, controller.signal);
                    if (!controller.signal.aborted && isCurrent(id))
                        await loadSessions();
                }
                return true;
            } catch (error) {
                if (
                    controller.signal.aborted ||
                    isAbortError(error) ||
                    !isCurrent(id)
                )
                    return false;
                if (error?.status && error.status < 500) {
                    setErrorMessage(
                        error.message || t("blog.agentChat.sendFailed"),
                    );
                    await refreshAfterClientError(
                        id,
                        controller.signal,
                        error.message || t("blog.agentChat.sendFailed"),
                    );
                    return false;
                }
                setReconnecting(true);
                await recoverConversation(id, controller.signal);
                if (!controller.signal.aborted && isCurrent(id))
                    await loadSessions();
                return true;
            } finally {
                if (turnControllerRef.current === controller)
                    turnControllerRef.current = null;
            }
        },
        [
            applyEvent,
            beginRunGeneration,
            isCurrent,
            loadSessions,
            markSessionRunning,
            pushStep,
            recoverConversation,
            refreshAfterClientError,
            streamEpochRef,
            t,
            updateCancelling,
            updateRunning,
        ],
    );

    const cancelTurn = useCallback(async () => {
        const id = activeIdRef.current;
        if (!id || !runningRef.current || cancellingRef.current) return;
        const cancelRequest = ++cancelRequestRef.current;
        updateCancelling(true);
        try {
            const version = Number(runVersionRef.current);
            const pending = clientTurnRef.current;
            const target = version > 0 ? { runVersion: version } : { clientTurnId: pending?.clientTurnId };
            if (!target.runVersion && !target.clientTurnId) throw new Error(t("blog.agentChat.stopFailed"));
            const stop = (identity) => agentConversationService.cancel(id, identity, {
                _silent: true, dedupe: false, _skipRetry: true,
            });
            let cancelledConversation;
            try {
                cancelledConversation = await stop(target);
            } catch (error) {
                // The stop may have reached D1 before the original POST. Retry only
                // after that exact stream acknowledges, never against a new snapshot.
                if (error?.status !== 409 || !target.clientTurnId) throw error;
                const acceptedVersion = await pending.accepted;
                if (!isCurrent(id) || cancelRequestRef.current !== cancelRequest) return;
                if (!acceptedVersion) throw error;
                cancelledConversation = await stop({ ...target, runVersion: acceptedVersion });
            }
            if (!isCurrent(id) || cancelRequestRef.current !== cancelRequest)
                return;

            if (cancelledConversation?.status === "running") {
                if (Number(cancelledConversation.cancelRequested) !== 1) {
                    setErrorMessage(t("blog.agentChat.stopFailed"));
                    updateCancelling(false);
                }
                return;
            }

            if (cancelledConversation?.status) {
                setConversation((current) =>
                    current && String(current.id) === id
                        ? { ...current, ...cancelledConversation }
                        : current,
                );
                updateRunning(false);
                updateCancelling(false);
            }
        } catch (error) {
            if (
                isCurrent(id) &&
                cancelRequestRef.current === cancelRequest &&
                !isAbortError(error)
            ) {
                updateCancelling(false);
                if (runningRef.current) {
                    setErrorMessage(
                        error.message || t("blog.agentChat.stopFailed"),
                    );
                }
            }
        }
    }, [isCurrent, runVersionRef, t, updateCancelling, updateRunning]);

    const decideApproval = useCallback(
        async (
            approvalId,
            approved,
            reason = "",
            location = null,
            localPublishResult = null,
        ) => {
            const id = activeIdRef.current;
            if (!id || !approvalId || approvalLockRef.current) return null;
            approvalLockRef.current = true;
            setDecidingApprovalId(approvalId);
            try {
                const decision = await agentConversationService.decideApproval(
                    id,
                    approvalId,
                    approved,
                    reason,
                    location,
                    { _silent: true, dedupe: false },
                    localPublishResult,
                );
                const detail = await agentConversationService.get(id, {
                    _silent: true,
                    dedupe: false,
                });
                applySnapshot(id, detail);
                await loadSessions();
                if (
                    approved &&
                    detail?.conversation?.status === "running" &&
                    routeControllerRef.current &&
                    !routeControllerRef.current.signal.aborted
                ) {
                    updateRunning(true);
                    void recoverConversation(
                        id,
                        routeControllerRef.current.signal,
                        detail,
                    );
                }
                return decision;
            } finally {
                approvalLockRef.current = false;
                setDecidingApprovalId(null);
            }
        },
        [
            applySnapshot,
            loadSessions,
            recoverConversation,
            updateRunning,
        ],
    );

    /** 创建会话壳；首条消息在会话快照就绪后经 /messages/stream 发送，与后续轮次共用同一流式接口。 */
    const createConversation = useCallback(
        async (content, attachments = []) => {
            const text = content?.trim();
            if (!text) throw new Error(t("blog.agentChat.inputRequired"));
            if (creatingRef.current) return null;

            creatingRef.current = true;
            setCreating(true);
            setErrorMessage(null);

            createControllerRef.current?.abort();
            const controller = new AbortController();
            createControllerRef.current = controller;
            try {
                const detail = await agentConversationService.create(text, {
                    dedupe: false,
                    _silent: true,
                    signal: controller.signal,
                });
                const id = detail?.conversation?.id;
                if (id) {
                    pushStep({
                        type: "user",
                        content: text,
                        ...(attachments.length > 0 ? { attachments } : {}),
                    });
                    prependSession(detail.conversation);
                    pendingFirstMessageRef.current = {
                        id: String(id),
                        text,
                        attachments,
                        detail,
                        routeInitialized: false,
                        sent: false,
                    };
                }
                return detail;
            } catch (error) {
                if (
                    !controller.signal.aborted &&
                    createControllerRef.current === controller &&
                    !isAbortError(error)
                ) {
                    setErrorMessage(
                        error.message || t("blog.agentChat.sendFailed"),
                    );
                    clearLiveState();
                }
                throw error;
            } finally {
                if (createControllerRef.current === controller) {
                    createControllerRef.current = null;
                    creatingRef.current = false;
                    setCreating(false);
                }
            }
        },
        [clearLiveState, prependSession, pushStep, t],
    );

    const reset = useCallback(() => {
        beginRunGeneration();
        cancelRequestRef.current += 1;
        updateCancelling(false);
        pendingFirstMessageRef.current = null;
        routeControllerRef.current?.abort();
        turnControllerRef.current?.abort();
        createControllerRef.current?.abort();
        setConversation(null);
        setMessages([]);
        setWorkspaceResults([]);
        setLoading(false);
        updateRunning(false);
        setReconnecting(false);
        setErrorMessage(null);
    }, [beginRunGeneration, updateCancelling, updateRunning]);

    useEffect(() => {
        const id = asId(conversationId);
        let pending = pendingFirstMessageRef.current;
        if (pending && pending.id !== id) {
            pendingFirstMessageRef.current = null;
            pending = null;
        }
        const isNewlyCreated = Boolean(id && pending?.id === id);

        // React StrictMode may replay this effect. Keep the optimistic conversation
        // intact and do not start a competing recovery request for the same shell.
        if (isNewlyCreated && pending.routeInitialized) return undefined;
        if (isNewlyCreated) pending.routeInitialized = true;

        beginRunGeneration(null, { clearLive: !isNewlyCreated });
        clientTurnRef.current = null;
        cancelRequestRef.current += 1;
        updateCancelling(false);
        routeControllerRef.current?.abort();
        turnControllerRef.current?.abort();
        activeIdRef.current = id;
        setReconnecting(false);
        updateRunning(false);

        if (!enabled || !id) {
            setConversation(null);
            setMessages([]);
            setWorkspaceResults([]);
            setLoading(false);
            return undefined;
        }

        // 切换会话时重置消息列表，触发即时骨架屏加载，消除响应滞后感。
        setConversation(null);
        if (isNewlyCreated && pending?.detail) {
            applySnapshot(id, pending.detail);
            setLoading(false);
            return undefined;
        }
        setMessages([]);
        setWorkspaceResults([]);
        setLoading(true);
        const controller = new AbortController();
        routeControllerRef.current = controller;
        openConversation(id, controller.signal);
        return () => {
            streamEpochRef.current += 1;
            controller.abort();
        };
    }, [
        applySnapshot,
        beginRunGeneration,
        conversationId,
        enabled,
        openConversation,
        streamEpochRef,
        updateCancelling,
        updateRunning,
    ]);

    // 新会话首条消息在快照就绪后经 /messages/stream 发送，避免首轮走 /events 恢复而整体一次性出现。
    useEffect(() => {
        const pending = pendingFirstMessageRef.current;
        const convId = activeIdRef.current;
        if (!pending || pending.sent || !convId || loading || !conversation)
            return;
        if (pending.id !== convId || String(conversation.id) !== convId) return;
        if (conversation.status === "running") return;
        pending.sent = true;
        sendMessage(pending.text, {
            displayUserMessage: false,
            attachments: pending.attachments,
        });
    }, [loading, conversation, sendMessage]);

    // 已读时机：正在看的会话不在执行中（打开旧会话，或在本会话里看到这一轮收口）。
    useEffect(() => {
        const id = activeIdRef.current;
        if (!id || !conversation || String(conversation.id) !== id) return;
        if (conversation.status === "running" || !conversation.unread) return;
        const key = `${id}:${conversation.lastCompletedAt ?? ""}`;
        if (readReportedRef.current.has(key)) return;
        readReportedRef.current.add(key);
        setConversation((current) =>
            current && String(current.id) === id
                ? { ...current, unread: false }
                : current,
        );
        markConversationRead(id).then((ok) => {
            if (!ok) readReportedRef.current.delete(key);
        });
    }, [conversation, markConversationRead]);

    useEffect(
        () => () => {
            streamEpochRef.current += 1;
            routeControllerRef.current?.abort();
            turnControllerRef.current?.abort();
            createControllerRef.current?.abort();
        },
        [streamEpochRef],
    );

    const renameConversation = useCallback(async (id, title) => {
        const updated = await agentConversationService.rename(id, title, { _silent: true, dedupe: false });
        setConversation(current => String(current?.id) === String(id) ? { ...current, ...updated } : current);
        await loadSessions({ quiet: true });
        return updated;
    }, [loadSessions]);

    // Do not replace the source snapshot until the branch's first turn is accepted.
    // Keep the same identity across a lost fork/submit response, never resend on recovery.
    const editIntentRef = useRef(null);
    const forkConversation = useCallback(async (messageId, text, attachments) => {
        const id = activeIdRef.current;
        if (!id || !Number.isSafeInteger(messageId) || messageId <= 0 || creatingRef.current || runningRef.current) return null;
        const previous = editIntentRef.current;
        if (previous?.id !== id || previous.messageId !== messageId || previous.text !== text) {
            editIntentRef.current = { id, messageId, text, key: crypto.randomUUID() };
        }
        const { key } = editIntentRef.current;
        const controller = new AbortController();
        const config = { _silent: true, signal: controller.signal };
        const epoch = streamEpochRef.current;
        const current = () => !controller.signal.aborted && isCurrent(id) && streamEpochRef.current === epoch;
        createControllerRef.current = controller;
        creatingRef.current = true;
        setCreating(true);
        try {
            const detail = await agentConversationService.fork(id, messageId, key, text, config);
            const branch = detail?.conversation;
            if (!current() || !branch?.id) return null;
            if (branch.clientTurnId !== key) {
                await new Promise((resolve, reject) => {
                    // The branch will recover via its own cursor. Keep the initiating
                    // stream alive for inline Workers but never feed it to the source UI.
                    agentConversationService.sendMessageStream(
                        branch.id, text, attachments,
                        ({ event }) => {
                            if (event === "accepted" || event === "started") resolve();
                        },
                        { ...config, clientTurnId: key }, deepThinkingRef.current,
                    ).then(() => reject(new Error(t("blog.agentChat.sendFailed"))), reject);
                });
            }
            if (!current()) return null;
            editIntentRef.current = null;
            prependSession(branch);
            return branch.id;
        } catch (error) {
            if (current() && !isAbortError(error)) throw error;
            return null;
        } finally {
            if (createControllerRef.current === controller) {
                createControllerRef.current = null;
                creatingRef.current = false;
                setCreating(false);
            }
        }
    }, [isCurrent, prependSession, streamEpochRef, t]);

    return {
        renameConversation,
        forkConversation,
        sessions,
        sessionsLoading,
        sessionsHasMore,
        sessionsLoadingMore,
        sessionsLoadError,
        sessionsLoadMoreError,
        conversation,
        messages,
        workspaceResults,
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
        thinkingStartedAt:
            thinkingStartedAtRef.current ?? runStartedAtRef.current,
        deepThinking,
        setDeepThinking,
        loadSessions,
        loadMoreSessions,
        openConversation,
        sendMessage,
        cancelTurn,
        decideApproval,
        createConversation,
        setConversationPinned,
        markConversationRead,
        reset,
        refreshMessages,
    };
};

// Keep the historical import path stable while the pure formatters live outside the Hook.
export { toolCallSummary, compactToolResult } from "../utils/toolMessages";
