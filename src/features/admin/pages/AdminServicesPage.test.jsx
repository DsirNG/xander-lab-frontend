import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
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
            serviceBindings: ["core", "content-automation"],
            supportsRuntimeSettings: true,
            inheritsSharedSettings: true,
            publicRouteCount: 42,
            sampleRoutes: [{ method: "POST", path: "/api/agent/conversations" }],
            health: {
                status: "ready",
                latencyMs: 12.4,
                database: "ok",
                appliedMigrations: 15,
                runtimeSettings: { revision: 3, sharedRevision: 2 },
            },
            governance: { maintenance: false, maintenanceMessage: null, upstreamUrlOverride: null },
            traffic24h: { requests: 85, status5xx: 0 },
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

async function mount(lng = "zh") {
    const i18n = createInstance();
    await i18n.use(initReactI18next).init({
        lng,
        resources: { en: { translation: en }, zh: { translation: zh } },
        interpolation: { escapeValue: false },
    });
    render(
        <MemoryRouter>
            <I18nextProvider i18n={i18n}>
                <AdminServicesPage />
            </I18nextProvider>
        </MemoryRouter>,
    );
    await screen.findByText(
        lng === "zh" ? zh.admin.servicesHub.topologyTitle : en.admin.servicesHub.topologyTitle,
    );
    return i18n;
}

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
    expect(screen.getByText("trace-503-demo")).toBeInTheDocument();

    fireEvent.click(
        screen.getByRole("button", { name: zh.admin.servicesHub.actions.viewRoutes }),
    );
    expect(await screen.findByText("/api/agent/skills")).toBeInTheDocument();
    fireEvent.click(
        screen.getAllByRole("button", { name: zh.admin.servicesHub.close })[0],
    );

    fireEvent.click(
        screen.getByRole("button", { name: zh.admin.servicesHub.actions.governance }),
    );
    const msgInput = await screen.findByLabelText(
        zh.admin.servicesHub.maintenanceMessageLabel,
    );
    fireEvent.change(msgInput, { target: { value: "升级维护中" } });
    fireEvent.click(
        screen.getByRole("button", { name: zh.admin.servicesHub.saveGovernance }),
    );

    await waitFor(() => expect(updateGov).toHaveBeenCalledTimes(1));
    expect(updateGov.mock.calls[0][0]).toBe("agent");
    expect(updateGov.mock.calls[0][1]).toEqual({
        maintenance: false,
        maintenanceMessage: "升级维护中",
        upstreamUrlOverride: "",
    });
});
