import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CodeSandboxServiceTests from "./CodeSandboxServiceTests";
import { adminService } from "../services/adminService";

vi.mock("../services/adminService", () => ({
    adminService: {
        codeSandboxInfo: vi.fn(),
        testCodeSandbox: vi.fn(),
    },
}));

describe("code sandbox service probes", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.stubGlobal(
            "URL",
            class extends URL {
                static createObjectURL = vi.fn(() => "blob:sandbox-pdf");
                static revokeObjectURL = vi.fn();
            },
        );
    });
    afterEach(() => vi.unstubAllGlobals());

    it("uses saved configuration, prevents duplicate tests and exposes downloadable test PDF", async () => {
        let finish;
        adminService.testCodeSandbox.mockImplementation(
            () =>
                new Promise((resolve) => {
                    finish = resolve;
                }),
        );
        const { unmount } = render(
            <CodeSandboxServiceTests disabled={false} />,
        );
        const button = screen.getByRole("button", {
            name: "admin.codeSandbox.test",
        });
        fireEvent.click(button);
        fireEvent.click(button);
        expect(adminService.testCodeSandbox).toHaveBeenCalledTimes(1);
        expect(
            screen.getByRole("button", { name: "admin.codeSandbox.info" }),
        ).toBeDisabled();
        finish(new ArrayBuffer(8));
        expect(await screen.findByRole("link")).toHaveAttribute(
            "download",
            "code-sandbox-test.pdf",
        );
        const signal = adminService.testCodeSandbox.mock.calls[0][0].signal;
        unmount();
        expect(signal.aborted).toBe(true);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:sandbox-pdf");
    });

    it("blocks probes with unsaved settings and recovers after failure", async () => {
        const { rerender } = render(<CodeSandboxServiceTests disabled />);
        expect(
            screen.getByRole("button", { name: "admin.codeSandbox.info" }),
        ).toBeDisabled();
        rerender(<CodeSandboxServiceTests disabled={false} />);
        adminService.codeSandboxInfo.mockRejectedValueOnce(
            new Error("unavailable"),
        );
        fireEvent.click(
            screen.getByRole("button", { name: "admin.codeSandbox.info" }),
        );
        expect(await screen.findByRole("alert")).toBeInTheDocument();
        await waitFor(() =>
            expect(
                screen.getByRole("button", { name: "admin.codeSandbox.info" }),
            ).toBeEnabled(),
        );
        adminService.codeSandboxInfo.mockResolvedValue({
            python: "3.12.10",
            isolation: "setpriv-uid",
            packages: ["pymupdf", "pillow"],
            fonts: { serif: true, sans: true },
        });
        fireEvent.click(
            screen.getByRole("button", { name: "admin.codeSandbox.info" }),
        );
        expect(await screen.findByRole("status")).toBeInTheDocument();
    });
});
