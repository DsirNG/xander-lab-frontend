import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LoginPage from "./LoginPage";

vi.mock("@shared/hooks/useToast", () => ({
    useToast: () => ({
        success: vi.fn(),
        error: vi.fn(),
        warning: vi.fn(),
        info: vi.fn(),
    }),
}));

vi.mock("../services/authService", () => ({
    authService: {
        login: vi.fn(),
        sendCode: vi.fn(),
        resetPassword: vi.fn(),
        qrCreate: vi.fn().mockResolvedValue({
            ticket: "t-1",
            qrCode: "data:image/png;base64,abc",
        }),
        qrStatus: vi.fn().mockResolvedValue({ status: "WAITING" }),
        qrExchange: vi.fn(),
    },
}));

const renderLogin = () =>
    render(
        <MemoryRouter initialEntries={["/login"]}>
            <LoginPage />
        </MemoryRouter>,
    );

describe("LoginPage non-tab interactions", () => {
    it("uses corner QR peel instead of a traditional tablist", async () => {
        renderLogin();
        expect(screen.queryByRole("tablist")).not.toBeInTheDocument();

        const qrToggle = screen.getByRole("button", { name: "auth.login.qrAuth" });
        fireEvent.click(qrToggle);
        expect(
            await screen.findByText("auth.login.wechatQrTitle"),
        ).toBeInTheDocument();
    });

    it("toggles between password and 6-cell OTP input with paste support", async () => {
        renderLogin();
        fireEvent.click(
            screen.getByRole("button", { name: "auth.login.switchToCode" }),
        );
        const cells = await screen.findAllByRole("textbox", {
            name: /auth\.login\.codeLabel/i,
        });
        expect(cells).toHaveLength(6);

        fireEvent.paste(cells[0], {
            clipboardData: { getData: () => "654321" },
        });
        expect(cells.map((el) => el.value).join("")).toBe("654321");
    });

    it("flips to register mode via bottom action and returns via Escape from reset", async () => {
        renderLogin();
        fireEvent.click(
            screen.getByRole("button", { name: "auth.login.register" }),
        );
        expect(
            await screen.findByText("auth.login.registerTitle"),
        ).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole("button", { name: "auth.login.backToLogin" }),
        );
        expect(
            await screen.findByText("auth.login.welcomeBack"),
        ).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole("button", { name: "auth.login.forgotPassword" }),
        );
        expect(
            await screen.findByText("auth.login.resetPasswordTitle"),
        ).toBeInTheDocument();

        fireEvent.keyDown(window, { key: "Escape" });
        expect(
            await screen.findByText("auth.login.welcomeBack"),
        ).toBeInTheDocument();
    });
});
