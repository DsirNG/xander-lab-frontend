import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ArticleSyncModal from "./ArticleSyncModal";
import { blogService } from "../../services/blogService";
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock("../../services/blogService", () => ({ blogService: { syncToCsdn: vi.fn(), syncToJuejin: vi.fn(), syncToWechatMp: vi.fn() } }));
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
        expect(blogService.syncToJuejin).toHaveBeenCalledWith(17, { _silent: true });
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
        expect(blogService.syncToWechatMp).toHaveBeenCalledWith(17, { _silent: true });
        expect(onSynced).toHaveBeenCalledWith("wechat_mp");
    });
    it("marks which cloud platforms publish publicly and which only save a draft", () => {
        mount();
        // CSDN 与掘金同步即公开，公众号只进草稿箱 —— 点之前就该知道会发到哪。
        expect(screen.getAllByText("articleSync.cloudPublishes")).toHaveLength(2);
        expect(screen.getAllByText("articleSync.cloudDrafts")).toHaveLength(1);
    });
});
