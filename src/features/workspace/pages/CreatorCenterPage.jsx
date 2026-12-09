import { Suspense, useCallback, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, CalendarClock, Library, PenLine } from "lucide-react";
import { ProtectedRoute, useAuthSession } from "@features/auth";
import {
    BlogManagePage,
    BlogPlanDetailPage,
    BlogPlansPage,
    BlogPublishPage,
} from "@features/blog";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import WorkspaceAccountMenu from "../components/WorkspaceAccountMenu";
import ProfileModal from "../components/ProfileModal";

const CREATOR_TABS = [
    { id: "articles", icon: Library, labelKey: "contentLibrary.articles" },
    { id: "plans", icon: CalendarClock, labelKey: "contentLibrary.plans" },
    { id: "publish", icon: PenLine, labelKey: "workspace.agent.nav.writing" },
];

const VALID_TABS = new Set(CREATOR_TABS.map((item) => item.id));

const CreatorCenterInner = () => {
    const { t } = useTranslation();
    const { userInfo } = useAuthSession();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [settingsTab, setSettingsTab] = useState("account");

    const requestedTab = searchParams.get("tab");
    const activeTab = VALID_TABS.has(requestedTab) ? requestedTab : "articles";
    const planId = searchParams.get("planId");

    const handleSelectTab = useCallback(
        (tabId) => {
            setSearchParams((current) => {
                const next = new URLSearchParams(current);
                next.set("tab", tabId);
                if (tabId !== "plans") next.delete("planId");
                if (tabId !== "publish") next.delete("id");
                return next;
            });
        },
        [setSearchParams],
    );

    const handleOpenSettings = useCallback((tab = "account") => {
        setSettingsTab(tab);
        setSettingsOpen(true);
    }, []);

    const fallbackVariant =
        activeTab === "publish"
            ? "editor"
            : activeTab === "plans" && planId
              ? "detail"
              : "table";

    return (
        <>
            <div className="flex h-dvh min-w-0 flex-col overflow-hidden bg-canvas">
                <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border-subtle bg-canvas px-4 sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            onClick={() => navigate("/app")}
                            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 text-caption font-medium text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t("workspace.backToChat")}</span>
                        </button>
                        <div className="min-w-0">
                            <h1 className="truncate text-title font-semibold tracking-tight text-ink">
                                {t("workspace.creatorCenter")}
                            </h1>
                        </div>
                    </div>

                    <WorkspaceAccountMenu
                        userInfo={userInfo}
                        onOpenSettings={handleOpenSettings}
                        placement="bottom"
                    />
                </header>

                <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                    <aside className="shrink-0 border-b border-border-subtle bg-surface/40 px-3 py-2.5 md:w-56 md:border-b-0 md:border-r md:px-3 md:py-4">
                        <nav
                            role="tablist"
                            aria-label={t("workspace.creatorNav")}
                            className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible"
                        >
                            {CREATOR_TABS.map(({ id, icon: Icon, labelKey }) => {
                                const active = activeTab === id;
                                return (
                                    <button
                                        key={id}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => handleSelectTab(id)}
                                        className={`flex h-9 shrink-0 items-center gap-2.5 rounded-xl px-3 text-left text-caption transition-colors md:w-full ${
                                            active
                                                ? "bg-surface-muted font-semibold text-ink shadow-2xs"
                                                : "font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink"
                                        }`}
                                    >
                                        <Icon
                                            className={`h-4 w-4 shrink-0 ${
                                                active
                                                    ? "text-brand"
                                                    : "text-ink-muted"
                                            }`}
                                            aria-hidden="true"
                                        />
                                        <span className="whitespace-nowrap">
                                            {t(labelKey)}
                                        </span>
                                    </button>
                                );
                            })}
                        </nav>
                    </aside>

                    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
                        <Suspense
                            fallback={<PageSkeleton variant={fallbackVariant} />}
                        >
                            {activeTab === "articles" ? (
                                <BlogManagePage />
                            ) : activeTab === "publish" ? (
                                <BlogPublishPage />
                            ) : planId ? (
                                <BlogPlanDetailPage key={planId} />
                            ) : (
                                <BlogPlansPage />
                            )}
                        </Suspense>
                    </main>
                </div>
            </div>

            <ProfileModal
                open={settingsOpen}
                onClose={() => setSettingsOpen(false)}
                initialTab={settingsTab}
            />
        </>
    );
};

const CreatorCenterPage = () => (
    <ProtectedRoute>
        <CreatorCenterInner />
    </ProtectedRoute>
);

export default CreatorCenterPage;
