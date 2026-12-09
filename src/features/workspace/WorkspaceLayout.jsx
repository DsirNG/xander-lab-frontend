import {
    Suspense,
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useState,
} from "react";
import { flushSync } from "react-dom";
import {
    Outlet,
    useLocation,
    useNavigate,
    useParams,
    useSearchParams,
} from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ProtectedRoute, useAuthSession } from "@features/auth";
import { useToast } from "@shared/hooks/useToast";
import { agentPluginService, getAgentConfig, useAgentConversation, AgentImagesPage } from "@features/agent";
import {
    BlogManagePage,
    BlogPlansPage,
    BlogPlanDetailPage,
    BlogPublishPage,
} from "@features/blog";
import { WorkspaceAuthenticatorPage } from "@features/authenticator";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import ProfileModal from "./components/ProfileModal";
import WorkspaceShell from "./components/WorkspaceShell";
import WorkspaceSidebar from "./components/WorkspaceSidebar";
import WorkspacePluginsPage from "./pages/WorkspacePluginsPage";

const THEME_STORAGE_KEY = "dinqor.workspace.theme";
const ACCENT_STORAGE_KEY = "dinqor.workspace.accent";
const VALID_ACCENTS = ["mono", "blue", "emerald", "violet", "amber", "rose"];
const readThemePreference = () => {
    try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        return ["light", "dark", "system"].includes(stored) ? stored : "system";
    } catch {
        return "system";
    }
};
const readAccentPreference = () => {
    try {
        const stored = window.localStorage.getItem(ACCENT_STORAGE_KEY);
        return VALID_ACCENTS.includes(stored) ? stored : "mono";
    } catch {
        return "mono";
    }
};

