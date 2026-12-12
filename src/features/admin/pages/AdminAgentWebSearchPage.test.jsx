import { MemoryRouter } from "react-router-dom";
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/locales/en";
import zh from "@/locales/zh";
import { ToastProvider } from "@app/providers/ToastProvider";
import { ToastContainer } from "@shared/ui/feedback/Toast";
import * as platformIntegrations from "@features/platformIntegrations";
import { adminService } from "../services/adminService";
import AdminAgentWebSearchPage from "./AdminAgentWebSearchPage";

const poolResponse = {
    provider: "tavily",
    consoleUrl: "https://app.tavily.com/home",
    enabled: true,
    switchThresholdPercent: 90,
    apiKeyConfigured: true,
    encryptionReady: true,
    activeKeyId: "k-2",
    poolSummary: {
        totalKeys: 2,
        enabledKeys: 2,
        used: 935,
        remaining: 1065,
        limit: 2000,
    },
    keys: [
        {
            id: "k-1",
            name: "Primary-Account",
            enabled: true,
            sortOrder: 0,
            apiKeyHint: "tvly••••1111",
            routeStatus: "threshold_reached",
            lastUsedAt: null,
            lastError: null,
            quota: {
                currentPlan: "Researcher",
                used: 920,
                remaining: 80,
                limit: 1000,
                percentUsed: 92,
                limitScope: "account",
                keyUsage: 920,
                thresholdReached: true,
                exhausted: false,
            },
        },
        {
            id: "k-2",
            name: "Backup-Account",
            enabled: true,
            sortOrder: 1,
            apiKeyHint: "tvly••••2222",
            routeStatus: "active",
            lastUsedAt: null,
            lastError: null,
            quota: {
                currentPlan: "Researcher",
                used: 15,
                remaining: 985,
                limit: 1000,
                percentUsed: 1.5,
                limitScope: "account",
                keyUsage: 15,
                thresholdReached: false,
                exhausted: false,
            },
        },
    ],
};

async function mount(breakdown = []) {
    vi.spyOn(adminService, "operations").mockResolvedValue({ breakdown });
    const i18n = createInstance();
    await i18n
        .use(initReactI18next)
        .init({
            lng: "en",
            resources: { en: { translation: en }, zh: { translation: zh } },
            interpolation: { escapeValue: false },
        });
    return {
        ...render(
            <I18nextProvider i18n={i18n}>
                <ToastProvider>
                    <ToastContainer />
                    <MemoryRouter>
                        <AdminAgentWebSearchPage />
                    </MemoryRouter>
                </ToastProvider>
            </I18nextProvider>,
        ),
        i18n,
    };
}

afterEach(() => vi.restoreAllMocks());

