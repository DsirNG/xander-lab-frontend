import { MemoryRouter } from "react-router-dom";
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/locales/en";
import zh from "@/locales/zh";
import { adminService } from "../services/adminService";
import AdminAgentWebSearchPage from "./AdminAgentWebSearchPage";

const saved = {
    provider: "tavily",
    enabled: true,
    apiKeyConfigured: true,
    encryptionReady: true,
};
async function mount() {
    vi.spyOn(adminService, "operations").mockResolvedValue({ breakdown: [] });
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
                <MemoryRouter>
                    <AdminAgentWebSearchPage />
                </MemoryRouter>
            </I18nextProvider>,
        ),
        i18n,
    };
}
afterEach(() => vi.restoreAllMocks());

describe("admin web research configuration", () => {
    it("keeps saved keys write-only, blocks duplicate saves, and clears typed secrets after success", async () => {
        vi.spyOn(adminService, "getAgentWebSearch").mockResolvedValue(saved);
        let resolveSave;
        const save = vi
            .spyOn(adminService, "saveAgentWebSearch")
            .mockImplementation(
                () =>
                    new Promise((resolve) => {
                        resolveSave = resolve;
                    }),
            );
        await mount();
        const input = await screen.findByLabelText("Tavily API Key");
        expect(input).toHaveValue("");
        fireEvent.change(input, { target: { value: "replacement-key" } });
        const button = screen.getByRole("button", { name: "Save settings" });
        fireEvent.click(button);
        fireEvent.submit(button.closest("form"));
        expect(save).toHaveBeenCalledTimes(1);
        expect(save.mock.calls[0][0]).toEqual({
            enabled: true,
            apiKey: "replacement-key",
            clearApiKey: false,
        });
        await act(async () => resolveSave(saved));
        expect(input).toHaveValue("");
        expect(await screen.findByText(/Settings saved/)).toBeInTheDocument();
    });
    it("uses saved configuration for testing, requires saving changes first and recovers from failure", async () => {
        vi.spyOn(adminService, "getAgentWebSearch").mockResolvedValue(saved);
        const probe = vi
            .spyOn(adminService, "testAgentWebSearch")
            .mockRejectedValueOnce(new Error("private provider error"))
            .mockResolvedValueOnce({ ok: true, latencyMs: 20, resultCount: 1 });
        await mount();
        const input = await screen.findByLabelText("Tavily API Key");
        const button = screen.getByRole("button", { name: "Test connection" });
        fireEvent.change(input, { target: { value: "new-key" } });
        expect(button).toBeDisabled();
        fireEvent.change(input, { target: { value: "" } });
        fireEvent.click(button);
        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Connection failed",
        );
        await waitFor(() => expect(button).not.toBeDisabled());
        fireEvent.click(button);
        expect(
            await screen.findByText("Connected in 20 ms; 1 results returned."),
        ).toBeInTheDocument();
        expect(probe.mock.calls[0][0]).not.toHaveProperty("apiKey");
    });
    it("loads once across language switches, disables on key removal and preserves failed-save input", async () => {
        const load = vi
            .spyOn(adminService, "getAgentWebSearch")
            .mockResolvedValue(saved);
        vi.spyOn(adminService, "saveAgentWebSearch").mockRejectedValue(
            new Error("error"),
        );
        const { i18n } = await mount();
        const input = await screen.findByLabelText("Tavily API Key");
        fireEvent.change(input, { target: { value: "keep-after-failure" } });
        await act(() => i18n.changeLanguage("zh"));
        expect(load).toHaveBeenCalledTimes(1);
        expect(input).toHaveValue("keep-after-failure");
        fireEvent.click(screen.getByRole("button", { name: "保存配置" }));
        expect(await screen.findByRole("alert")).toBeInTheDocument();
        expect(input).toHaveValue("keep-after-failure");
        fireEvent.click(
            screen.getByLabelText("清除已保存的密钥并关闭联网搜索"),
        );
        expect(
            screen.getByLabelText("启用联网搜索与网页读取"),
        ).not.toBeChecked();
        expect(input).toBeDisabled();
    });
    it("ends initial loading on errors and provides an explicit retry", async () => {
        const load = vi
            .spyOn(adminService, "getAgentWebSearch")
            .mockRejectedValueOnce(new Error("offline"))
            .mockResolvedValueOnce(saved);
        await mount();
        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Could not load",
        );
        fireEvent.click(screen.getByRole("button", { name: "Reload" }));
        expect(
            await screen.findByLabelText("Tavily API Key"),
        ).toBeInTheDocument();
        expect(load).toHaveBeenCalledTimes(2);
    });
});
