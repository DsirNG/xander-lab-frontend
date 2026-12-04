import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import en from "@/locales/en";
import SmsLoginForm from "./SmsLoginForm";
import { authService } from "../services/authService";

const toastMock = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));

vi.mock("@shared/hooks/useToast", () => ({
    useToast: () => toastMock,
}));

async function mount() {
    const i18n = createInstance();
    await i18n.use(initReactI18next).init({ lng: "en", resources: { en: { translation: en } }, interpolation: { escapeValue: false } });
    const success = vi.fn();
    const view = render(<I18nextProvider i18n={i18n}><SmsLoginForm config={{ termsUrl: "https://example.test/terms", privacyUrl: "https://example.test/privacy" }} onSuccess={success} onBack={vi.fn()} /></I18nextProvider>);
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "13800138000" } });
    return { ...view, success };
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); toastMock.error.mockReset(); toastMock.warning.mockReset(); toastMock.success.mockReset(); });
it("requires explicit consent and prevents duplicate paid sends while showing cooldown", async () => {
    let complete;
    const send = vi.spyOn(authService, "smsSend").mockImplementation(() => new Promise(resolve => { complete = resolve; }));
    await mount();
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Send Code" })).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox"));
    const button = screen.getByRole("button", { name: "Send Code" });
    fireEvent.click(button); fireEvent.click(button);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toEqual({ phone: "13800138000", consent: true });
    await act(async () => complete({ challenge: "test-challenge", retryAfter: 60 }));
    expect(screen.getByRole("button", { name: "Resend in 60s" })).toBeDisabled();
});
it("submits the exact challenge once and clears it when the phone changes", async () => {
    vi.spyOn(authService, "smsSend").mockResolvedValue({ challenge: "test-challenge", retryAfter: 60 });
    let complete;
    const login = vi.spyOn(authService, "smsLogin").mockImplementation(() => new Promise(resolve => { complete = resolve; }));
    const view = await mount();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Send Code" }));
    await screen.findByRole("button", { name: "Resend in 60s" });
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "13900139000" } });
    expect(screen.getByRole("button", { name: "Sign in with phone" })).toBeDisabled();
    // A new mount discards all phone/code/challenge state.
    view.unmount();
    const next = await mount();fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Send Code" }));
    await screen.findByRole("button", { name: "Resend in 60s" });
    fireEvent.paste(screen.getAllByRole("textbox", { name: /Verification Code/ })[0], { clipboardData: { getData: () => "123456" } });
    const form = screen.getByRole("button", { name: "Sign in with phone" }).closest("form");
    fireEvent.submit(form); fireEvent.submit(form);
    expect(login).toHaveBeenCalledTimes(1);
    expect(login.mock.calls[0][0]).toEqual({ phone: "13800138000", code: "123456", challenge: "test-challenge", consent: true });
    await act(async () => complete({}));expect(next.success).toHaveBeenCalledTimes(1);
});
it("retains input after failure and aborts pending requests when closed", async () => {
    const send = vi.spyOn(authService, "smsSend").mockRejectedValue({ response: { status: 503, data: { message: "Unavailable" } } });
    const view = await mount();fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Send Code" }));
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith("Unavailable"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Mobile number")).toHaveValue("13800138000");
    send.mockImplementation(() => new Promise(() => {}));
    fireEvent.click(screen.getByRole("button", { name: "Send Code" }));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    const signal = send.mock.calls[1][1].signal;
    view.unmount();expect(signal.aborted).toBe(true);
});