describe("admin multi-key web research configuration", () => {
    it("renders pool used/remaining credits, per-key quota breakdown, active failover key, and 30-day call metrics", async () => {
        vi.spyOn(adminService, "getAgentWebSearch").mockResolvedValue(
            poolResponse,
        );
        await mount([
            { feature: "search_web", calls: 12 },
            { feature: "read_webpage", calls: 5 },
            { feature: "search_images", calls: 3 },
        ]);

        expect(await screen.findByText("Used Credits")).toBeInTheDocument();
        expect(screen.getByText("935")).toBeInTheDocument();
        expect(screen.getByText("Remaining Credits")).toBeInTheDocument();
        expect(screen.getByText("1,065")).toBeInTheDocument();
        expect(
            screen.getByText("Search 12 · Read 5 · Images 3"),
        ).toBeInTheDocument();

        const consoleLink = screen.getByRole("link", {
            name: /Open Tavily Console/i,
        });
        expect(consoleLink).toHaveAttribute(
            "href",
            "https://app.tavily.com/home",
        );

        expect(screen.getByText("Used 920")).toBeInTheDocument();
        expect(screen.getByText("Left 80")).toBeInTheDocument();
        expect(screen.getByText("Threshold Reached")).toBeInTheDocument();
        expect(screen.getByText("Used 15")).toBeInTheDocument();
        expect(screen.getByText("Left 985")).toBeInTheDocument();
    });

    it("keeps saved keys write-only in modals, blocks duplicate creates, and clears typed secrets after success", async () => {
        vi.spyOn(adminService, "getAgentWebSearch").mockResolvedValue(
            poolResponse,
        );
        let resolveCreate;
        const createKey = vi
            .spyOn(adminService, "createAgentWebSearchKey")
            .mockImplementation(
                () =>
                    new Promise((resolve) => {
                        resolveCreate = resolve;
                    }),
            );

        await mount();
        await screen.findByText("Primary-Account");

        // Edit modal keeps existing secret write-only (blank input, masked hint only)
        const editButtons = screen.getAllByRole("button", { name: "Edit" });
        fireEvent.click(editButtons[0]);
        const editSecretInput = await screen.findByLabelText("Tavily API Key");
        expect(editSecretInput).toHaveValue("");
        expect(screen.getAllByText("tvly••••1111").length).toBeGreaterThan(0);
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

        // Add modal submits once and closes cleanly
        fireEvent.click(
            screen.getAllByRole("button", { name: "Add API Key" })[0],
        );
        const nameInput = await screen.findByLabelText("Key Name / Note");
        const secretInput = screen.getByLabelText("Tavily API Key");
        fireEvent.change(nameInput, { target: { value: "Third-Account" } });
        fireEvent.change(secretInput, { target: { value: "tvly-new-secret" } });

        const saveButton = screen.getByRole("button", {
            name: "Save settings",
        });
        fireEvent.click(saveButton);
        fireEvent.submit(document.getElementById("tavily-key-modal-form"));

        expect(createKey).toHaveBeenCalledTimes(1);
        expect(createKey.mock.calls[0][0]).toEqual({
            name: "Third-Account",
            apiKey: "tvly-new-secret",
            sortOrder: 2,
            enabled: true,
        });

        await act(async () => resolveCreate(poolResponse));
        await waitFor(() =>
            expect(
                screen.queryByLabelText("Key Name / Note"),
            ).not.toBeInTheDocument(),
        );
    });

    it("tests per-key connection using server-stored secret without sending apiKey and recovers from failure", async () => {
        vi.spyOn(adminService, "getAgentWebSearch").mockResolvedValue(
            poolResponse,
        );
        const probeKey = vi
            .spyOn(adminService, "testAgentWebSearchKey")
            .mockRejectedValueOnce(new Error("private provider error"))
            .mockResolvedValueOnce({
                ok: true,
                latencyMs: 20,
                resultCount: 1,
                quota: poolResponse.keys[0].quota,
            });

        await mount();
        const rows = await screen.findAllByRole("row");
        const firstDataRow = rows[1];
        const testBtn = within(firstDataRow).getByRole("button", {
            name: "Test connection",
        });

        fireEvent.click(testBtn);
        expect(
            await within(firstDataRow).findByText(/Connection failed/),
        ).toBeInTheDocument();
        await waitFor(() => expect(testBtn).not.toBeDisabled());

        fireEvent.click(testBtn);
        expect(
            await within(firstDataRow).findByText(
                "Connected in 20 ms; 1 results returned.",
            ),
        ).toBeInTheDocument();
        expect(probeKey).toHaveBeenCalledTimes(2);
        expect(probeKey.mock.calls[0][0]).toBe("k-1");
        expect(probeKey.mock.calls[0][1]).not.toHaveProperty("apiKey");
    });

    it("loads once across language switches, preserves modal draft on failed save, and updates global toggle", async () => {
        const load = vi
            .spyOn(adminService, "getAgentWebSearch")
            .mockResolvedValue(poolResponse);
        vi.spyOn(adminService, "createAgentWebSearchKey").mockRejectedValue(
            new Error("save error"),
        );
        const saveGlobal = vi
            .spyOn(adminService, "saveAgentWebSearch")
            .mockResolvedValue({ ...poolResponse, enabled: false });

        const { i18n } = await mount();
        await screen.findByText("Primary-Account");

        fireEvent.click(
            screen.getAllByRole("button", { name: "Add API Key" })[0],
        );
        const secretInput = await screen.findByLabelText("Tavily API Key");
        const nameInput = screen.getByLabelText("Key Name / Note");
        fireEvent.change(nameInput, { target: { value: "Draft-Key" } });
        fireEvent.change(secretInput, {
            target: { value: "keep-after-failure" },
        });

        await act(() => i18n.changeLanguage("zh"));
        expect(load).toHaveBeenCalledTimes(1);
        expect(secretInput).toHaveValue("keep-after-failure");

        fireEvent.click(screen.getByRole("button", { name: "保存配置" }));
        await waitFor(() =>
            expect(
                screen.getByRole("button", { name: "保存配置" }),
            ).not.toBeDisabled(),
        );
        expect(secretInput).toHaveValue("keep-after-failure");

        fireEvent.click(screen.getByRole("button", { name: "取消" }));
        fireEvent.click(screen.getByRole("button", { name: "关闭联网" }));
        await waitFor(() => expect(saveGlobal).toHaveBeenCalledTimes(1));
        expect(saveGlobal.mock.calls[0][0]).toEqual({
            enabled: false,
            switchThresholdPercent: 90,
        });
    });

    it("ends initial loading on errors and provides an explicit retry", async () => {
        const load = vi
            .spyOn(adminService, "getAgentWebSearch")
            .mockRejectedValueOnce(new Error("offline"))
            .mockResolvedValueOnce(poolResponse);

        await mount();
        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Could not load search settings",
        );
        fireEvent.click(screen.getByRole("button", { name: "Reload" }));
        expect(
            await screen.findByText("Primary-Account"),
        ).toBeInTheDocument();
        expect(load).toHaveBeenCalledTimes(2);
    });

    it("shows live/cached/error sync diagnostics and recalculates pool totals after single-key test", async () => {
        const diagnosticPool = {
            ...poolResponse,
            poolSummary: {
                totalKeys: 2,
                enabledKeys: 2,
                liveSyncedKeys: 0,
                staleKeys: 2,
                used: 12,
                remaining: 988,
                limit: 1000,
            },
            keys: [
                {
                    ...poolResponse.keys[0],
                    quota: {
                        ...poolResponse.keys[0].quota,
                        used: 12,
                        remaining: 988,
                        limit: 1000,
                        percentUsed: 1.2,
                        checkedAt: "2026-12-08T07:00:00.000Z",
                        syncStatus: "cached",
                        syncErrorCode: "RATE_LIMITED",
                        syncError: "Rate limited by Tavily",
                    },
                },
                {
                    ...poolResponse.keys[1],
                    quota: {
                        currentPlan: null,
                        used: null,
                        remaining: null,
                        limit: null,
                        percentUsed: null,
                        limitScope: "unknown",
                        keyUsage: null,
                        thresholdReached: false,
                        exhausted: false,
                        checkedAt: null,
                        syncStatus: "unavailable",
                        syncErrorCode: "UNAUTHORIZED",
                        syncError: "Invalid Tavily API key",
                    },
                },
            ],
        };
        vi.spyOn(adminService, "getAgentWebSearch").mockResolvedValue(
            diagnosticPool,
        );
        vi.spyOn(adminService, "testAgentWebSearchKey").mockResolvedValue({
            ok: true,
            latencyMs: 35,
            resultCount: 1,
            quota: {
                currentPlan: "Researcher",
                used: 15,
                remaining: 985,
                limit: 1000,
                percentUsed: 1.5,
                limitScope: "account",
                keyUsage: 15,
                thresholdReached: false,
                exhausted: false,
                checkedAt: "2026-12-08T07:05:00.000Z",
                syncStatus: "live",
                syncErrorCode: null,
                syncError: null,
            },
        });

        await mount();
        expect(await screen.findByText("Cached snapshot")).toBeInTheDocument();
        expect(
            screen.getByText("Live sync error: Rate limited by Tavily"),
        ).toBeInTheDocument();
        expect(screen.getByText("Invalid Tavily API key")).toBeInTheDocument();

        const rows = screen.getAllByRole("row");
        fireEvent.click(
            within(rows[1]).getByRole("button", { name: "Test connection" }),
        );
        expect(await screen.findByText("Live synced")).toBeInTheDocument();
        expect(screen.getByText("15")).toBeInTheDocument();
        expect(screen.getByText("985")).toBeInTheDocument();
    });

    it("authorizes Tavily console in one click when connector extension is ready", async () => {
        vi.spyOn(adminService, "getAgentWebSearch").mockResolvedValue(
            poolResponse,
        );
        vi.spyOn(
            platformIntegrations,
            "getPlatformConnectorInfo",
        ).mockResolvedValue({
            available: true,
            version: "0.5.3",
            localSyncSupported: true,
            tavilyConsoleSupported: true,
        });
        vi.spyOn(
            platformIntegrations,
            "authorizeTavilyConsoleSession",
        ).mockResolvedValue({
            ok: true,
            loggedIn: true,
            appSession: "eyJ.ext.token",
            account: { email: "annie@example.com", usage: 12, limit: 1000 },
        });
        const authorizeApi = vi
            .spyOn(adminService, "authorizeAgentWebSearchKeyConsole")
            .mockResolvedValue({
                ...poolResponse,
                keys: [
                    {
                        ...poolResponse.keys[0],
                        quota: {
                            ...poolResponse.keys[0].quota,
                            used: 12,
                            remaining: 988,
                            limit: 1000,
                            percentUsed: 1.2,
                            syncStatus: "live",
                            syncSource: "console_account",
                            consoleAuthorized: true,
                            consoleSessionExpired: false,
                            consoleAccountEmail: "annie@example.com",
                        },
                    },
                    poolResponse.keys[1],
                ],
            });

        await mount();
        const rows = await screen.findAllByRole("row");
        fireEvent.click(
            within(rows[1]).getByRole("button", { name: "Authorize console" }),
        );

        await waitFor(() => expect(authorizeApi).toHaveBeenCalledTimes(1));
        expect(authorizeApi.mock.calls[0][0]).toBe("k-1");
        expect(authorizeApi.mock.calls[0][1]).toEqual({
            appSession: "eyJ.ext.token",
        });
        expect(await screen.findByText("Console live")).toBeInTheDocument();
        expect(
            screen.getByText("Account: annie@example.com"),
        ).toBeInTheDocument();
    });
});
