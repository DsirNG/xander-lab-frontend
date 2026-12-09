import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import en from "@/locales/en";
import zh from "@/locales/zh";
import { adminService } from "../services/adminService";
import AdminServicesPage from "./AdminServicesPage";

const mockTopology = {
    generatedAt: "2026-11-28T04:00:00.000Z",
    summary: {
        totalServices: 8,
        workerServices: 7,
        readyServices: 8,
        maintenanceServices: 0,
        publicRouteCount: 260,
        sharedRevision: 2,
        gatewayRevision: 1,
    },
    services: [
        {
            name: "gateway",
            workerName: "dinqor-gateway",
            kind: "gateway",
            hasDatabase: false,
            crons: [],
            serviceBindings: ["core", "agent"],
            supportsRuntimeSettings: true,
            inheritsSharedSettings: false,
            publicRouteCount: 260,
            health: {
                status: "ready",
                latencyMs: 0,
                database: "none",
                runtimeSettings: { revision: 1, sharedRevision: 2 },
            },
            governance: { maintenance: false },
            traffic24h: { totalRequests: 120, status5xx: 1 },
        },
        {
            name: "agent",
            workerName: "dinqor-agent",
            kind: "worker",
            hasDatabase: true,
            crons: [],
            durableObjects: ["IMAGE_TASKS", "PRESENTATION_TASKS"],
            serviceBindings: ["core", "content-automation"],
            supportsRuntimeSettings: true,
            inheritsSharedSettings: true,
            publicRouteCount: 42,
            sampleRoutes: [
                { method: "POST", path: "/api/agent/conversations" },
            ],
            health: {
                status: "ready",
                latencyMs: 12.4,
                database: "ok",
                appliedMigrations: 15,
                runtimeSettings: { revision: 3, sharedRevision: 2 },
            },
            governance: {
                maintenance: false,
                maintenanceMessage: null,
                upstreamUrlOverride: null,
            },
            traffic24h: { requests: 85, status5xx: 0 },
        },
        {
            name: "document-converter",
            workerName: "dinqor-document-converter",
            kind: "external",
            hasDatabase: false,
            crons: [],
            durableObjects: [],
            serviceBindings: [],
            supportsRuntimeSettings: false,
            inheritsSharedSettings: false,
            publicRouteCount: 0,
            sampleRoutes: [
                { method: "GET", path: "/v1/info" },
                { method: "POST", path: "/v1/convert" },
                { method: "POST", path: "/v1/generate" },
            ],
            health: {
                status: "external_managed",
                latencyMs: null,
                database: "none",
                runtimeSettings: null,
            },
            governance: {
                maintenance: false,
                maintenanceMessage: null,
                upstreamUrlOverride: null,
            },
            traffic24h: null,
        },
    ],
};

const mockTraffic = {
    hours: 24,
    summary: {
        totalRequests: 120,
        status2xx: 115,
        status4xx: 4,
        status5xx: 1,
        errorRatePercent: 0.83,
        avgLatencyMs: 24.5,
        maxLatencyMs: 180,
    },
    byService: [],
    timeline: [],
    recentErrors: [
        {
            id: 1,
            occurredAt: "2026-11-28T03:50:00.000Z",
            traceId: "trace-503-demo",
            service: "agent",
            method: "POST",
            routePattern: "/api/agent/conversations",
            status: 503,
            latencyMs: 180,
            reason: "upstream_503",
        },
    ],
    routesByService: {
        agent: [
            { method: "POST", path: "/api/agent/conversations" },
            { method: "GET", path: "/api/agent/skills" },
        ],
    },
};

async function mount(lng = "zh", path = "/admin/services") {
    const i18n = createInstance();
    await i18n.use(initReactI18next).init({
        lng,
        resources: { en: { translation: en }, zh: { translation: zh } },
        interpolation: { escapeValue: false },
    });
    render(
        <MemoryRouter initialEntries={[path]}>
            <I18nextProvider i18n={i18n}>
                <AdminServicesPage />
            </I18nextProvider>
        </MemoryRouter>,
    );
    await screen.findByText(
        lng === "zh"
            ? zh.admin.servicesHub.title
            : en.admin.servicesHub.title,
    );
    return i18n;
}

