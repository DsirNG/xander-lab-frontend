import { delete as deleteRequest, get, post, put } from "@api";

const CSDN_AUTH = "/api/publishing/csdn/authorization";
const JUEJIN_AUTH = "/api/publishing/juejin/authorization";

/** Creates the same short-lived local-browser authorization flow for any registered platform. */
export const createPlatformConnectionService = (platform) => {
    const authorizationPath = `/api/publishing/${encodeURIComponent(platform)}/authorization`;
    return {
        ...(platform === "wechat_mp"
            ? {
                  testConnection: () =>
                      post(
                          `/api/publishing/${encodeURIComponent(platform)}/connection/test`,
                          undefined,
                          { _silent: true, dedupe: false },
                      ),
                  refreshConnection: async () => {
                      const endpoint = `/api/publishing/${encodeURIComponent(platform)}/connection/test`;
                      try {
                          await post(endpoint, undefined, {
                              _silent: true,
                              dedupe: false,
                          });
                      } catch (error) {
                          // Older bindings may not have a saved profile yet; still ask the extension to read it.
                          if (
                              error?.response?.status !== 404 &&
                              error?.code !== 404
                          )
                              throw error;
                      }
                      const accountProfile = await readWechatAccountProfile();
                      return post(
                          endpoint,
                          { accountProfile },
                          { _silent: true, dedupe: false },
                      );
                  },
              }
            : {}),
        startExtensionAuthorization: () =>
            post(`${authorizationPath}/start`, undefined, {
                _sensitive: true,
                dedupe: false,
            }),
        cancelExtensionAuthorization: (taskId) =>
            post(
                `${authorizationPath}/extension/${taskId}/cancel`,
                undefined,
                { _silent: true },
            ),
        getAuthorizationStatus: () =>
            get(`${authorizationPath}/status`, undefined, {
                _silent: true,
                dedupe: false,
            }),
        disconnect: () => deleteRequest(authorizationPath),
    };
};

/** Loads all connection states in one authenticated request when the settings panel opens. */
export const getPlatformConnectionStatuses = () =>
    get("/api/platform-connections", undefined, {
        _silent: true,
        dedupe: false,
    });

export const csdnService = {
    testConnection: () =>
        post("/api/publishing/csdn/connection/test", undefined, {
            _silent: true,
            dedupe: false,
        }),
    startAuthorization: () => post(`${CSDN_AUTH}/start`),
    startExtensionAuthorization: () =>
        post(`${CSDN_AUTH}/start`, undefined, {
            _sensitive: true,
            dedupe: false,
        }),
    cancelExtensionAuthorization: (taskId) =>
        post(`${CSDN_AUTH}/extension/${taskId}/cancel`, undefined, {
            _silent: true,
        }),
    getAuthorizationStatus: () =>
        get(`${CSDN_AUTH}/status`, undefined, { _silent: true, dedupe: false }),
    cancelAuthorization: () =>
        post(`${CSDN_AUTH}/cancel`, undefined, {
            _silent: true,
            dedupe: false,
        }),
    disconnect: () => deleteRequest(CSDN_AUTH),
};

export const juejinService = {
    testConnection: () =>
        post("/api/publishing/juejin/connection/test", undefined, {
            _silent: true,
            dedupe: false,
        }),
    startAuthorization: () => post(`${JUEJIN_AUTH}/start`),
    startExtensionAuthorization: () =>
        post(`${JUEJIN_AUTH}/start`, undefined, {
            _sensitive: true,
            dedupe: false,
        }),
    cancelExtensionAuthorization: (taskId) =>
        post(`${JUEJIN_AUTH}/extension/${taskId}/cancel`, undefined, {
            _silent: true,
        }),
    getAuthorizationStatus: () =>
        get(`${JUEJIN_AUTH}/status`, undefined, {
            _silent: true,
            dedupe: false,
        }),
    cancelAuthorization: () =>
        post(`${JUEJIN_AUTH}/cancel`, undefined, {
            _silent: true,
            dedupe: false,
        }),
    disconnect: () => deleteRequest(JUEJIN_AUTH),
    syncCatalog: () => post("/api/publishing/juejin/catalog/sync"),
};

