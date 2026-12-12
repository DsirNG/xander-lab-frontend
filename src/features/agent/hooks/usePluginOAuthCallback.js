import { useEffect, useRef } from "react";
import { agentPluginService } from "../services/agentPluginService";

/**
 * Return trip of the provider OAuth flow for catalog plugins (GitHub, Gmail).
 * The backend redirects to `?view=plugins&oauth=callback&provider=..&code=..&state=..`
 * (or `&error=..` on denial); the SPA completes it with the user's token.
 * Distinct from the MCP flow, which uses code+state WITHOUT oauth=callback.
 */

export const PLUGIN_OAUTH_REASONS = [
    "not_configured",
    "access_denied",
    "state_invalid",
    "exchange_failed",
    "identity_failed",
    "unknown",
];

const CALLBACK_PARAMS = ["oauth", "provider", "code", "state", "error"];
export const PLUGIN_OAUTH_CHANNEL = "dinqor-plugin-oauth";

export const isPluginOAuthCallback = (searchParams) =>
    searchParams.get("oauth") === "callback";

/** Returns { state, provider, code?, error? } or null when not a plugin callback. */
export const parsePluginOAuthCallback = (searchParams) => {
    if (!isPluginOAuthCallback(searchParams)) return null;
    const state = searchParams.get("state");
    const code = searchParams.get("code");
    const error = searchParams.get("error");
    if (!state || (!code && !error)) return null;
    return {
        state,
        provider: searchParams.get("provider") || null,
        ...(code ? { code } : {}),
        ...(error ? { error } : {}),
    };
};

/** Removes only the callback params; other params (e.g. view) stay. */
export const clearPluginOAuthParams = (searchParams) => {
    const next = new URLSearchParams(searchParams);
    CALLBACK_PARAMS.forEach((key) => next.delete(key));
    return next;
};

export const normalizeOAuthReason = (reason) =>
    PLUGIN_OAUTH_REASONS.includes(reason) ? reason : "unknown";

// States are one-time: remember them across StrictMode re-runs / remounts.
const handledStates = new Set();

/**
 * Completes the callback exactly once per state. `onComplete` receives
 * `{ ok, pluginKey, reason }` (reason normalized; request failures -> unknown).
 */
export const usePluginOAuthCallback = ({
    searchParams,
    setSearchParams,
    onComplete,
}) => {
    const onCompleteRef = useRef(onComplete);
    const mountedRef = useRef(false);
    const channelRef = useRef(null);

    useEffect(() => {
        onCompleteRef.current = onComplete;
    }, [onComplete]);

    useEffect(() => {
        mountedRef.current = true;
        if (typeof BroadcastChannel === "function") {
            const channel = new BroadcastChannel(PLUGIN_OAUTH_CHANNEL);
            channel.onmessage = (event) => {
                const payload = event?.data;
                if (payload?.type !== "completed" || !mountedRef.current) {
                    return;
                }
                onCompleteRef.current?.({
                    ok: Boolean(payload.ok),
                    pluginKey: payload.pluginKey || null,
                    reason: payload.ok
                        ? null
                        : normalizeOAuthReason(payload.reason),
                });
            };
            channelRef.current = channel;
        }
        return () => {
            mountedRef.current = false;
            channelRef.current?.close();
            channelRef.current = null;
        };
    }, []);

    useEffect(() => {
        const callback = parsePluginOAuthCallback(searchParams);
        if (!callback || handledStates.has(callback.state)) return;
        handledStates.add(callback.state);
        // Strip first so a refresh can never replay the one-time state.
        setSearchParams(clearPluginOAuthParams(searchParams), {
            replace: true,
        });
        const { state, code, error } = callback;
        const finish = (result) => {
            try {
                channelRef.current?.postMessage({
                    type: "completed",
                    ...result,
                });
            } catch {
                // Ignore BroadcastChannel errors in restricted contexts.
            }
            if (mountedRef.current) onCompleteRef.current?.(result);
        };
        const complete = async () => {
            try {
                const data = await agentPluginService.completePluginOAuth({
                    state,
                    ...(code ? { code } : {}),
                    ...(error ? { error } : {}),
                });
                finish({
                    ok: Boolean(data?.ok),
                    pluginKey: data?.pluginKey || null,
                    reason: data?.ok
                        ? null
                        : normalizeOAuthReason(data?.reason),
                });
            } catch {
                finish({ ok: false, pluginKey: null, reason: "unknown" });
            }
        };
        complete();
    }, [searchParams, setSearchParams]);
};
