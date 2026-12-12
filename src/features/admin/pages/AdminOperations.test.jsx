import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { afterEach, expect, it, vi } from "vitest";
import en from "@/locales/en";
import zh from "@/locales/zh";
import { adminService } from "../services/adminService";
import AdminOverviewPage from "./AdminOverviewPage";
import AdminUserDetailPage from "./AdminUserDetailPage";
import AdminMailPage from "./AdminMailPage";
import { useAdminResource } from "../hooks/useAdminResource";
const core = {
    totalUsers: 12,
    newUsers: 2,
    calls: 5,
    consumedMilli: 1500,
    subscribers: 1,
    start: "2026-11-01T00:00:00Z",
    generatedAt: "2026-11-16T00:00:00Z",
    registrations: [],
    usage: [],
    features: [],
    latestUsers: [],
};
const user = {
    id: 2,
    username: "alice",
    balanceMilli: 12500,
    subscriptionMilli: 2500,
    permanentMilli: 10000,
    tier: "PLUS",
};
async function mount(component, path = "/admin/overview", route = "*") {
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
                <MemoryRouter initialEntries={[path]}>
                    <Routes>
                        <Route path={route} element={component} />
                    </Routes>
                </MemoryRouter>
            </I18nextProvider>,
        ),
        i18n,
    };
}
afterEach(() => vi.restoreAllMocks());
it("keeps real overview metrics when a service is unavailable and never invents zero failures", async () => {
    const load = vi
        .spyOn(adminService, "operations")
        .mockImplementation((owner) =>
            owner === "overview"
                ? Promise.resolve(core)
                : owner === "agent"
                  ? Promise.resolve({ summary: { activeUsers: 3 }, trend: [] })
                  : Promise.reject(new Error("offline")),
        );
    const { i18n } = await mount(<AdminOverviewPage />);
    await screen.findByText("12");
    expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0);
    expect(screen.getByText("Failed tasks").parentElement).toHaveTextContent(
        "Unavailable",
    );
    expect(screen.getByText("Total users").parentElement).toHaveTextContent(
        "12",
    );
    await act(() => i18n.changeLanguage("zh"));
    expect(load).toHaveBeenCalledTimes(4);
    expect(screen.getByText("总用户")).toBeInTheDocument();
});
it("grants points once while pending and reuses the same intent after an ambiguous failure", async () => {
    vi.spyOn(adminService, "getUserOverview").mockResolvedValue(user);
    let reject;
    const grant = vi
        .spyOn(adminService, "grantUserPoints")
        .mockImplementationOnce(
            () =>
                new Promise((_, fail) => {
                    reject = fail;
                }),
        )
        .mockResolvedValue(user);
    await mount(<AdminUserDetailPage />, "/admin/users/2", "/admin/users/:id");
    const amount = await screen.findByLabelText("Amount (points)");
    fireEvent.change(amount, { target: { value: "1.25" } });
    fireEvent.change(screen.getByLabelText("Reason / note"), {
        target: { value: "Support" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Grant points" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
        within(dialog).getByRole("button", { name: "Grant points" }),
    );
    fireEvent.click(
        within(dialog).getByRole("button", { name: "Grant points" }),
    );
    expect(grant).toHaveBeenCalledTimes(1);
    await act(() => reject(new Error("timeout")));
    await screen.findByText(/Grant not confirmed/);
    expect(amount).toHaveValue(1.25);
    fireEvent.click(screen.getByRole("button", { name: "Grant points" }));
    fireEvent.click(
        within(await screen.findByRole("dialog")).getByRole("button", {
            name: "Grant points",
        }),
    );
    await screen.findByText("Points granted and recorded in the ledger.");
    expect(grant).toHaveBeenCalledTimes(2);
    expect(grant.mock.calls[0][1]).toEqual(grant.mock.calls[1][1]);
    expect(grant.mock.calls[0][1].amountMilli).toBe(1250);
});
it("mail configuration keeps keys write-only, clears explicitly, and prevents duplicate saves", async () => {
    vi.spyOn(adminService, "getMail").mockResolvedValue({
        enabled: true,
        sender: "sender@example.com",
        apiKeyConfigured: true,
        encryptionReady: true,
        source: "admin",
    });
    vi.spyOn(adminService, "getMailLogs").mockResolvedValue({
        records: [],
        total: 0,
    });
    let resolve;
    const save = vi.spyOn(adminService, "saveMail").mockImplementation(
        () =>
            new Promise((done) => {
                resolve = done;
            }),
    );
    await mount(<AdminMailPage />);
    fireEvent.click(
        await screen.findByRole("button", { name: "Mail configuration" }),
    );
    const key = await screen.findByLabelText("API key");
    expect(key).toHaveValue("");
    fireEvent.click(screen.getByLabelText("Remove key and disable channel"));
    expect(screen.getByLabelText("Enable mail delivery")).not.toBeChecked();
    expect(key).toBeDisabled();
    const button = screen.getByRole("button", { name: "Save" });
    fireEvent.click(button);
    fireEvent.submit(document.getElementById("admin-mail-config-form"));
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0]).toEqual({
        enabled: false,
        sender: "sender@example.com",
        clearApiKey: true,
    });
    await act(() => resolve({}));
    await screen.findByText("Settings saved.");
});
it("request ownership suppresses late results and ends loading after failure", async () => {
    let finishOld;
    const loader = vi
        .fn()
        .mockImplementationOnce(
            () =>
                new Promise((done) => {
                    finishOld = done;
                }),
        )
        .mockRejectedValueOnce(new Error("offline"));
    const one = { id: 1 },
        two = { id: 2 };
    function Probe({ params }) {
        const state = useAdminResource(loader, params);
        return (
            <div>
                {state.loading
                    ? "loading"
                    : state.error
                      ? "failed"
                      : state.data.label}
            </div>
        );
    }
    const view = render(<Probe params={one} />);
    await waitFor(() => expect(loader).toHaveBeenCalledTimes(1));
    view.rerender(<Probe params={two} />);
    await screen.findByText("failed");
    await act(() => finishOld({ label: "old account" }));
    expect(screen.queryByText("old account")).not.toBeInTheDocument();
    expect(screen.getByText("failed")).toBeInTheDocument();
});
