import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DocumentServiceTests from "./DocumentServiceTests";
import { adminService } from "../services/adminService";
vi.mock("../services/adminService", () => ({ adminService: { documentServiceInfo: vi.fn(), testDocumentService: vi.fn() } }));
describe("document service probes", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.stubGlobal("URL", class extends URL { static createObjectURL = vi.fn(() => "blob:test-file"); static revokeObjectURL = vi.fn(); });
    });
    afterEach(() => vi.unstubAllGlobals());
    it("uses saved configuration, prevents duplicate tests and exposes downloadable results", async () => {
        let finish;
        adminService.testDocumentService.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
        const { unmount } = render(<DocumentServiceTests disabled={false} />);
        const button = screen.getByRole("button", { name: "admin.documentService.pdf" });
        fireEvent.click(button); fireEvent.click(button);
        expect(adminService.testDocumentService).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("button", { name: "admin.documentService.info" })).toBeDisabled();
        finish(new ArrayBuffer(4));
        expect(await screen.findByRole("link")).toHaveAttribute("download", "document-service-test.pdf");
        const signal = adminService.testDocumentService.mock.calls[0][1].signal;
        unmount(); expect(signal.aborted).toBe(true); expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test-file");
    });
    it("blocks probes with unsaved settings and allows retry after failure", async () => {
        const { rerender } = render(<DocumentServiceTests disabled />);
        expect(screen.getByRole("button", { name: "admin.documentService.info" })).toBeDisabled();
        rerender(<DocumentServiceTests disabled={false} />);
        adminService.documentServiceInfo.mockRejectedValueOnce(new Error("unavailable"));
        fireEvent.click(screen.getByRole("button", { name: "admin.documentService.info" }));
        expect(await screen.findByRole("alert")).toBeInTheDocument();
        await waitFor(() => expect(screen.getByRole("button", { name: "admin.documentService.info" })).toBeEnabled());
        adminService.documentServiceInfo.mockResolvedValue({ version: "LibreOffice test version" });
        fireEvent.click(screen.getByRole("button", { name: "admin.documentService.info" }));
        expect(await screen.findByRole("status")).toHaveTextContent("LibreOffice test version");
    });
});