const WorkspaceLayoutInner = () => {
    const { userInfo } = useAuthSession();
    const navigate = useNavigate();
    const location = useLocation();
    const toast = useToast();
    const reduceMotion = useReducedMotion();
    const skipMotion =
        Boolean(reduceMotion) || import.meta.env.MODE === "test";
    const { conversationId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const requestedView = searchParams.get("view");
    const activeView = [
        "images",
        "plugins",
        "authenticator",
        "writing",
        "documents",
        "memory",
        "articles",
        "plans",
        "publish",
    ].includes(requestedView)
        ? requestedView
        : null;
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [settingsTab, setSettingsTab] = useState("account");
    const [themeMode, setThemeMode] = useState(readThemePreference);
    const [accentColor, setAccentColor] = useState(readAccentPreference);
    const [systemPrefersDark, setSystemPrefersDark] = useState(
        () =>
            window.matchMedia?.("(prefers-color-scheme: dark)").matches ??
            false,
    );
    const [skills, setSkills] = useState([]);
    const [mcpServers, setMcpServers] = useState([]);
    const [chatEnabled, setChatEnabled] = useState(false);
    const [chatConfigLoading, setChatConfigLoading] = useState(true);
    const isChatOnlyView =
        activeView === null ||
        ["writing", "documents", "memory"].includes(activeView);
    const agent = useAgentConversation({
        conversationId,
        enabled: chatEnabled,
    });
    const resolvedTheme =
        themeMode === "system"
            ? systemPrefersDark
                ? "dark"
                : "light"
            : themeMode;

    useEffect(() => {
        try {
            window.localStorage.setItem(THEME_STORAGE_KEY, themeMode);
        } catch {
            // Keep the current selection for this session if storage is unavailable.
        }
    }, [themeMode]);

    useEffect(() => {
        try {
            window.localStorage.setItem(ACCENT_STORAGE_KEY, accentColor);
        } catch {
            // Keep the current selection for this session if storage is unavailable.
        }
    }, [accentColor]);

    useEffect(() => {
        const media = window.matchMedia?.("(prefers-color-scheme: dark)");
        if (!media) return undefined;
        const updateSystemTheme = () => setSystemPrefersDark(media.matches);
        updateSystemTheme();
        media.addEventListener?.("change", updateSystemTheme);
        return () => media.removeEventListener?.("change", updateSystemTheme);
    }, []);

    useLayoutEffect(() => {
        document.documentElement.dataset.theme = resolvedTheme;
        document.documentElement.dataset.accent = accentColor;
        document.documentElement.style.colorScheme = resolvedTheme;
    }, [accentColor, resolvedTheme]);

    const runCircularReveal = useCallback(
        (event, applyChange) => {
            if (
                skipMotion ||
                typeof document === "undefined" ||
                typeof document.startViewTransition !== "function"
            ) {
                applyChange();
                return;
            }

            let x = window.innerWidth / 2;
            let y = window.innerHeight / 2;
            if (
                event &&
                typeof event.clientX === "number" &&
                typeof event.clientY === "number" &&
                (event.clientX !== 0 || event.clientY !== 0)
            ) {
                x = event.clientX;
                y = event.clientY;
            } else if (event?.currentTarget?.getBoundingClientRect) {
                const rect = event.currentTarget.getBoundingClientRect();
                x = rect.left + rect.width / 2;
                y = rect.top + rect.height / 2;
            }

            const endRadius = Math.hypot(
                Math.max(x, window.innerWidth - x),
                Math.max(y, window.innerHeight - y),
            );

            const transition = document.startViewTransition(() => {
                flushSync(applyChange);
            });

            transition.ready
                .then(() => {
                    document.documentElement.animate(
                        {
                            clipPath: [
                                `circle(0px at ${x}px ${y}px)`,
                                `circle(${endRadius}px at ${x}px ${y}px)`,
                            ],
                        },
                        {
                            duration: 480,
                            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                            pseudoElement: "::view-transition-new(root)",
                        },
                    );
                })
                .catch(() => {});
        },
        [skipMotion],
    );

    const handleThemeModeChange = useCallback(
        (nextMode, event) => {
            const nextResolved =
                nextMode === "system"
                    ? systemPrefersDark
                        ? "dark"
                        : "light"
                    : nextMode;
            if (nextResolved === resolvedTheme) {
                setThemeMode(nextMode);
                return;
            }
            runCircularReveal(event, () => {
                setThemeMode(nextMode);
                document.documentElement.dataset.theme = nextResolved;
                document.documentElement.style.colorScheme = nextResolved;
            });
        },
        [resolvedTheme, runCircularReveal, systemPrefersDark],
    );

    const handleAccentColorChange = useCallback(
        (nextAccent, event) => {
            if (nextAccent === accentColor) return;
            runCircularReveal(event, () => {
                setAccentColor(nextAccent);
                document.documentElement.dataset.accent = nextAccent;
            });
        },
        [accentColor, runCircularReveal],
    );

    const hasMcpOAuthRequest = useMemo(
        () =>
            Boolean(
                new URLSearchParams(location.search).get("mcpOAuthRequest"),
            ),
        [location.search],
    );

    useEffect(() => {
        if (hasMcpOAuthRequest) setSettingsOpen(true);
    }, [hasMcpOAuthRequest]);

    useEffect(() => {
        if (activeView === "authenticator") {
            setSettingsTab("authenticator");
            setSettingsOpen(true);
            setSearchParams(
                (current) => {
                    const next = new URLSearchParams(current);
                    next.delete("view");
                    return next;
                },
                { replace: true },
            );
        }
    }, [activeView, setSearchParams]);

    useEffect(() => {
        const controller = new AbortController();
        getAgentConfig({ signal: controller.signal })
            .then((config) => {
                if (!controller.signal.aborted) {
                    setChatEnabled(
                        Boolean(config?.webChatEnabled ?? config?.chatEnabled),
                    );
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setChatEnabled(false);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setChatConfigLoading(false);
                }
            });
        return () => controller.abort();
    }, []);

    useEffect(() => {
        if (!chatConfigLoading && !chatEnabled && isChatOnlyView) {
            navigate("/app?view=articles", { replace: true });
        }
    }, [chatConfigLoading, chatEnabled, isChatOnlyView, navigate]);

    useEffect(() => {
        let active = true;
        Promise.allSettled([
            agentPluginService.listSkills(),
            agentPluginService.listMcpServers(),
        ]).then(([skillsResult, serversResult]) => {
            if (!active) return;
            if (skillsResult.status === "fulfilled") {
                setSkills(
                    Array.isArray(skillsResult.value) ? skillsResult.value : [],
                );
            }
            if (serversResult.status === "fulfilled") {
                setMcpServers(
                    Array.isArray(serversResult.value)
                        ? serversResult.value
                        : [],
                );
            }
        });
        return () => {
            active = false;
        };
    }, []);

    const plugins = useMemo(
        () => [
            ...skills.map((skill) => ({
                id: `skill:${skill.skillKey || skill.id}`,
                key: skill.skillKey || skill.id,
                name: skill.name || skill.skillKey || skill.id,
                description: skill.description || "",
                instructions: skill.instructions || "",
                source: skill.source || "user",
                version: skill.version || "1",
                toolNames: skill.toolNames || [],
                type: "skill",
                enabled: true,
            })),
            ...mcpServers
                .filter((server) => server.enabled)
                .map((server) => ({
                    id: `mcp:${server.id}`,
                    key: server.serverKey,
                    name: server.displayName || server.serverKey,
                    description: (server.tools || [])
                        .map((tool) => tool.name)
                        .slice(0, 4)
                        .join(", "),
                    type: "mcp",
                    enabled: true,
                })),
        ],
        [mcpServers, skills],
    );

    const handleNewConversation = useCallback(() => {
        agent.reset();
        navigate("/app", { replace: true });
    }, [agent, navigate]);

    const handleSelectConversation = useCallback(
        (sessionId) => navigate(`/app/${sessionId}`),
        [navigate],
    );

    const handleSelectView = useCallback(
        (view) => {
            setSearchParams((current) => {
                const next = new URLSearchParams(current);
                next.delete("planId");
                next.delete("id");
                if (view === "chat") next.delete("view");
                else next.set("view", view);
                return next;
            });
        },
        [setSearchParams],
    );

    const handleTogglePin = useCallback(
        async (sessionId, pinned) => {
            try {
                await agent.setConversationPinned(sessionId, pinned);
            } catch (error) {
                toast.error(error.message || "置顶操作失败，请重试");
            }
        },
        [agent, toast],
    );

    const stageKey =
        activeView === "plans" && searchParams.get("planId")
            ? `plan-${searchParams.get("planId")}`
            : activeView || "chat";

    const contentFallbackVariant =
        activeView === "publish"
            ? "editor"
            : activeView === "plans" && searchParams.get("planId")
              ? "detail"
              : "table";

    const mainContent = ["articles", "plans", "publish"].includes(
        activeView,
    ) ? (
        <Suspense fallback={<PageSkeleton variant={contentFallbackVariant} />}>
            {activeView === "articles" ? (
                <BlogManagePage />
            ) : activeView === "publish" ? (
                <BlogPublishPage />
            ) : searchParams.get("planId") ? (
                <BlogPlanDetailPage key={searchParams.get("planId")} />
            ) : (
                <BlogPlansPage />
            )}
        </Suspense>
    ) : activeView === "images" ? (
        <Suspense fallback={<PageSkeleton variant="cards" />}>
            <AgentImagesPage />
        </Suspense>
    ) : activeView === "authenticator" ? (
        <Suspense fallback={<PageSkeleton variant="cards" />}>
            <WorkspaceAuthenticatorPage />
        </Suspense>
    ) : activeView === "plugins" ? (
        <WorkspacePluginsPage />
    ) : isChatOnlyView && (chatConfigLoading || !chatEnabled) ? (
        <PageSkeleton variant="table" />
    ) : (
        <Outlet context={{ ...agent, plugins }} />
    );

    return (
        <>
            <WorkspaceShell
                sidebar={
                    <WorkspaceSidebar
                        userInfo={userInfo}
                        sessions={agent.sessions}
                        sessionsLoading={agent.sessionsLoading}
                        sessionsHasMore={agent.sessionsHasMore}
                        sessionsLoadingMore={agent.sessionsLoadingMore}
                        sessionsLoadError={agent.sessionsLoadError}
                        sessionsLoadMoreError={agent.sessionsLoadMoreError}
                        activeConversationId={conversationId}
                        onNewConversation={handleNewConversation}
                        onSelectConversation={handleSelectConversation}
                        onTogglePin={handleTogglePin}
                        onRenameConversation={agent.renameConversation}
                        onLoadSessions={agent.loadSessions}
                        onLoadMoreSessions={agent.loadMoreSessions}
                        onOpenSettings={(tab = "account") => {
                            setSettingsTab(tab);
                            setSettingsOpen(true);
                        }}
                        activeView={
                            activeView === "publish" ? "articles" : activeView
                        }
                        onSelectView={handleSelectView}
                        chatEnabled={chatEnabled}
                    />
                }
            >
                {skipMotion ? (
                    mainContent
                ) : (
                    <motion.div
                        key={stageKey}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                            duration: 0.22,
                            ease: [0.22, 1, 0.36, 1],
                        }}
                        className="flex h-full min-h-0 flex-1 flex-col overflow-hidden"
                    >
                        {mainContent}
                    </motion.div>
                )}
            </WorkspaceShell>

            <ProfileModal
                open={settingsOpen}
                onClose={() => setSettingsOpen(false)}
                initialTab={hasMcpOAuthRequest ? "mcp" : settingsTab}
                themeMode={themeMode}
                resolvedTheme={resolvedTheme}
                onThemeModeChange={handleThemeModeChange}
                accentColor={accentColor}
                onAccentColorChange={handleAccentColorChange}
            />
        </>
    );
};

const WorkspaceLayout = () => (
    <ProtectedRoute>
        <WorkspaceLayoutInner />
    </ProtectedRoute>
);

export default WorkspaceLayout;
