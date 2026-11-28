import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import zh from "@/locales/zh";
import AdminMiniprogramReleasePage from "./AdminMiniprogramReleasePage";
import { adminService } from "../services/adminService";

function createTestI18n() {
    const instance = createInstance();
    instance.use(initReactI18next).init({
        lng: "zh",
        resources: { zh: { translation: zh } },
        interpolation: { escapeValue: false },
    });
    return instance;
}

vi.mock("../services/adminService", () => ({
    adminService: {
        getMiniprogramReleaseSettings: vi.fn(),
        saveMiniprogramReleaseSettings: vi.fn(),
        listMiniprogramReleaseJobs: vi.fn(),
        triggerMiniprogramReleaseJob: vi.fn(),
    },
}));

const sampleSettings = {
    appid: "wx63b2e6732ff75cc8",
    githubRepo: "DsirNG/xander-lab-miniprogram",
    githubWorkflow: "miniprogram-release.yml",
    defaultBranch: "master",
    defaultRobot: 1,
    callbackBaseUrl: "https://api.dinqor.com",
    experienceQrcodeDataUrl: "",
    privateKeyConfigured: true,
    githubTokenConfigured: true,
    encryptionReady: true,
    updatedAt: "2026-11-28T03:00:00Z",
    updatedBy: 1,
};

describe("AdminMiniprogramReleasePage", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        adminService.getMiniprogramReleaseSettings.mockResolvedValue(
            sampleSettings,
        );
        adminService.listMiniprogramReleaseJobs.mockResolvedValue({
            records: [
                {
                    id: "job-1",
                    action: "preview",
                    branch: "master",
                    version: null,
                    description: "真机预览",
                    robot: 1,
                    status: "SUCCEEDED",
                    qrcodeDataUrl:
                        "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/",
                    summary: "开发预览二维码已生成",
                    githubRunUrl:
                        "https://github.com/DsirNG/xander-lab-miniprogram/actions/runs/100",
                    createdAt: "2026-11-28T03:10:00Z",
                },
            ],
            total: 1,
        });
        adminService.saveMiniprogramReleaseSettings.mockResolvedValue(
            sampleSettings,
        );
        adminService.triggerMiniprogramReleaseJob.mockResolvedValue({
            id: "job-2",
            status: "QUEUED",
        });
    });

    it("renders saved settings, preview QR code, and triggers preview/upload jobs", async () => {
        render(
            <I18nextProvider i18n={createTestI18n()}>
                <AdminMiniprogramReleasePage />
            </I18nextProvider>,
        );

        expect(
            await screen.findByDisplayValue("wx63b2e6732ff75cc8"),
        ).toBeInTheDocument();
        expect(screen.getByAltText("开发预览二维码")).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole("button", { name: "生成开发预览二维码" }),
        );
        await waitFor(() =>
            expect(
                adminService.triggerMiniprogramReleaseJob,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: "preview",
                    branch: "master",
                    robot: 1,
                }),
                expect.any(Object),
            ),
        );

        fireEvent.click(
            screen.getByRole("button", { name: "上传体验版（CI 机器人）" }),
        );
        await waitFor(() =>
            expect(
                adminService.triggerMiniprogramReleaseJob,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: "upload",
                    branch: "master",
                    version: "1.0.0",
                    robot: 1,
                }),
                expect.any(Object),
            ),
        );
    });

    it("saves updated settings without sending blank secret fields", async () => {
        render(
            <I18nextProvider i18n={createTestI18n()}>
                <AdminMiniprogramReleasePage />
            </I18nextProvider>,
        );

        const callbackInput = await screen.findByDisplayValue(
            "https://api.dinqor.com",
        );
        fireEvent.change(callbackInput, {
            target: { value: "https://api.dinqor.ai" },
        });
        fireEvent.click(screen.getByRole("button", { name: "保存" }));

        await waitFor(() =>
            expect(
                adminService.saveMiniprogramReleaseSettings,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    appid: "wx63b2e6732ff75cc8",
                    callbackBaseUrl: "https://api.dinqor.ai",
                    clearPrivateKey: false,
                    clearGithubToken: false,
                }),
                expect.any(Object),
            ),
        );
        const payload =
            adminService.saveMiniprogramReleaseSettings.mock.calls[0][0];
        expect(payload.privateKey).toBeUndefined();
        expect(payload.githubToken).toBeUndefined();
    });
});