beforeEach(() =>
    vi
        .spyOn(adminService, "getServiceRegistry")
        .mockResolvedValue({ services: [], allowedHosts: [] }),
);
beforeEach(() => vi.spyOn(adminService, "getServiceSettings").mockResolvedValue({ enabled: true, encryptionReady: true, revision: 0, fields: [] }));
afterEach(() => vi.restoreAllMocks());

it("renders service topology health, error samples, route explorer, and updates governance", async () => {
    const getTopology = vi
        .spyOn(adminService, "getServiceTopology")
        .mockResolvedValue(mockTopology);
    vi.spyOn(adminService, "getServiceTraffic").mockResolvedValue(mockTraffic);
    const updateGov = vi
        .spyOn(adminService, "updateServiceGovernance")
        .mockResolvedValue({ revision: 2 });

    await mount("zh");
    expect(getTopology).toHaveBeenCalledTimes(1);
    expect(screen.getByText("dinqor-agent · 12.4 ms")).toBeInTheDocument();
    expect(
        screen.getByText("DO：IMAGE_TASKS, PRESENTATION_TASKS"),
    ).toBeInTheDocument();
    expect(
        screen.getByText(
            zh.admin.servicesHub.serviceNames["document-converter"],
        ),
    ).toBeInTheDocument();
    expect(screen.getByText("dinqor-document-converter")).toBeInTheDocument();
    fireEvent.click(
        screen.getByRole("tab", {
            name: zh.admin.servicesHub.console.tabs.traffic,
        }),
    );
    expect(screen.getByText("trace-503-demo")).toBeInTheDocument();
    fireEvent.click(
        screen.getByRole("tab", {
            name: zh.admin.servicesHub.console.tabs.services,
        }),
    );

    fireEvent.click(
        screen.getByRole("button", {
            name: zh.admin.servicesHub.actions.viewRoutes,
        }),
    );
    expect(await screen.findByText("/api/agent/skills")).toBeInTheDocument();
    fireEvent.click(
        screen.getAllByRole("button", { name: zh.admin.servicesHub.close })[0],
    );

    fireEvent.click(
        screen.getByRole("button", {
            name: zh.admin.servicesHub.actions.governance,
        }),
    );
    const msgInput = await screen.findByLabelText(
        zh.admin.servicesHub.maintenanceMessageLabel,
    );
    fireEvent.change(msgInput, { target: { value: "升级维护中" } });
    fireEvent.click(
        screen.getByRole("button", {
            name: zh.admin.servicesHub.saveGovernance,
        }),
    );

    await waitFor(() => expect(updateGov).toHaveBeenCalledTimes(1));
    expect(updateGov.mock.calls[0][0]).toBe("agent");
    expect(updateGov.mock.calls[0][1]).toEqual({
        maintenance: false,
        maintenanceMessage: "升级维护中",
        upstreamUrlOverride: "",
    });
});

it("filters services, shows declared bindings and configuration revisions in both languages", async () => {
    vi.spyOn(adminService, "getServiceTopology").mockResolvedValue(
        mockTopology,
    );
    vi.spyOn(adminService, "getServiceTraffic").mockResolvedValue(mockTraffic);
    const i18n = await mount("en");
    const search = screen.getByRole("textbox", {
        name: en.admin.servicesHub.console.search,
    });
    fireEvent.change(search, { target: { value: "missing-service" } });
    expect(
        screen.getByText(en.admin.servicesHub.console.empty),
    ).toBeInTheDocument();
    fireEvent.change(search, { target: { value: "dinqor-agent" } });
    expect(screen.queryByText("dinqor-gateway · 0 ms")).not.toBeInTheDocument();
    fireEvent.click(
        screen.getByRole("tab", {
            name: en.admin.servicesHub.console.tabs.bindings,
        }),
    );
    expect(
        screen.getByText(en.admin.servicesHub.console.bindingHint),
    ).toBeInTheDocument();
    expect(
        screen.getAllByText(en.admin.servicesHub.console.declared),
    ).toHaveLength(2);
    fireEvent.click(
        screen.getByRole("tab", {
            name: en.admin.servicesHub.console.tabs.config,
        }),
    );
    expect(screen.getByText(/Local revision 3/)).toBeInTheDocument();
    expect(
        screen.getByRole("link", {
            name: en.admin.servicesHub.actions.configure,
        }),
    ).toHaveAttribute("href", "/admin/services?view=config&owner=agent");
    fireEvent.click(
        screen.getByRole("tab", {
            name: en.admin.servicesHub.console.tabs.services,
        }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: en.admin.servicesHub.console.search }), { target: { value: "document-converter" } });
    fireEvent.click(
        screen.getByRole("button", {
            name: en.admin.servicesHub.serviceNames["document-converter"],
        }),
    );
    expect(
        await screen.findByText(en.admin.servicesHub.console.externalHint),
    ).toBeInTheDocument();
    await i18n.changeLanguage("zh");
    expect(
        await screen.findByText(zh.admin.servicesHub.console.externalHint),
    ).toBeInTheDocument();
});

