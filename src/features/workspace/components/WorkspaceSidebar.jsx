import { useEffect, useId, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { motion, useReducedMotion } from "framer-motion";
import {
    Brain,
    CalendarClock,
    Library,
    Blocks,
    FileText,
    History,
    Image,
    Loader2,
    PenLine,
    Pin,
    PinOff,
    Plus,
    Search,
    ShieldCheck,
    X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import WorkspaceConversationSearchModal from "./WorkspaceConversationSearchModal";
import WorkspaceAccountMenu from "./WorkspaceAccountMenu";
import RenameConversationModal from "./RenameConversationModal";

const FLUID_SPRING = {
    type: "spring",
    stiffness: 520,
    damping: 38,
    mass: 0.75,
};

const parseSessionTime = (value) => {
    if (!value) return 0;
    const parsed = new Date(
        typeof value === "string" ? value.replace(" ", "T") : value,
    ).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
};

const formatSessionTime = (value) => {
    const timestamp = parseSessionTime(value);
    if (!timestamp) return "";
    const date = new Date(timestamp);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
        return date.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
        });
    }
    return `${date.getMonth() + 1}/${date.getDate()}`;
};

const isMacPlatform = () =>
    typeof navigator !== "undefined" &&
    /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || "");

const SessionRow = ({
    session,
    active,
    hovered,
    onHoverStart,
    onSelect,
    onTogglePin,
    onRename,
    reduceMotion,
    t,
}) => {
    const pinned = Number(session.isPinned) === 1;
    const running = session.status === "running";
    const unread = !running && !active && Boolean(session.unread);
    const title = session.title || t("blog.agent.untitled", "未命名对话");

    return (
        <div
            onMouseEnter={onHoverStart}
            className={`group relative flex min-w-0 items-center rounded-xl transition-colors duration-150 ${
                active
                    ? "sidebar-pill-active bg-surface-muted text-ink"
                    : "border border-transparent text-ink-secondary hover:text-ink"
            }`}
        >
            {hovered && !active ? (
                <motion.span
                    layoutId="workspace-session-hover-pill"
                    aria-hidden="true"
                    transition={reduceMotion ? { duration: 0 } : FLUID_SPRING}
                    className="pointer-events-none absolute inset-0 rounded-xl bg-surface-hover"
                />
            ) : null}

            {active ? (
                <motion.span
                    layoutId="workspace-session-active-bar"
                    aria-hidden="true"
                    transition={reduceMotion ? { duration: 0 } : FLUID_SPRING}
                    className="pointer-events-none absolute left-1 top-1/2 z-10 h-3.5 w-[2.5px] -translate-y-1/2 rounded-full bg-brand"
                />
            ) : null}

            <button
                type="button"
                onClick={() => onSelect(session.id)}
                className="relative z-10 flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left transition-transform duration-100 active:scale-[0.99]"
            >
                {running || unread ? (
                    <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full bg-brand ${
                            running ? "animate-pulse" : ""
                        }`}
                    />
                ) : pinned ? (
                    <Pin
                        className="h-3 w-3 shrink-0 -rotate-12 text-ink-faint"
                        aria-hidden="true"
                    />
                ) : null}
                <span
                    className={`min-w-0 flex-1 truncate text-caption ${
                        active ? "font-semibold text-ink" : "font-normal"
                    }`}
                >
                    {title}
                </span>
                <span className="shrink-0 text-micro tabular-nums text-ink-faint transition-opacity duration-150 lg:group-hover:opacity-0 lg:group-focus-within:opacity-0">
                    {formatSessionTime(session.updatedAt || session.createdAt)}
                </span>
            </button>

            <div className="relative z-20 flex shrink-0 items-center gap-0.5 pr-1 lg:pointer-events-none lg:absolute lg:right-1.5 lg:top-1/2 lg:-translate-y-1/2 lg:rounded-lg lg:border lg:border-border-subtle lg:bg-surface-elevated/95 lg:p-0.5 lg:shadow-subtle lg:backdrop-blur-sm lg:opacity-0 lg:transition-all lg:duration-150 lg:group-hover:pointer-events-auto lg:group-hover:opacity-100 lg:group-focus-within:pointer-events-auto lg:group-focus-within:opacity-100">
                <button
                    type="button"
                    onClick={() => onTogglePin(session.id, !pinned)}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                    title={
                        pinned
                            ? t("workspace.agent.unpin", "取消置顶")
                            : t("workspace.agent.pin", "置顶")
                    }
                    aria-label={
                        pinned
                            ? t("workspace.agent.unpin", "取消置顶")
                            : t("workspace.agent.pin", "置顶")
                    }
                >
                    {pinned ? (
                        <PinOff className="h-3 w-3" aria-hidden="true" />
                    ) : (
                        <Pin className="h-3 w-3" aria-hidden="true" />
                    )}
                </button>
                <button
                    type="button"
                    onClick={() => onRename(session)}
                    aria-label={t("webAccount.rename")}
                    title={t("webAccount.rename")}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                >
                    <PenLine className="h-3 w-3" aria-hidden="true" />
                </button>
            </div>
        </div>
    );
};

SessionRow.propTypes = {
    session: PropTypes.shape({
        id: PropTypes.oneOfType([PropTypes.string, PropTypes.number])
            .isRequired,
        createdAt: PropTypes.string,
        isPinned: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
        status: PropTypes.string,
        title: PropTypes.string,
        unread: PropTypes.bool,
        updatedAt: PropTypes.string,
    }).isRequired,
    active: PropTypes.bool.isRequired,
    hovered: PropTypes.bool,
    onHoverStart: PropTypes.func,
    onSelect: PropTypes.func.isRequired,
    onTogglePin: PropTypes.func.isRequired,
    onRename: PropTypes.func,
    reduceMotion: PropTypes.bool,
    t: PropTypes.func.isRequired,
};

const WorkspaceSidebar = ({
    userInfo,
    sessions,
    activeConversationId,
    sessionsLoading,
    sessionsHasMore,
    sessionsLoadingMore,
    sessionsLoadError,
    sessionsLoadMoreError,
    onNewConversation,
    onSelectConversation,
    onTogglePin,
    onLoadSessions,
    onLoadMoreSessions,
    onOpenSettings,
    activeView,
    onSelectView,
    onRenameConversation,
    chatEnabled = true,
}) => {
    const { t } = useTranslation();
    const reduceMotion = useReducedMotion();
    const sidebarInstanceId = useId();
    const [historyOpen, setHistoryOpen] = useState(false);
    const [historyPinned, setHistoryPinned] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [renaming, setRenaming] = useState(null);
    const [hoveredNav, setHoveredNav] = useState(null);
    const [hoveredSessionId, setHoveredSessionId] = useState(null);
    const sessionListRef = useRef(null);
    const loadMoreSentinelRef = useRef(null);
    const shortcutLabel = useMemo(() => (isMacPlatform() ? "⌘K" : "Ctrl K"), []);

    const openSearch = (event) => {
        if (import.meta.env.DEV) {
            console.debug("[ConversationSearch] open-click", {
                at: new Date().toISOString(),
                sidebarInstanceId,
                clickCount: event?.detail,
                alreadyOpen: searchOpen,
            });
        }
        setSearchOpen(true);
    };

    // Global Cmd/Ctrl+K search shortcut & Escape to dismiss floating history card.
    useEffect(() => {
        if (!chatEnabled) return undefined;
        const handleKeyDown = (event) => {
            if (
                (event.metaKey || event.ctrlKey) &&
                event.key.toLowerCase() === "k"
            ) {
                event.preventDefault();
                setSearchOpen((current) => !current);
                return;
            }
            if (event.key === "Escape" && historyOpen && !historyPinned) {
                setHistoryOpen(false);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [chatEnabled, historyOpen, historyPinned]);

    const isViewActive = (view) => activeView === view;
    const chatIsActive = activeView === null && !activeConversationId;
    const newConversationClass = chatIsActive
        ? "sidebar-pill-active bg-surface-muted font-semibold text-ink"
        : "border border-transparent font-medium text-ink-secondary hover:text-ink";

    const primaryItems = [
        {
            view: "articles",
            icon: Library,
            label: t("contentLibrary.articles"),
        },
        {
            view: "plans",
            icon: CalendarClock,
            label: t("contentLibrary.plans"),
        },
        ...(chatEnabled
            ? [
                  {
                      view: "writing",
                      icon: PenLine,
                      label: t("workspace.agent.nav.writing"),
                  },
                  {
                      view: "documents",
                      icon: FileText,
                      label: t("workspace.agent.nav.documents"),
                  },
                  {
                      view: "memory",
                      icon: Brain,
                      label: t("workspace.agent.nav.memory"),
                  },
              ]
            : []),
    ];
    const utilityItems = [
        { view: "images", icon: Image, label: t("workspace.menu.images") },
        { view: "plugins", icon: Blocks, label: t("workspace.menu.plugins") },
        {
            view: "authenticator",
            icon: ShieldCheck,
            label: t("workspace.menu.authenticator"),
        },
    ];

    const { pinnedSessions, recentSessions, hasRunningSession } = useMemo(() => {
        const sorted = [...(sessions || [])].sort((a, b) => {
            const timeDifference =
                parseSessionTime(b.updatedAt || b.createdAt) -
                parseSessionTime(a.updatedAt || a.createdAt);
            return timeDifference || Number(b.id) - Number(a.id);
        });
        return {
            pinnedSessions: sorted.filter(
                (session) => Number(session.isPinned) === 1,
            ),
            recentSessions: sorted.filter(
                (session) => Number(session.isPinned) !== 1,
            ),
            hasRunningSession: sorted.some(
                (session) => session.status === "running",
            ),
        };
    }, [sessions]);

    useEffect(() => {
        const root = sessionListRef.current;
        const sentinel = loadMoreSentinelRef.current;
        if (
            !root ||
            !sentinel ||
            !sessionsHasMore ||
            sessionsLoadingMore ||
            sessionsLoadMoreError ||
            typeof onLoadMoreSessions !== "function" ||
            typeof IntersectionObserver === "undefined"
        ) {
            return undefined;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting))
                    onLoadMoreSessions();
            },
            { root, rootMargin: "120px" },
        );
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [
        onLoadMoreSessions,
        sessionsHasMore,
        sessionsLoadMoreError,
        sessionsLoadingMore,
        sessions.length,
    ]);

    const handleSelectSession = (sessionId) => {
        onSelectConversation(sessionId);
        if (!historyPinned) setHistoryOpen(false);
    };

    const handleNewChat = () => {
        onNewConversation();
        if (!historyPinned) setHistoryOpen(false);
    };

    const renderIslandNavItem = ({ view, icon: Icon, label }) => {
        const active = isViewActive(view);
        const hovered = hoveredNav === view;
        return (
            <button
                key={view}
                type="button"
                onClick={() => onSelectView(view)}
                onMouseEnter={() => setHoveredNav(view)}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={`group/nav relative flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-caption transition-all duration-150 active:scale-[0.97] xl:px-3 ${
                    active
                        ? "sidebar-pill-active bg-surface-muted font-semibold text-ink"
                        : "border border-transparent font-medium text-ink-secondary hover:text-ink"
                }`}
            >
                {hovered && !active ? (
                    <motion.span
                        layoutId="workspace-island-hover-pill"
                        aria-hidden="true"
                        transition={
                            reduceMotion ? { duration: 0 } : FLUID_SPRING
                        }
                        className="pointer-events-none absolute inset-0 rounded-full bg-surface-hover"
                    />
                ) : null}

                <Icon
                    className={`relative z-10 h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                        active
                            ? "text-ink"
                            : "text-ink-muted group-hover/nav:scale-110 group-hover/nav:text-ink"
                    }`}
                    aria-hidden="true"
                />
                <span className="relative z-10 whitespace-nowrap">{label}</span>

                {active ? (
                    <motion.span
                        layoutId="workspace-island-active-dot"
                        aria-hidden="true"
                        transition={
                            reduceMotion ? { duration: 0 } : FLUID_SPRING
                        }
                        className="pointer-events-none absolute -bottom-[1px] left-1/2 h-[2px] w-4 -translate-x-1/2 rounded-full bg-brand"
                    />
                ) : null}
            </button>
        );
    };

    const totalSessions = pinnedSessions.length + recentSessions.length;

    return (
        <>
            {/* Desktop Borderless Spatial Top Bar: Quiet edges + Single Hero Dynamic Island */}
            <header
                aria-label="DinQor Agent"
                className="relative z-[var(--z-header,40)] hidden h-16 shrink-0 items-center justify-between gap-4 bg-canvas px-5 lg:flex"
            >
                {/* Left quiet anchor: Brand + History toggle (no heavy pill border) */}
                <div className="flex shrink-0 items-center gap-1">
                    <button
                        type="button"
                        onClick={
                            chatEnabled
                                ? handleNewChat
                                : () => onSelectView("articles")
                        }
                        className="flex h-9 items-center gap-2 rounded-full px-2 text-left transition-colors hover:bg-surface-hover"
                        title="DinQor"
                    >
                        <img
                            src="/assets/workspace/workspace-logo.png"
                            alt=""
                            className="h-5 w-5 rounded-[5px] object-contain"
                        />
                        <span className="text-body font-semibold tracking-tight text-ink">
                            DinQor
                        </span>
                    </button>
                    {chatEnabled ? (
                        <button
                            type="button"
                            onClick={() => setHistoryOpen((open) => !open)}
                            aria-expanded={historyOpen}
                            aria-label={t("blog.agentChat.recentChats")}
                            title={t("blog.agentChat.recentChats")}
                            className={`relative flex h-8 items-center gap-1.5 rounded-full px-2.5 text-caption font-medium transition-all duration-150 active:scale-[0.96] ${
                                historyOpen
                                    ? "bg-surface-muted text-ink"
                                    : "text-ink-muted hover:bg-surface-hover hover:text-ink"
                            }`}
                        >
                            <History className="h-3.5 w-3.5" aria-hidden="true" />
                            {totalSessions > 0 ? (
                                <span className="text-micro tabular-nums">
                                    {totalSessions}
                                </span>
                            ) : null}
                            {hasRunningSession ? (
                                <span
                                    className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand"
                                    aria-hidden="true"
                                />
                            ) : null}
                        </button>
                    ) : null}
                </div>

                {/* Center Hero: Single Floating Dynamic Pill Island (zero scrollbars, full rounded caps) */}
                <div
                    onMouseLeave={() => setHoveredNav(null)}
                    className="spatial-island flex h-10 shrink-0 items-center gap-0.5 overflow-visible rounded-full p-1"
                >
                    {chatEnabled ? (
                        <>
                            <button
                                type="button"
                                onClick={handleNewChat}
                                onMouseEnter={() => setHoveredNav("__new__")}
                                aria-label={t(
                                    "workspace.agent.newConversation",
                                    "新建对话",
                                )}
                                aria-current={chatIsActive ? "page" : undefined}
                                className={`group/new-chat relative flex h-8 shrink-0 items-center gap-1.5 rounded-full pl-2 pr-3 text-caption transition-all duration-150 active:scale-[0.97] ${newConversationClass}`}
                            >
                                {hoveredNav === "__new__" && !chatIsActive ? (
                                    <motion.span
                                        layoutId="workspace-island-hover-pill"
                                        aria-hidden="true"
                                        transition={
                                            reduceMotion
                                                ? { duration: 0 }
                                                : FLUID_SPRING
                                        }
                                        className="pointer-events-none absolute inset-0 rounded-full bg-surface-hover"
                                    />
                                ) : null}
                                <span
                                    className={`relative z-10 grid h-5 w-5 shrink-0 place-items-center rounded-full transition-all duration-200 ${
                                        chatIsActive
                                            ? "bg-brand text-brand-contrast"
                                            : "bg-surface-muted text-ink-secondary group-hover/new-chat:bg-brand group-hover/new-chat:text-brand-contrast"
                                    }`}
                                >
                                    <Plus
                                        className="h-3 w-3 transition-transform duration-200 group-hover/new-chat:rotate-90"
                                        aria-hidden="true"
                                    />
                                </span>
                                <span className="relative z-10 whitespace-nowrap">
                                    {t(
                                        "workspace.agent.newConversation",
                                        "新建对话",
                                    )}
                                </span>
                            </button>

                            <span
                                className="mx-1 h-4 w-px shrink-0 bg-border"
                                aria-hidden="true"
                            />
                        </>
                    ) : null}

                    <nav
                        aria-label={t("workspace.agent.tools")}
                        className="flex shrink-0 items-center gap-0.5"
                    >
                        {primaryItems.map(renderIslandNavItem)}
                        <span
                            className="mx-1 h-4 w-px shrink-0 bg-border"
                            aria-hidden="true"
                        />
                        {utilityItems.map(renderIslandNavItem)}
                    </nav>
                </div>

                {/* Right quiet utilities: Clean Search trigger + Account menu */}
                <div className="flex shrink-0 items-center gap-1.5">
                    {chatEnabled ? (
                        <button
                            type="button"
                            onClick={openSearch}
                            className="group/search flex h-9 items-center gap-2 rounded-full px-2.5 text-caption text-ink-muted transition-all duration-150 hover:bg-surface-hover hover:text-ink active:scale-[0.96]"
                            title={`${t("workspace.agent.searchPlaceholder", "搜索对话")} (${shortcutLabel})`}
                            aria-label={t(
                                "workspace.agent.searchPlaceholder",
                                "搜索对话",
                            )}
                        >
                            <Search className="h-4 w-4" aria-hidden="true" />
                            <span className="hidden rounded-md border border-border bg-surface-muted/80 px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary transition-colors group-hover/search:text-ink xl:inline">
                                {shortcutLabel}
                            </span>
                        </button>
                    ) : null}

                    <WorkspaceAccountMenu
                        userInfo={userInfo}
                        onOpenSettings={onOpenSettings}
                        placement="bottom"
                    />
                </div>
            </header>

            {/* Mobile top bar */}
            <div className="relative z-[var(--z-header,40)] flex shrink-0 flex-col border-b border-border bg-canvas px-3 py-2 lg:hidden">
                <div className="flex h-9 items-center justify-between">
                    <div className="flex min-w-0 items-center gap-1.5">
                        {chatEnabled ? (
                            <button
                                type="button"
                                onClick={() => setHistoryOpen((open) => !open)}
                                aria-expanded={historyOpen}
                                aria-label={t("blog.agentChat.recentChats")}
                                className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors ${
                                    historyOpen
                                        ? "bg-surface-muted text-ink"
                                        : "text-ink-muted hover:bg-surface-hover hover:text-ink"
                                }`}
                            >
                                <History className="h-4 w-4" aria-hidden="true" />
                            </button>
                        ) : null}
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-border bg-surface-elevated">
                            <img
                                src="/assets/workspace/workspace-logo.png"
                                alt="DinQor"
                                className="h-4 w-4 rounded-[3px] object-contain"
                            />
                        </span>
                        <span className="truncate text-caption font-semibold text-ink">
                            DinQor
                        </span>
                    </div>
                    <div className="flex items-center gap-1">
                        {chatEnabled ? (
                            <>
                                <button
                                    type="button"
                                    onClick={handleNewChat}
                                    className={`grid h-8 w-8 place-items-center rounded-lg transition-colors ${
                                        chatIsActive
                                            ? "bg-surface-muted text-ink"
                                            : "text-ink-muted hover:bg-surface-hover hover:text-ink"
                                    }`}
                                    aria-label={t(
                                        "workspace.agent.newConversation",
                                    )}
                                    aria-current={
                                        chatIsActive ? "page" : undefined
                                    }
                                >
                                    <Plus className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={openSearch}
                                    className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                                    aria-label={t(
                                        "workspace.agent.searchPlaceholder",
                                    )}
                                >
                                    <Search className="h-4 w-4" />
                                </button>
                            </>
                        ) : null}
                        <WorkspaceAccountMenu
                            userInfo={userInfo}
                            onOpenSettings={onOpenSettings}
                            compact
                        />
                    </div>
                </div>
                <nav
                    className="mt-2 flex gap-1 overflow-x-auto pb-0.5"
                    aria-label={t("workspace.agent.workspaceNav")}
                >
                    {[...primaryItems, ...utilityItems].map(
                        ({ view, icon: Icon, label }) => {
                            const active =
                                view === "chat"
                                    ? !activeView
                                    : activeView === view;
                            return (
                                <button
                                    key={view}
                                    type="button"
                                    onClick={() => onSelectView(view)}
                                    aria-current={active ? "page" : undefined}
                                    className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-caption transition-colors ${
                                        active
                                            ? "sidebar-pill-active bg-surface-muted font-semibold text-ink"
                                            : "text-ink-muted hover:bg-surface-hover hover:text-ink"
                                    }`}
                                >
                                    <Icon
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                    />
                                    {label}
                                </button>
                            );
                        },
                    )}
                </nav>
            </div>

            {/* Transparent click-away layer when floating glass history card is unpinned */}
            {chatEnabled ? (
                <>
                    {historyOpen && !historyPinned ? (
                        <div
                            aria-hidden="true"
                            onClick={() => setHistoryOpen(false)}
                            className="fixed inset-0 z-[calc(var(--z-drawer,900)-1)] bg-scrim/35 lg:bg-transparent"
                        />
                    ) : null}

                    {/* Floating Glass History Card (Left suspended glass card, pinnable) */}
                    <aside
                aria-label={t("blog.agentChat.recentChats")}
                aria-hidden={!historyOpen}
                className={`spatial-glass-card fixed bottom-3 left-3 top-[66px] z-[var(--z-drawer,900)] flex w-72 max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-panel transition-all duration-200 ease-out motion-reduce:transition-none lg:top-[64px] ${
                    historyOpen
                        ? "pointer-events-auto translate-x-0 scale-100 opacity-100"
                        : "pointer-events-none -translate-x-4 scale-[0.98] opacity-0"
                }`}
            >
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle px-3.5 py-3">
                    <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-caption font-semibold text-ink">
                            {t("blog.agentChat.recentChats")}
                        </span>
                        {totalSessions > 0 ? (
                            <span className="rounded-full bg-surface-muted px-1.5 py-[1px] text-[10px] font-medium tabular-nums text-ink-muted">
                                {totalSessions}
                            </span>
                        ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                        <button
                            type="button"
                            onClick={openSearch}
                            className="grid h-7 w-7 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                            title={t(
                                "workspace.agent.searchPlaceholder",
                                "搜索对话",
                            )}
                            aria-label={t(
                                "workspace.agent.searchPlaceholder",
                                "搜索对话",
                            )}
                        >
                            <Search className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setHistoryPinned((pinned) => !pinned)}
                            aria-pressed={historyPinned}
                            className={`hidden h-7 w-7 place-items-center rounded-lg transition-colors lg:grid ${
                                historyPinned
                                    ? "bg-surface-muted text-ink"
                                    : "text-ink-muted hover:bg-surface-hover hover:text-ink"
                            }`}
                            title={
                                historyPinned
                                    ? t("workspace.agent.unpin", "取消置顶")
                                    : t("workspace.agent.pin", "置顶")
                            }
                            aria-label={
                                historyPinned
                                    ? t("workspace.agent.unpin", "取消置顶")
                                    : t("workspace.agent.pin", "置顶")
                            }
                        >
                            {historyPinned ? (
                                <PinOff
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                            ) : (
                                <Pin
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setHistoryPinned(false);
                                setHistoryOpen(false);
                            }}
                            className="grid h-7 w-7 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                            aria-label={t("common.aria.close", "Close")}
                            title={t("common.aria.close", "Close")}
                        >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                    </div>
                </div>

                <div
                    ref={sessionListRef}
                    onMouseLeave={() => setHoveredSessionId(null)}
                    className="sidebar-scroll min-h-0 flex-1 overflow-y-auto px-2 py-2.5"
                >
                    {pinnedSessions.length > 0 ? (
                        <div className="mb-3">
                            <div className="mb-1 px-2.5 text-micro font-medium text-ink-faint">
                                {t("workspace.agent.groups.pinned", "置顶")}
                            </div>
                            <div className="space-y-0.5">
                                {pinnedSessions.map((session) => (
                                    <SessionRow
                                        key={session.id}
                                        session={session}
                                        active={
                                            activeView === null &&
                                            String(activeConversationId) ===
                                                String(session.id)
                                        }
                                        hovered={
                                            String(hoveredSessionId) ===
                                            String(session.id)
                                        }
                                        onHoverStart={() =>
                                            setHoveredSessionId(session.id)
                                        }
                                        onSelect={handleSelectSession}
                                        onTogglePin={onTogglePin}
                                        onRename={setRenaming}
                                        reduceMotion={reduceMotion}
                                        t={t}
                                    />
                                ))}
                            </div>
                        </div>
                    ) : null}

                    <div>
                        <div className="mb-1 px-2.5 text-micro font-medium text-ink-faint">
                            {t("workspace.agent.groups.recent", "最近")}
                        </div>
                        <div className="space-y-0.5">
                            {recentSessions.length ? (
                                recentSessions.map((session) => (
                                    <SessionRow
                                        key={session.id}
                                        session={session}
                                        active={
                                            activeView === null &&
                                            String(activeConversationId) ===
                                                String(session.id)
                                        }
                                        hovered={
                                            String(hoveredSessionId) ===
                                            String(session.id)
                                        }
                                        onHoverStart={() =>
                                            setHoveredSessionId(session.id)
                                        }
                                        onSelect={handleSelectSession}
                                        onTogglePin={onTogglePin}
                                        onRename={setRenaming}
                                        reduceMotion={reduceMotion}
                                        t={t}
                                    />
                                ))
                            ) : sessionsLoadError && sessions.length === 0 ? (
                                <button
                                    type="button"
                                    onClick={() => onLoadSessions?.()}
                                    className="w-full rounded-lg px-2.5 py-1.5 text-left text-micro text-ink hover:bg-surface-hover"
                                >
                                    {t(
                                        "workspace.agent.loadSessionsFailed",
                                        "加载失败，点击重试",
                                    )}
                                </button>
                            ) : sessionsLoading && sessions.length === 0 ? (
                                <div
                                    className="space-y-1.5 px-2 py-1"
                                    aria-busy="true"
                                    aria-label={t(
                                        "workspace.agent.loadingSessions",
                                        "正在加载对话…",
                                    )}
                                >
                                    {["w-4/5", "w-3/5", "w-2/3", "w-1/2"].map(
                                        (width, idx) => (
                                            <div
                                                key={idx}
                                                className={`flex h-8 items-center rounded-lg px-2 ${
                                                    idx >= 2 ? "opacity-60" : ""
                                                }`}
                                            >
                                                <div
                                                    className={`h-2.5 animate-pulse rounded-full bg-ink-muted/10 ${width}`}
                                                />
                                            </div>
                                        ),
                                    )}
                                </div>
                            ) : (
                                <div className="px-2.5 py-1.5 text-micro text-ink-faint">
                                    {t(
                                        "workspace.agent.noConversations",
                                        "暂无会话",
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    <div
                        ref={loadMoreSentinelRef}
                        className="flex min-h-8 items-center justify-center px-2"
                    >
                        {sessionsLoadingMore ? (
                            <span className="flex items-center gap-2 text-micro text-ink-muted">
                                <Loader2
                                    className="h-3.5 w-3.5 animate-spin"
                                    aria-hidden="true"
                                />
                                {t(
                                    "workspace.agent.loadingSessions",
                                    "正在加载对话…",
                                )}
                            </span>
                        ) : sessionsLoadMoreError ? (
                            <button
                                type="button"
                                onClick={onLoadMoreSessions}
                                className="text-micro text-ink hover:underline"
                            >
                                {t(
                                    "workspace.agent.loadSessionsFailed",
                                    "加载失败，点击重试",
                                )}
                            </button>
                        ) : sessionsHasMore ? (
                            <button
                                type="button"
                                onClick={onLoadMoreSessions}
                                className="rounded-full px-2.5 py-1 text-micro text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                            >
                                {t(
                                    "workspace.agent.loadMoreSessions",
                                    "加载更多对话",
                                )}
                            </button>
                        ) : null}
                    </div>
                </div>
            </aside>

            {renaming ? (
                <RenameConversationModal
                    key={renaming.id}
                    session={renaming}
                    onClose={() => setRenaming(null)}
                    onSave={onRenameConversation}
                />
            ) : null}
            <WorkspaceConversationSearchModal
                open={searchOpen}
                onClose={() => setSearchOpen(false)}
                onSelect={handleSelectSession}
            />
                </>
            ) : null}
        </>
    );
};

WorkspaceSidebar.propTypes = {
    onRenameConversation: PropTypes.func,
    userInfo: PropTypes.shape({
        avatar: PropTypes.string,
        email: PropTypes.string,
        nickname: PropTypes.string,
        role: PropTypes.string,
        tier: PropTypes.string,
        username: PropTypes.string,
    }),
    sessions: PropTypes.arrayOf(PropTypes.object),
    sessionsLoading: PropTypes.bool,
    sessionsHasMore: PropTypes.bool,
    sessionsLoadingMore: PropTypes.bool,
    sessionsLoadError: PropTypes.bool,
    sessionsLoadMoreError: PropTypes.bool,
    activeConversationId: PropTypes.oneOfType([
        PropTypes.string,
        PropTypes.number,
    ]),
    onNewConversation: PropTypes.func.isRequired,
    onSelectConversation: PropTypes.func.isRequired,
    onTogglePin: PropTypes.func.isRequired,
    onRename: PropTypes.func,
    onLoadSessions: PropTypes.func,
    onLoadMoreSessions: PropTypes.func,
    onOpenSettings: PropTypes.func.isRequired,
    activeView: PropTypes.oneOf([
        "articles",
        "plans",
        "images",
        "plugins",
        "authenticator",
        "writing",
        "documents",
        "memory",
        null,
    ]),
    onSelectView: PropTypes.func.isRequired,
    chatEnabled: PropTypes.bool,
};

WorkspaceSidebar.defaultProps = {
    userInfo: null,
    sessions: [],
    sessionsLoading: false,
    sessionsHasMore: false,
    sessionsLoadingMore: false,
    sessionsLoadError: false,
    sessionsLoadMoreError: false,
    activeConversationId: null,
    activeView: null,
    chatEnabled: true,
};

export default WorkspaceSidebar;
