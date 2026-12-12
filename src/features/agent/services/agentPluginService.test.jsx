import { beforeEach, describe, expect, it, vi } from "vitest";

const http = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
}));

vi.mock("@api", () => http);

import { agentPluginService } from "./agentPluginService";

describe("agentPluginService plugin catalog", () => {
    beforeEach(() => {
        Object.values(http).forEach((fn) => fn.mockReset());
    });

    it("lists the catalog silently", async () => {
        http.get.mockResolvedValue([]);
        await agentPluginService.listCatalog();
        expect(http.get).toHaveBeenCalledWith("/api/agent/plugins", undefined, {
            _silent: true,
        });
    });

    it("installs, updates and uninstalls by key", async () => {
        await agentPluginService.installPlugin("dinqor", ["blog_read"]);
        expect(http.post).toHaveBeenCalledWith(
            "/api/agent/plugins/dinqor/install",
            { capabilities: ["blog_read"] },
        );

        await agentPluginService.updatePlugin("dinqor", ["blog_write"]);
        expect(http.put).toHaveBeenCalledWith("/api/agent/plugins/dinqor", {
            capabilities: ["blog_write"],
        });

        await agentPluginService.uninstallPlugin("dinqor");
        expect(http.delete).toHaveBeenCalledWith("/api/agent/plugins/dinqor");
    });

    it("completes a plugin OAuth callback", async () => {
        http.post.mockResolvedValue({ ok: true, pluginKey: "gmail" });

        await agentPluginService.completePluginOAuth({ state: "s", code: "c" });

        expect(http.post).toHaveBeenCalledWith(
            "/api/agent/plugins/oauth/complete",
            { state: "s", code: "c" },
        );
    });
});