it("reports unavailable traffic without blocking service management", async () => {
    vi.spyOn(adminService, "getServiceTopology").mockResolvedValue(
        mockTopology,
    );
    vi.spyOn(adminService, "getServiceTraffic").mockRejectedValue(
        new Error("offline"),
    );
    await mount("zh");
    expect(
        screen.getByText(zh.admin.servicesHub.console.trafficUnavailable),
    ).toBeInTheDocument();
    expect(screen.getByText("dinqor-agent · 12.4 ms")).toBeInTheDocument();
});

it("filters by health status", async () => {
    vi.spyOn(adminService, "getServiceTopology").mockResolvedValue(
        mockTopology,
    );
    vi.spyOn(adminService, "getServiceTraffic").mockResolvedValue(mockTraffic);
    await mount("en");
    fireEvent.click(
        screen.getByRole("combobox", {
            name: en.admin.servicesHub.console.filterStatus,
        }),
    );
    fireEvent.click(
        screen.getByRole("option", {
            name: en.admin.servicesHub.status.external_managed,
        }),
    );
    expect(screen.getByText("dinqor-document-converter")).toBeInTheDocument();
    expect(
        screen.queryByText("dinqor-agent · 12.4 ms"),
    ).not.toBeInTheDocument();
});

it("includes registered HTTP services in the unified overview and opens registration management", async () => {
    vi.spyOn(adminService, "getServiceTopology").mockResolvedValue(
        mockTopology,
    );
    vi.spyOn(adminService, "getServiceTraffic").mockResolvedValue(mockTraffic);
    adminService.getServiceRegistry.mockResolvedValue({
        services: [
            {
                id: "dynamic-1",
                name: "My external converter",
                environment: "production",
                owner: "Ops",
                status: "offline",
                lifecycle: "active",
                healthUrl: "https://health.example.com/healthz",
                lastCheckedAt: null,
                lastSuccessAt: null,
            },
        ],
        allowedHosts: ["health.example.com"],
    });
    await mount("en");
    expect(
        screen.getByRole("button", { name: "My external converter" }),
    ).toBeInTheDocument();
    expect(
        screen.getByText(en.admin.serviceRegistry.statuses.offline),
    ).toBeInTheDocument();
    fireEvent.click(
        screen.getByRole("button", { name: "My external converter" }),
    );
    expect(
        await screen.findByText(en.admin.servicesHub.console.registeredHint),
    ).toBeInTheDocument();
    expect(
        screen.getByText("https://health.example.com/healthz"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: en.common.close }));
    fireEvent.click(
        screen.getByRole("button", { name: en.admin.serviceRegistry.edit }),
    );
    expect(
        await screen.findByText(en.admin.serviceRegistry.title),
    ).toBeInTheDocument();
    expect(
        screen.getByRole("textbox", { name: en.admin.serviceRegistry.search }),
    ).toHaveValue("My external converter");
});


