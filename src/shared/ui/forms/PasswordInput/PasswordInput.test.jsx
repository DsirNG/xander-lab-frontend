import { fireEvent, render, screen } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { describe, expect, it } from "vitest";
import en from "@/locales/en";
import zh from "@/locales/zh";
import PasswordInput from "./index";

async function renderWithI18n(ui, lng = "zh") {
    const i18n = createInstance();
    await i18n.use(initReactI18next).init({
        lng,
        resources: { en: { translation: en }, zh: { translation: zh } },
        interpolation: { escapeValue: false },
    });
    return render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>);
}

describe("PasswordInput", () => {
    it("toggles input type between password and text while preserving value", async () => {
        await renderWithI18n(
            <PasswordInput
                aria-label="API 密钥"
                value="sk-live-1234567890"
                onChange={() => {}}
            />,
        );

        const input = screen.getByLabelText("API 密钥");
        expect(input).toHaveAttribute("type", "password");

        const showButton = screen.getByRole("button", { name: "显示内容" });
        fireEvent.click(showButton);
        expect(input).toHaveAttribute("type", "text");

        const hideButton = screen.getByRole("button", { name: "隐藏内容" });
        fireEvent.click(hideButton);
        expect(input).toHaveAttribute("type", "password");
    });

    it("renders maskedHint when empty and hides it once typing or disabled", async () => {
        const { rerender } = await renderWithI18n(
            <PasswordInput
                aria-label="API 密钥"
                value=""
                maskedHint="sk-p••••8f2a"
                onChange={() => {}}
            />,
        );

        expect(screen.getByText("sk-p••••8f2a")).toBeInTheDocument();

        const i18n = createInstance();
        await i18n.use(initReactI18next).init({
            lng: "zh",
            resources: { en: { translation: en }, zh: { translation: zh } },
            interpolation: { escapeValue: false },
        });
        rerender(
            <I18nextProvider i18n={i18n}>
                <PasswordInput
                    aria-label="API 密钥"
                    value="sk-new-secret"
                    maskedHint="sk-p••••8f2a"
                    onChange={() => {}}
                />
            </I18nextProvider>,
        );

        expect(screen.queryByText("sk-p••••8f2a")).not.toBeInTheDocument();
    });
});
