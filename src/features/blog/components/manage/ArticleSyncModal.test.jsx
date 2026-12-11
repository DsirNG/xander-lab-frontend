import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ArticleSyncModal from "./ArticleSyncModal";
import { blogService } from "../../services/blogService";
// 公众号配置服务会经由 @api 拉到 locales/index，那里要用 initReactI18next 初始化。
vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key) => key }),
    initReactI18next: { type: "3rdParty", init: () => {} },
}));
vi.mock("../../services/blogService", () => ({ blogService: { syncToCsdn: vi.fn(), syncToJuejin: vi.fn(), syncToWechatMp: vi.fn() } }));
vi.mock("@features/platformIntegrations", async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        wechatMpService: {
            getConfig: vi.fn(() => Promise.resolve({ accountType: "personal", publishAction: "draft" })),
        },
    };
});
const mount = (post = {}, callbacks = {}) => render(<ArticleSyncModal post={{ id: 17, title: "Article", ...post }} onClose={vi.fn()} {...callbacks} />);
beforeEach(() => { vi.clearAllMocks(); blogService.syncToCsdn.mockResolvedValue({}); blogService.syncToJuejin.mockResolvedValue({}); blogService.syncToWechatMp.mockResolvedValue({ url: "https://mp.weixin.qq.com/" }); });
describe("platform sync selection", () => {
    it("waits for explicit confirmation and disables platforms already synced", async () => {
        mount({ csdnSynced: true });
        expect(screen.getByRole("checkbox", { name: /CSDN/ })).toBeDisabled();
        expect(screen.getByRole("button", { name: "articleSync.confirm" })).toBeDisabled();
        fireEvent.click(screen.getByRole("checkbox", { name: /blogPlans.juejin/ }));
        expect(blogService.syncToJuejin).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "articleSync.confirm" }));
        await waitFor(() => expect(screen.getByRole("checkbox", { name: /blogPlans.juejin/ })).toBeDisabled());
        expect(blogService.syncToCsdn).not.toHaveBeenCalled();
        expect(blogService.syncToJuejin).toHaveBeenCalledWith(17, "published", { _silent: true });
    });
    it("syncs multiple selections and retries only the failed platform", async () => {
        blogService.syncToJuejin.mockRejectedValueOnce(new Error("vendor failed"));
        const onSynced = vi.fn();
        mount({}, { onSynced });
        fireEvent.click(screen.getByRole("checkbox", { name: /CSDN/ }));
        fireEvent.click(screen.getByRole("checkbox", { name: /blogPlans.juejin/ }));
        fireEvent.click(screen.getByRole("button", { name: "articleSync.confirm" }));
        await screen.findByRole("alert");
        await waitFor(() => expect(screen.getByRole("button", { name: "articleSync.confirm" })).toBeEnabled());
        expect(screen.getByRole("checkbox", { name: /CSDN/ })).toBeDisabled();
        fireEvent.click(screen.getByRole("button", { name: "articleSync.confirm" }));
        await waitFor(() => expect(screen.getByRole("checkbox", { name: /blogPlans.juejin/ })).toBeDisabled());
        expect(blogService.syncToCsdn).toHaveBeenCalledTimes(1);
        expect(blogService.syncToJuejin).toHaveBeenCalledTimes(2);
        expect(onSynced.mock.calls).toEqual([["csdn"], ["juejin"]]);
    });
    it("blocks duplicate confirmations and closing during synchronization", async () => {
        let finish;
        blogService.syncToCsdn.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
        const onClose = vi.fn();
        mount({}, { onClose });
        fireEvent.click(screen.getByRole("checkbox", { name: /CSDN/ }));
        const confirm = screen.getByRole("button", { name: "articleSync.confirm" });
        fireEvent.click(confirm); fireEvent.click(confirm);
        fireEvent.click(screen.getByRole("button", { name: "common.close", exact: true }));
        expect(onClose).not.toHaveBeenCalled();
        expect(blogService.syncToCsdn).toHaveBeenCalledTimes(1);
        await act(async () => finish({}));
    });
    it("displays local extension track platforms and requires extension when not connected", async () => {
        mount({ content: "# Test markdown" });
        const zhihuBox = screen.getByRole("checkbox", {
            name: /profile\.platformConnections\.platforms\.zhihu/,
        });
        fireEvent.click(zhihuBox);
        fireEvent.click(screen.getByRole("button", { name: "articleSync.confirm" }));
        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent("articleSync.localExtensionRequired");
    });
    it("syncs WeChat Official Account via cloud draft API and disables when wechatMpSynced is true", async () => {
        const onSynced = vi.fn();
        mount({}, { onSynced });
        const wechatBox = screen.getByRole("checkbox", {
            name: /profile\.platformConnections\.platforms\.wechat_mp/,
        });
        fireEvent.click(wechatBox);
        fireEvent.click(screen.getByRole("button", { name: "articleSync.confirm" }));
        await waitFor(() => expect(wechatBox).toBeDisabled());
        expect(blogService.syncToWechatMp).toHaveBeenCalledWith(17, "draft", { _silent: true });
        expect(onSynced).toHaveBeenCalledWith("wechat_mp");
    });
    it("offers the cloud delivery choice only where the platform can honour it", () => {
        mount();
        // 三个云端平台各一个「存草稿」，外加本地直连通道自己的那一个。
        const draftButtons = screen.getAllByRole("button", {
            name: "articleSync.localModeDraft",
        });
        expect(draftButtons).toHaveLength(4);
        // CSDN 的存草稿接口没验证过，只有它被置灰。
        expect(draftButtons.filter((button) => button.disabled)).toHaveLength(1);
        expect(screen.getByText("articleSync.csdnDraftUnsupported")).toBeInTheDocument();
        expect(screen.getByText("articleSync.wechatPublishUnsupported")).toBeInTheDocument();
    });

    it("sends the chosen delivery instead of assuming the platform default", async () => {
        mount();
        const draftButtons = screen.getAllByRole("button", {
            name: "articleSync.localModeDraft",
        });
        // 掘金那一组（第二个云端平台）改存草稿。
        fireEvent.click(draftButtons[1]);
        fireEvent.click(screen.getByRole("checkbox", { name: /blogPlans.juejin/ }));
        fireEvent.click(screen.getByRole("button", { name: "articleSync.confirm" }));
        await waitFor(() =>
            expect(
                screen.getByRole("checkbox", { name: /blogPlans.juejin/ }),
            ).toBeDisabled(),
        );
        expect(blogService.syncToJuejin).toHaveBeenCalledWith(17, "draft", {
            _silent: true,
        });
    });

    it("lets a verified WeChat account publish directly", async () => {
        const { wechatMpService } = await import("@features/platformIntegrations");
        wechatMpService.getConfig.mockResolvedValueOnce({
            accountType: "verified",
            publishAction: "freepublish",
        });
        mount();
        await waitFor(() =>
            expect(
                screen.queryByText("articleSync.wechatPublishUnsupported"),
            ).toBeNull(),
        );
        fireEvent.click(
            screen.getByRole("checkbox", {
                name: /profile\.platformConnections\.platforms\.wechat_mp/,
            }),
        );
        fireEvent.click(screen.getByRole("button", { name: "articleSync.confirm" }));
        await waitFor(() =>
            expect(blogService.syncToWechatMp).toHaveBeenCalledWith(
                17,
                "published",
                { _silent: true },
            ),
        );
    });
});