it("restores a service runtime editor from its URL without leaving the service console", async () => {
    vi.spyOn(adminService, "getServiceTopology").mockResolvedValue(mockTopology);
    vi.spyOn(adminService, "getServiceTraffic").mockResolvedValue(mockTraffic);
    await mount("en", "/admin/services?view=config&owner=agent");
    await screen.findByText(en.admin.settings.empty);
    expect(adminService.getServiceSettings.mock.calls[0][0]).toEqual({ owner: "agent", section: "runtime" });
    expect(screen.getByRole("tab", { name: en.admin.servicesHub.console.tabs.config })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByLabelText(en.admin.runtimeFields.BILLING_GRANT_REGISTER)).not.toBeInTheDocument();
});

it("switches config groups to all managed settings and triggers cluster config bootstrap", async () => {
    vi.spyOn(adminService, "getServiceTopology").mockResolvedValue(mockTopology);
    vi.spyOn(adminService, "getServiceTraffic").mockResolvedValue(mockTraffic);
    const bootstrapSpy = vi.spyOn(adminService, "bootstrapClusterConfig").mockResolvedValue({
        gateway: { revision: 2 },
        shared: { revision: 3 },
    });
    await mount("en", "/admin/services?view=config&owner=agent");
    await screen.findByText(en.admin.settings.empty);

    fireEvent.click(screen.getByRole("button", { name: en.admin.settings.titles.all }));
    await waitFor(() =>
        expect(adminService.getServiceSettings).toHaveBeenLastCalledWith(
            { owner: "agent", section: "all" },
            expect.any(Object),
        ),
    );

    fireEvent.click(screen.getByRole("button", { name: en.admin.servicesHub.actions.bootstrapConfig }));
    await waitFor(() => expect(bootstrapSpy).toHaveBeenCalledTimes(1));
    expect(
        await screen.findByText("Cluster managed configuration initialized and synced (gateway v2, shared v3)"),
    ).toBeInTheDocument();
});