export const wechatMpService = {
    getConfig: () =>
        get("/api/publishing/wechat_mp/config", undefined, {
            _silent: true,
            dedupe: false,
        }),
    saveConfig: (payload) =>
        put("/api/publishing/wechat_mp/config", payload, {
            _silent: true,
            dedupe: false,
        }),
    testConnection: () =>
        post("/api/publishing/wechat_mp/connection/test", undefined, {
            _silent: true,
            dedupe: false,
        }),
    getAuthorizationStatus: () =>
        get("/api/publishing/wechat_mp/authorization/status", undefined, {
            _silent: true,
            dedupe: false,
        }),
    disconnect: () => deleteRequest("/api/publishing/wechat_mp/authorization"),
};

const CONNECTOR_CHANNEL = "dinqorai-platform-connector";

const escapeHtml = (value = "") =>
    String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

/** Lightweight Markdown-to-HTML conversion for local creator platforms expecting HTML input. */
export const markdownToBasicHtml = (markdown = "") => {
    if (!markdown) return "";
    const blocks = String(markdown).replace(/\r\n/g, "\n").split(/\n{2,}/);
    return blocks
        .map((block) => {
            const trimmed = block.trim();
            if (!trimmed) return "";
            if (trimmed.startsWith("```")) {
                const lines = trimmed.split("\n");
                const code = lines
                    .slice(1, lines.at(-1)?.startsWith("```") ? -1 : undefined)
                    .join("\n");
                return `<pre><code>${escapeHtml(code)}</code></pre>`;
            }
            const heading = trimmed.match(/^(#{1,4})\s+(.+)$/);
            if (heading) {
                const level = heading[1].length;
                return `<h${level}>${escapeHtml(heading[2])}</h${level}>`;
            }
            const inline = escapeHtml(trimmed)
                .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
                .replace(/`([^`]+)`/g, "<code>$1</code>")
                .replace(
                    /!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g,
                    '<img src="$2" alt="$1" />',
                )
                .replace(
                    /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
                    '<a href="$2">$1</a>',
                )
                .replace(/\n/g, "<br />");
            return `<p>${inline}</p>`;
        })
        .filter(Boolean)
        .join("\n");
};

/** Probes extension availability, version, and local-sync support. */
export const getPlatformConnectorInfo = () =>
    requestConnector({ type: "PING" })
        .then((reply) => ({
            available: reply?.available === true,
            version: reply?.version || null,
            localSyncSupported: reply?.localSyncSupported === true,
        }))
        .catch(() => ({
            available: false,
            version: null,
            localSyncSupported: false,
        }));

/** Checks whether the installed browser extension injected its page bridge. */
export const isPlatformConnectorAvailable = () =>
    getPlatformConnectorInfo().then((info) => info.available);

/** Probes local browser login states across high-risk platforms without sending cookies to servers. */
export const checkLocalPlatformAuthStatuses = async (
    platforms,
    { forceRefresh = false } = {},
) => {
    const reply = await requestConnector({
        type: "CHECK_LOCAL_AUTH",
        platforms,
        forceRefresh,
    });
    return reply?.platforms || {};
};

/** Opens the target platform's creator/login page directly in a new local browser tab. */
export const openLocalPlatformLogin = (platform) =>
    requestConnector({ type: "OPEN_LOCAL_LOGIN", platform });

/** Dispatches an article to the browser extension for local-browser draft push or creator staging. */
export const syncArticleViaLocalConnector = (
    platform,
    article,
    { mode = "draft" } = {},
) => {
    const markdown = article?.markdown ?? article?.content ?? "";
    const html = article?.html || markdownToBasicHtml(markdown);
    return requestConnector({
        type: "LOCAL_SYNC_ARTICLE",
        platform,
        mode,
        article: {
            title: article?.title || "",
            markdown,
            html,
            summary: article?.summary || "",
        },
    });
};

/** Reads the visible account name and avatar through the extension without exposing platform cookies to the page. */
export const readWechatAccountProfile = async () => {
    const reply = await requestConnector({ type: "READ_PROFILE" });
    const nickname =
        typeof reply?.profile?.nickname === "string"
            ? reply.profile.nickname.trim()
            : "";
    if (!nickname || nickname.length > 200)
        throw new Error("WECHAT_PROFILE_NOT_FOUND");
    const avatarUrl =
        typeof reply.profile.avatarUrl === "string"
            ? reply.profile.avatarUrl
            : null;
    return { nickname, avatarUrl };
};

/** Sends a one-use, short-lived authorization grant to the extension without exposing platform cookies to the page. */
export const startPlatformConnectorAuthorization = async (
    platform,
    authorization,
) =>
    requestConnector({
        type: "START",
        platform,
        taskId: authorization.taskId,
        transferToken: authorization.transferToken,
    });

/** Asks the extension to close its platform tab and discards the matching server-side grant. */
export const cancelPlatformConnectorAuthorization = async (taskId, service) => {
    if (!taskId) return;
    requestConnector({ type: "CANCEL", taskId }).catch(() => {});
    await service.cancelExtensionAuthorization(taskId);
};

/** Creates a Workers grant and hands it to the installed extension. */
export const beginPlatformConnectorAuthorization = async (platform, service) => {
    if (!(await isPlatformConnectorAvailable())) {
        throw new Error("CONNECTOR_NOT_INSTALLED");
    }
    const task = await service.startExtensionAuthorization();
    try {
        await startPlatformConnectorAuthorization(platform, task);
        return task;
    } catch (error) {
        await cancelPlatformConnectorAuthorization(task.taskId, service).catch(
            () => {},
        );
        throw error;
    }
};

function requestConnector(payload) {
    const requestId = window.crypto.randomUUID();
    const timeoutMs =
        payload.type === "READ_PROFILE" ||
        payload.type === "LOCAL_SYNC_ARTICLE"
            ? 30000
            : payload.type === "START" || payload.type === "CHECK_LOCAL_AUTH"
              ? 12000
              : payload.type === "PING"
                ? 600
                : 2500;
    const expectedReplies = new Set([
        "PONG",
        "START_RESULT",
        "PROFILE_RESULT",
        "LOCAL_AUTH_RESULT",
        "OPEN_LOCAL_LOGIN_RESULT",
        "LOCAL_SYNC_RESULT",
    ]);
    return new Promise((resolve, reject) => {
        const timeout = window.setTimeout(() => {
            window.removeEventListener("message", onMessage);
            reject(new Error("Browser connector is not available"));
        }, timeoutMs);
        const onMessage = (event) => {
            if (
                event.source !== window ||
                event.origin !== window.location.origin ||
                event.data?.channel !== CONNECTOR_CHANNEL ||
                event.data.requestId !== requestId
            )
                return;
            if (!expectedReplies.has(event.data.type)) return;
            window.clearTimeout(timeout);
            window.removeEventListener("message", onMessage);
            if (event.data.type === "PONG") {
                resolve({
                    available: event.data.available === true,
                    version: event.data.version || null,
                    localSyncSupported: event.data.localSyncSupported === true,
                });
            } else if (event.data.type === "PROFILE_RESULT" && event.data.ok) {
                resolve({ profile: event.data.profile });
            } else if (event.data.type === "PROFILE_RESULT") {
                reject(
                    new Error(
                        event.data.errorCode || "WECHAT_PROFILE_NOT_FOUND",
                    ),
                );
            } else if (event.data.type === "LOCAL_AUTH_RESULT") {
                if (event.data.ok)
                    resolve({ platforms: event.data.platforms || {} });
                else reject(new Error("LOCAL_AUTH_CHECK_FAILED"));
            } else if (event.data.type === "OPEN_LOCAL_LOGIN_RESULT") {
                if (event.data.ok) resolve({ ok: true });
                else reject(new Error("OPEN_LOCAL_LOGIN_FAILED"));
            } else if (event.data.type === "LOCAL_SYNC_RESULT") {
                if (event.data.ok) {
                    resolve({
                        ok: true,
                        platform: event.data.platform,
                        deliveryMode:
                            event.data.deliveryMode || "editor_assisted",
                        url: event.data.url || null,
                    });
                } else {
                    const err = new Error(
                        event.data.errorCode || "LOCAL_SYNC_FAILED",
                    );
                    err.code = event.data.errorCode || "LOCAL_SYNC_FAILED";
                    reject(err);
                }
            } else if (event.data.ok) {
                resolve({ ok: true });
            } else {
                reject(
                    new Error(
                        "Browser connector could not open the platform page",
                    ),
                );
            }
        };
        window.addEventListener("message", onMessage);
        window.postMessage(
            { channel: CONNECTOR_CHANNEL, ...payload, requestId },
            window.location.origin,
        );
    });
}

/** Blog publishing commands owned by the external-platform integration. */
export const syncBlogToCsdn = (postId, config) =>
    post(`/api/blog/posts/${postId}/sync/csdn`, undefined, config);
export const syncBlogToJuejin = (postId, config) =>
    post(`/api/blog/posts/${postId}/sync/juejin`, undefined, config);
export const syncBlogToWechatMp = (postId, config) =>
    post(`/api/blog/posts/${postId}/sync/wechat_mp`, undefined, config);
