import React, { StrictMode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const service = vi.hoisted(() => ({ completePluginOAuth: vi.fn() }));
vi.mock("../services/agentPluginService", () => ({
    agentPluginService: service,
}));

import {
    PLUGIN_OAUTH_CHANNEL,
    clearPluginOAuthParams,
    parsePluginOAuthCallback,
    usePluginOAuthCallback,
} from "./usePluginOAuthCallback";

const params = (qs) => new URLSearchParams(qs);
let counter = 0;
const uniqueState = () => `state-${++counter}`;

describe("parsePluginOAuthCallback / clearPluginOAuthParams", () => {
    it("ignores the MCP code+state flow and plain URLs", () => {
        expect(parsePluginOAuthCallback(params("view=plugins"))).toBeNull();
        expect(parsePluginOAuthCallback(params("code=a&state=b"))).toBeNull();
        expect(
            parsePluginOAuthCallback(params("oauth=callback&provider=github")),
        ).toBeNull();
    });

    it("parses code and error callbacks", () => {
        expect(
            parsePluginOAuthCallback(
                params("oauth=callback&provider=google&code=c&state=s"),
            ),
        ).toEqual({ state: "s", provider: "google", code: "c" });
        expect(
            parsePluginOAuthCallback(
                params(
                    "oauth=callback&provider=github&error=access_denied&state=s",
                ),
            ),
        ).toEqual({ state: "s", provider: "github", error: "access_denied" });
    });

    it("clears only the callback params", () => {
        expect(
            clearPluginOAuthParams(
                params(
                    "view=plugins&oauth=callback&provider=g&code=1&state=2&error=e",
                ),
            ).toString(),
        ).toBe("view=plugins");
    });
});

describe("usePluginOAuthCallback", () => {
    beforeEach(() => service.completePluginOAuth.mockReset());

    const setup = (qs, options = {}) => {
        const setSearchParams = vi.fn();
        const onComplete = vi.fn();
        const hook = renderHook(
            () =>
                usePluginOAuthCallback({
                    searchParams: params(qs),
                    setSearchParams,
                    onComplete,
                }),
            options,
        );
        return { setSearchParams, onComplete, ...hook };
    };

    it("does nothing without oauth=callback", () => {
        const { onComplete } = setup("view=plugins&code=a&state=b");
        expect(service.completePluginOAuth).not.toHaveBeenCalled();
        expect(onComplete).not.toHaveBeenCalled();
    });

    it("strips params then completes exactly once under StrictMode", async () => {
        const state = uniqueState();
        service.completePluginOAuth.mockResolvedValue({
            ok: true,
            pluginKey: "gmail",
        });
        const { onComplete, setSearchParams } = setup(
            `view=plugins&oauth=callback&provider=google&code=c&state=${state}`,
            { wrapper: StrictMode },
        );

        await waitFor(() =>
            expect(onComplete).toHaveBeenCalledWith({
                ok: true,
                pluginKey: "gmail",
                reason: null,
            }),
        );
        expect(service.completePluginOAuth).toHaveBeenCalledTimes(1);
        expect(service.completePluginOAuth).toHaveBeenCalledWith({
            state,
            code: "c",
        });
        expect(setSearchParams).toHaveBeenCalledTimes(1);
        expect(setSearchParams.mock.calls[0][0].toString()).toBe(
            "view=plugins",
        );
        expect(setSearchParams.mock.calls[0][1]).toEqual({ replace: true });
        expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it("passes provider errors and normalizes unknown reasons", async () => {
        const state = uniqueState();
        service.completePluginOAuth.mockResolvedValue({
            ok: false,
            pluginKey: "github",
            reason: "weird",
        });
        const { onComplete } = setup(
            `oauth=callback&provider=github&error=access_denied&state=${state}`,
        );

        await waitFor(() =>
            expect(onComplete).toHaveBeenCalledWith({
                ok: false,
                pluginKey: "github",
                reason: "unknown",
            }),
        );
        expect(service.completePluginOAuth).toHaveBeenCalledWith({
            state,
            error: "access_denied",
        });
    });

    it("maps request failures to the unknown reason", async () => {
        // Plain function: vi.fn() tracks returned promises and leaks a rejection.
        const original = service.completePluginOAuth;
        service.completePluginOAuth = () => Promise.reject(new Error("401"));
        const { onComplete } = setup(
            `oauth=callback&provider=github&code=c&state=${uniqueState()}`,
        );

        await waitFor(() =>
            expect(onComplete).toHaveBeenCalledWith({
                ok: false,
                pluginKey: null,
                reason: "unknown",
            }),
        );
        service.completePluginOAuth = original;
    });

    it("syncs completion across tabs via BroadcastChannel", async () => {
        const instances = [];
        class FakeBroadcastChannel {
            constructor(name) {
                this.name = name;
                this.onmessage = null;
                instances.push(this);
            }
            postMessage(data) {
                instances
                    .filter((ch) => ch !== this && ch.name === this.name)
                    .forEach((ch) => ch.onmessage?.({ data }));
            }
            close() {
                const idx = instances.indexOf(this);
                if (idx >= 0) instances.splice(idx, 1);
            }
        }
        vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
        try {
            const state = uniqueState();
            service.completePluginOAuth.mockResolvedValue({
                ok: true,
                pluginKey: "github",
            });
            const originTab = setup("view=plugins");
            const callbackTab = setup(
                `view=plugins&oauth=callback&provider=github&code=c&state=${state}`,
            );

            await waitFor(() =>
                expect(originTab.onComplete).toHaveBeenCalledWith({
                    ok: true,
                    pluginKey: "github",
                    reason: null,
                }),
            );
            expect(callbackTab.onComplete).toHaveBeenCalledTimes(1);
            expect(originTab.onComplete).toHaveBeenCalledTimes(1);
            expect(
                instances.every((ch) => ch.name === PLUGIN_OAUTH_CHANNEL),
            ).toBe(true);
            originTab.unmount();
            callbackTab.unmount();
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