it("renders categorized infrastructure status for servers, databases, redis, and services", async () => {
    vi.spyOn(adminService, "getServiceTopology").mockResolvedValue({
        ...mockTopology,
        infrastructure: {
            servers: [
                {
                    id: "cloudflare:primary",
                    kind: "cloudflare_primary",
                    provider: "cloudflare",
                    host: null,
                    transport: "service_binding",
                    regions: ["aws:ap-southeast-1"],
                    status: "ready",
                    serviceCount: 2,
                    readyServiceCount: 2,
                    avgLatencyMs: 6.2,
                    services: [
                        { name: "gateway", workerName: "dinqor-gateway", kind: "gateway", status: "ready", latencyMs: 0 },
                        { name: "core", workerName: "dinqor-core", kind: "worker", status: "ready", latencyMs: 12.4 },
                    ],
                    databases: [
                        { id: "db:core", name: "dinqor-core", engine: "Cloudflare D1", ownerService: "core", status: "ok", appliedMigrations: 12 },
                    ],
                    hostMetrics: null,
                },
                {
                    id: "server:storage.example.com",
                    kind: "external_server",
                    provider: "external_server",
                    host: "storage.example.com",
                    transport: "https",
                    regions: [],
                    status: "ready",
                    serviceCount: 1,
                    readyServiceCount: 1,
                    avgLatencyMs: 25.0,
                    services: [
                        { name: "storage", workerName: "dinqor-storage", kind: "external", status: "ready", latencyMs: 25.0 },
                    ],
                    databases: [
                        { id: "db:storage", name: "SQLite", engine: "SQLite", ownerService: "storage", status: "ok", appliedMigrations: null },
                    ],
                    hostMetrics: {
                        cpuPercent: 18.5,
                        cpuCores: 4,
                        load1m: 0.45,
                        memoryUsedMb: 2048,
                        memoryTotalMb: 8192,
                        memoryPercent: 25.0,
                        diskUsedGb: 20.5,
                        diskTotalGb: 50.0,
                        diskPercent: 41.0,
                    },
                },
                {
                    id: "cloudflare:cf2.workers.dev",
                    kind: "cloudflare_account",
                    provider: "cloudflare",
                    host: "cf2.workers.dev",
                    transport: "https",
                    regions: ["aws:ap-east-1"],
                    status: "ready",
                    serviceCount: 1,
                    readyServiceCount: 1,
                    avgLatencyMs: 18.5,
                    services: [
                        { name: "agent", workerName: "dinqor-agent", kind: "worker", status: "ready", latencyMs: 18.5 },
                    ],
                    databases: [
                        { id: "db:agent", name: "dinqor-agent", engine: "Cloudflare D1", ownerService: "agent", status: "ok", appliedMigrations: 15 },
                    ],
                    hostMetrics: null,
                },
            ],
            databases: [
                {
                    id: "db:agent",
                    name: "dinqor-agent",
                    engine: "Cloudflare D1",
                    ownerService: "agent",
                    status: "ok",
                    appliedMigrations: 15,
                    latencyMs: 12.4,
                },
            ],
            redis: [
                {
                    id: "redis:core",
                    ownerService: "core",
                    provider: "upstash",
                    endpointHost: "possible-firefly-217229.upstash.io",
                    status: "ready",
                    latencyMs: 14.2,
                    checkedAt: "2026-12-08T07:00:00.000Z",
                    usage: ["rate_limit", "qr_login"],
                },
            ],
        },
    });
    vi.spyOn(adminService, "getServiceTraffic").mockResolvedValue(mockTraffic);
    vi.spyOn(adminService, "getCloudflareAccounts").mockResolvedValue({
        accounts: [
            {
                id: "cf-acct-1",
                label: "主后端账号",
                accountId: "3086807b8bb5fdee012fac510cee9302",
                accountName: "dinqor",
                accountEmail: "dsirng101@gmail.com",
                planTier: "free",
                status: "ready",
                hasToken: true,
                lastSyncedAt: "2026-12-08T08:00:00.000Z",
                lastError: null,
                snapshot: {
                    syncedAt: "2026-12-08T08:00:00.000Z",
                    accountId: "3086807b8bb5fdee012fac510cee9302",
                    accountName: "dinqor",
                    workers: [{ name: "dinqor-gateway", modifiedOn: null }],
                    pages: [],
                    d1Databases: [
                        {
                            id: "db-1",
                            name: "dinqor-core",
                            fileSizeBytes: 2432696,
                            numTables: 20,
                            readQueriesToday: 25660,
                            writeQueriesToday: 1200,
                            rowsReadToday: 964000,
                            rowsWrittenToday: 23010,
                        },
                    ],
                    quota: {
                        dateUtc: "2026-12-08",
                        workersRequestsToday: 18500,
                        workersRequestsLimit: 100000,
                        workersErrorsToday: 2,
                        d1RowsReadToday: 964000,
                        d1RowsReadLimit: 5000000,
                        d1RowsWrittenToday: 23010,
                        d1RowsWrittenLimit: 100000,
                        d1StorageBytes: 2432696,
                        d1StorageLimitBytes: 524288000,
                    },
                    warnings: [],
                },
            },
        ],
    });

    await mount("zh", "/admin/services?view=infrastructure");

    expect(
        await screen.findByText("Cloudflare 主账号集群"),
    ).toBeInTheDocument();
    expect(await screen.findByText("主后端账号")).toBeInTheDocument();
    expect(screen.getByText("Workers 今日请求")).toBeInTheDocument();
    expect(screen.getByText("D1 今日读行数")).toBeInTheDocument();
    expect(
        screen.getByText("Cloudflare 账号（cf2.workers.dev）"),
    ).toBeInTheDocument();
    expect(
        screen.getByText("possible-firefly-217229.upstash.io"),
    ).toBeInTheDocument();
    expect(screen.getByText("Upstash Redis")).toBeInTheDocument();
    expect(screen.getByText("Cloudflare D1")).toBeInTheDocument();
    expect(screen.getAllByText("dinqor-core").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("宿主机资源")).toBeInTheDocument();
    expect(screen.getByText("18.5%")).toBeInTheDocument();
    expect(screen.getByText("4 核 · 负载 0.45")).toBeInTheDocument();

    fireEvent.click(
        screen.getByRole("button", { name: "接入 Cloudflare 账号" }),
    );
    expect(
        await screen.findByText("接入 Cloudflare 账号（只读）"),
    ).toBeInTheDocument();
});
