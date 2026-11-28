import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { afterEach, expect, it, vi } from "vitest";
import en from "@/locales/en";
import zh from "@/locales/zh";
import { adminService } from "../services/adminService";
import AdminRuntimeSettingsPage from "./AdminRuntimeSettingsPage";
const settings = { enabled: true, encryptionReady: true, revision: 3, fields: [
    { key: "ALIYUN_OSS_ACCESS_KEY_SECRET", type: "secret", configured: true, maskedValue: "envi••••cret", value: "", source: "environment" },
    { key: "BILLING_GRANT_REGISTER", type: "integer", configured: true, value: "2000000", source: "environment", min: 0, max: 1000000000 },
] };
async function mount() {
    const i18n = createInstance();
    await i18n.use(initReactI18next).init({ lng: "en", resources: { en: { translation: en }, zh: { translation: zh } }, interpolation: { escapeValue: false } });
    render(<I18nextProvider i18n={i18n}><AdminRuntimeSettingsPage /></I18nextProvider>);
    await screen.findByLabelText(en.admin.runtimeFields.BILLING_GRANT_REGISTER);
    return i18n;
}
afterEach(() => vi.restoreAllMocks());
it("loads once, preserves secrets, submits only edited fields and blocks duplicate saves", async () => {
    const get = vi.spyOn(adminService, "getRuntimeSettings").mockResolvedValue(settings);
    let resolve;
    const save = vi.spyOn(adminService, "saveRuntimeSettings").mockImplementation(() => new Promise(done => { resolve = done; }));
    const i18n = await mount();
    expect(get).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(en.admin.runtimeFields.ALIYUN_OSS_ACCESS_KEY_SECRET)).toHaveValue("");
    expect(screen.getByText("envi••••cret")).toBeInTheDocument();
    await act(() => i18n.changeLanguage("zh"));
    expect(get).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText(zh.admin.runtimeFields.BILLING_GRANT_REGISTER), { target: { value: "9000" } });
    const button = screen.getByRole("button", { name: zh.admin.runtime.save });
    fireEvent.submit(button.closest("form"));
    fireEvent.submit(button.closest("form"));
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][1]).toEqual({ revision: 3, values: { BILLING_GRANT_REGISTER: "9000" }, reset: [] });
    await act(() => resolve(settings));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("button", { name: zh.admin.runtime.save })).toBeDisabled();
});
it("clears a secret explicitly and retains input after a revision conflict", async () => {
    vi.spyOn(adminService, "getRuntimeSettings").mockResolvedValue(settings);
    const save = vi.spyOn(adminService, "saveRuntimeSettings").mockRejectedValue({ response: { status: 409 } });
    await mount();
    fireEvent.click(screen.getByRole("button", { name: en.admin.runtime.clearSecret }));
    fireEvent.click(screen.getByRole("button", { name: en.admin.runtime.save }));
    await screen.findByText(en.admin.runtime.conflict);
    expect(save.mock.calls[0][1]).toEqual({ revision: 3, values: { ALIYUN_OSS_ACCESS_KEY_SECRET: "" }, reset: [] });
    expect(screen.getByRole("button", { name: en.admin.runtime.save })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: en.admin.runtime.restore }));
    fireEvent.click(screen.getByRole("button", { name: en.admin.runtime.save }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls[1][1]).toEqual({ revision: 3, values: {}, reset: ["ALIYUN_OSS_ACCESS_KEY_SECRET"] });
});
