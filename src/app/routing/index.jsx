/**
 * Application routes
 */

import React from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";

import RouteSEOLayout from "@app/seo/RouteSEOLayout";
import { RouteErrorPage } from "@app/update";
import LegacyContentRedirect from "./LegacyContentRedirect";
import { LazyPage } from "./RouteElements";

const LoginPage = React.lazy(() => import("@features/auth/pages/LoginPage"));
const NotFoundPage = React.lazy(() => import("@app/errors/NotFoundPage"));
const AlipayReturnPage = React.lazy(
    () => import("@features/account/pages/AlipayReturnPage"),
);
const WorkspaceLayout = React.lazy(
    () => import("@features/workspace/WorkspaceLayout"),
);
const WorkspaceAgentChat = React.lazy(
    () => import("@features/agent/pages/WorkspaceAgentChat"),
);
const AdminLayout = React.lazy(
    () => import("@features/admin/layout/AdminLayout"),
);
const RequireAdmin = React.lazy(
    () => import("@features/admin/components/RequireAdmin"),
);

const AdminOverviewPage = React.lazy(
    () => import("@features/admin/pages/AdminOverviewPage"),
);
const AdminOperationsPage = React.lazy(
    () => import("@features/admin/pages/AdminOperationsPage"),
);
const AdminGenerationTasksPage = React.lazy(
    () => import("@features/admin/pages/AdminGenerationTasksPage"),
);
const AdminConversationDiagnosticsPage = React.lazy(
    () => import("@features/admin/pages/AdminConversationDiagnosticsPage"),
);
const AdminUserDetailPage = React.lazy(
    () => import("@features/admin/pages/AdminUserDetailPage"),
);
const AdminStoragePage = React.lazy(() => import("@features/admin/pages/AdminStoragePage"));
const AdminDomainsPage = React.lazy(() => import("@features/admin/pages/AdminDomainsPage"));
const AdminServicesPage = React.lazy(
    () => import("@features/admin/pages/AdminServicesPage"),
);
const AdminRuntimeSettingsPage = React.lazy(
    () => import("@features/admin/pages/AdminRuntimeSettingsPage"),
);
const AdminMailPage = React.lazy(
    () => import("@features/admin/pages/AdminMailPage"),
);
const AdminUsersPage = React.lazy(
    () => import("@features/admin/pages/AdminUsersPage"),
);
const AdminModelProvidersPage = React.lazy(
    () => import("@features/admin/pages/AdminModelProvidersPage"),
);
const AdminModelPlaygroundPage = React.lazy(
    () => import("@features/admin/pages/AdminModelPlaygroundPage"),
);
const AdminModelPricingPage = React.lazy(
    () => import("@features/admin/pages/AdminModelPricingPage"),
);
const AdminFeatureModelConfigsPage = React.lazy(
    () => import("@features/admin/pages/AdminFeatureModelConfigsPage"),
);
const AdminWechatCredentialPage = React.lazy(
    () => import("@features/admin/pages/AdminWechatCredentialPage"),
);
const AdminMiniprogramReleasePage = React.lazy(
    () => import("@features/admin/pages/AdminMiniprogramReleasePage"),
);
const AdminMcpServersPage = React.lazy(
    () => import("@features/admin/pages/AdminMcpServersPage"),
);
const AdminAgentWebSearchPage = React.lazy(
    () => import("@features/admin/pages/AdminAgentWebSearchPage"),
);

