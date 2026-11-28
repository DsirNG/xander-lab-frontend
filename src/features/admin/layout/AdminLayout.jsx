import { useState, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
    Activity,
    ArrowLeft,
    CircleDollarSign,
    KeyRound,
    LayoutDashboard,
    Mail,
    Menu,
    MessagesSquare,
    PanelsTopLeft,
    Server,
    SlidersHorizontal,
    Smartphone,
    Users,
    Globe,
    Workflow,
    Image,
} from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
const groups = [
    {
        key: "operations",
        items: [
            ["overview", "admin.ops.overview", LayoutDashboard],
            ["users", "admin.users.title", Users],
            ["usage", "admin.ops.usage", Activity],
            ["orders", "admin.ops.orders", CircleDollarSign],
            ["tasks", "admin.ops.tasks", Workflow],
            ["generation-tasks", "admin.ops.generationTasks", Image],
        ],
    },
    {
        key: "services",
        items: [
            ["services", "admin.servicesHub.navTitle", Server],
            ["runtime-settings", "admin.runtime.title", SlidersHorizontal],
            ["mail", "admin.ops.mail", Mail],
            ["agent-web-search", "webResearchAdmin.title", Globe],
            ["model-providers", "admin.providers.title", Server],
            ["model-pricing", "admin.pricing.title", CircleDollarSign],
            ["feature-model-configs", "admin.configs.title", SlidersHorizontal],
            ["model-playground", "admin.playground.title", MessagesSquare],
        ],
    },
    {
        key: "integrations",
        items: [
            ["wechat-credential", "admin.wechatCredential.title", KeyRound],
            ["miniprogram-release", "admin.miniprogramRelease.title", Smartphone],
            ["mcp-servers", "admin.mcpServers.title", PanelsTopLeft],
        ],
    },
];
export default function AdminLayout() {
    const { t } = useTranslation();
    const [expanded, setExpanded] = useState(false);
    return (
        <div className="flex h-dvh min-h-0 min-w-0 flex-col overflow-hidden bg-canvas md:flex-row">
            <aside className="flex w-full shrink-0 flex-col border-b border-border bg-surface md:h-full md:w-60 md:border-b-0 md:border-r">
                <div className="flex shrink-0 items-center justify-between px-5 py-4 md:px-6 md:py-6">
                    <div>
                        <div className="text-title text-ink">
                            {t("admin.menuLabel")}
                        </div>
                        <div className="mt-1 text-micro text-ink-faint">
                            {t("admin.ops.workspace")}
                        </div>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        icon={Menu}
                        aria-label={t("admin.ops.toggleMenu")}
                        aria-expanded={expanded}
                        className="md:hidden"
                        onClick={() => setExpanded((value) => !value)}
                    />
                </div>
                <nav
                    aria-label={t("admin.menuLabel")}
                    className={`${expanded ? "flex" : "hidden"} max-h-[55dvh] min-h-0 flex-col gap-5 overflow-y-auto px-3 pb-4 md:flex md:max-h-none md:flex-1`}
                >
                    {groups.map((group) => (
                        <div key={group.key}>
                            <div className="px-3 pb-2 text-micro text-ink-faint">
                                {t(`admin.ops.group.${group.key}`)}
                            </div>
                            <div className="space-y-1">
                                {group.items.map(([to, label, Icon]) => (
                                    <NavLink
                                        key={to}
                                        to={to}
                                        onClick={() => setExpanded(false)}
                                        className={({ isActive }) =>
                                            `flex min-w-0 items-center gap-3 rounded-control px-3 py-2.5 text-body transition-colors ${isActive ? "bg-surface-muted font-semibold text-ink" : "text-ink-muted hover:bg-surface-muted hover:text-ink"}`
                                        }
                                    >
                                        <Icon
                                            className="h-4 w-4 shrink-0"
                                            aria-hidden="true"
                                        />
                                        <span className="truncate">
                                            {t(label)}
                                        </span>
                                    </NavLink>
                                ))}
                            </div>
                        </div>
                    ))}
                </nav>
                <Link
                    to="/app"
                    className="hidden shrink-0 items-center gap-2 border-t border-border px-6 py-4 text-caption text-ink-muted hover:text-ink md:flex"
                >
                    <ArrowLeft className="h-4 w-4" />
                    {t("admin.ops.backWorkspace")}
                </Link>
            </aside>
            <main className="min-h-0 min-w-0 flex-1 overflow-hidden">
                <Suspense fallback={<LoadingSpinner fullScreen />}>
                    <Outlet />
                </Suspense>
            </main>
        </div>
    );
}