export const appRoutes = [
    {
        element: <RouteSEOLayout />,
        errorElement: <RouteErrorPage />,
        children: [
                {
                    path: "/payment/alipay/return",
                    element: (
                        <LazyPage variant="auth">
                            <AlipayReturnPage />
                        </LazyPage>
                    ),
                },
                { path: "/", element: <Navigate to="/app" replace /> },
                {
                    path: "/login",
                    element: (
                        <LazyPage variant="auth">
                            <LoginPage />
                        </LazyPage>
                    ),
                },
                {
                    path: "/app/:conversationId?",
                    element: (
                        <LazyPage variant="workspace">
                            <WorkspaceLayout />
                        </LazyPage>
                    ),
                    children: [
                        {
                            index: true,
                            element: <WorkspaceAgentChat />,
                        },
                    ],
                },
                {
                    path: "/admin",
                    element: (
                        <LazyPage variant="dashboard">
                            <RequireAdmin>
                                <AdminLayout />
                            </RequireAdmin>
                        </LazyPage>
                    ),
                    children: [
                        {
                            index: true,
                            element: <Navigate to="overview" replace />,
                        },
                        {
                            path: "overview",
                            element: (
                                <LazyPage variant="dashboard">
                                    <AdminOverviewPage />
                                </LazyPage>
                            ),
                        },
                        {
                            path: "usage",
                            element: (
                                <LazyPage variant="table">
                                    <AdminOperationsPage
                                        key="usage"
                                        kind="usage"
                                    />
                                </LazyPage>
                            ),
                        },
                        {
                            path: "orders",
                            element: (
                                <LazyPage variant="table">
                                    <AdminOperationsPage
                                        key="orders"
                                        kind="orders"
                                    />
                                </LazyPage>
                            ),
                        },
                        {
                            path: "tasks",
                            element: (
                                <LazyPage variant="table">
                                    <AdminOperationsPage
                                        key="tasks"
                                        kind="tasks"
                                    />
                                </LazyPage>
                            ),
                        },
                        {
                            path: "generation-tasks",
                            element: (
                                <LazyPage variant="table">
                                    <AdminGenerationTasksPage />
                                </LazyPage>
                            ),
                        },
                        {
                            path: "agent-conversations",
                            element: <LazyPage variant="detail"><AdminConversationDiagnosticsPage /></LazyPage>,
                        },
                        {
                            path: "users/:id",
                            element: (
                                <LazyPage variant="detail">
                                    <AdminUserDetailPage />
                                </LazyPage>
                            ),
                        },
                        {
                            path: "services",
                            element: (
                                <LazyPage variant="dashboard">
                                    <AdminServicesPage />
                                </LazyPage>
                            ),
                        },
                        {
                            path: "storage",
                            element: <LazyPage variant="dashboard"><AdminStoragePage /></LazyPage>,
                        },
                        {
                            path: "domains",
                            element: <LazyPage variant="table"><AdminDomainsPage /></LazyPage>,
                        },
                        {
                            path: "runtime-settings",
                            element: (
                                <LazyPage variant="form">
                                    <AdminRuntimeSettingsPage />
                                </LazyPage>
                            ),
                        },
                        {
                            path: "mail",
                            element: (
                                <LazyPage variant="form">
                                    <AdminMailPage />
                                </LazyPage>
                            ),
                        },
                        {
                            path: "agent-web-search",
                            element: (
                                <LazyPage variant="form">
                                    <AdminAgentWebSearchPage />
                                </LazyPage>
                            ),
                        },
                        {
                            path: "users",
                            element: <AdminUsersPage />,
                        },
                        {
                            path: "model-providers",
                            element: <AdminModelProvidersPage />,
                        },
                        {
                            path: "model-playground",
                            element: (
                                <LazyPage variant="split">
                                    <AdminModelPlaygroundPage />
                                </LazyPage>
                            ),
                        },
                        {
                            path: "model-pricing",
                            element: <AdminModelPricingPage />,
                        },
                        {
                            path: "feature-model-configs",
                            element: <AdminFeatureModelConfigsPage />,
                        },
                        {
                            path: "wechat-credential",
                            element: <AdminWechatCredentialPage />,
                        },
                        {
                            path: "miniprogram-release",
                            element: (
                                <LazyPage variant="form">
                                    <AdminMiniprogramReleasePage />
                                </LazyPage>
                            ),
                        },
                        {
                            path: "mcp-servers",
                            element: <AdminMcpServersPage />,
                        },
                        {
                            path: "*",
                            element: (
                                <LazyPage>
                                    <NotFoundPage />
                                </LazyPage>
                            ),
                        },
                    ],
                },
                {
                    path: "/workspace/blog-manage",
                    element: <LegacyContentRedirect view="articles" />,
                },
                {
                    path: "/workspace/plans",
                    element: <LegacyContentRedirect view="plans" />,
                },
                {
                    path: "/workspace/plans/:id",
                    element: <LegacyContentRedirect view="plans" />,
                },
                {
                    path: "/workspace/publish",
                    element: <LegacyContentRedirect view="publish" />,
                },
                {
                    path: "/404",
                    element: (
                        <LazyPage>
                            <NotFoundPage />
                        </LazyPage>
                    ),
                },
                {
                    path: "*",
                    element: (
                        <LazyPage>
                            <NotFoundPage />
                        </LazyPage>
                    ),
                },
            ],
        },
    ];

export const createRouter = () => createBrowserRouter(appRoutes);

export default createRouter;
