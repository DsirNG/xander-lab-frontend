/** Pure helpers for the admin plugin OAuth settings page (settings owner: agent / runtime). */

export const PLUGIN_OAUTH_OWNER = "agent";
export const PLUGIN_OAUTH_SECTION = "runtime";

export const KEYS = {
    apiBase: "PLUGIN_OAUTH_PUBLIC_API_BASE",
    frontend: "PLUGIN_OAUTH_FRONTEND_URL",
    githubId: "GITHUB_OAUTH_CLIENT_ID",
    githubSecret: "GITHUB_OAUTH_CLIENT_SECRET",
    googleId: "GOOGLE_OAUTH_CLIENT_ID",
    googleSecret: "GOOGLE_OAUTH_CLIENT_SECRET",
    notionId: "NOTION_OAUTH_CLIENT_ID",
    notionSecret: "NOTION_OAUTH_CLIENT_SECRET",
};

export const URL_KEYS = [KEYS.apiBase, KEYS.frontend];
export const SECRET_KEYS = [
    KEYS.githubSecret,
    KEYS.googleSecret,
    KEYS.notionSecret,
];
export const ALL_KEYS = Object.values(KEYS);

/** Trim and drop trailing slashes. */
export const normalizeOrigin = (raw) =>
    String(raw ?? "")
        .trim()
        .replace(/\/+$/, "");

/** Empty is allowed (means "unset"). Otherwise https origin only (http for localhost), no path/query. */
export function isValidOrigin(raw) {
    const value = normalizeOrigin(raw);
    if (!value) return true;
    if (!/^https?:\/\/[^/?#\s]+$/i.test(value)) return false;
    try {
        const url = new URL(value);
        if (url.protocol === "https:") return true;
        return (
            url.protocol === "http:" &&
            ["localhost", "127.0.0.1"].includes(url.hostname)
        );
    } catch {
        return false;
    }
}

/** Callback URL for a provider, or "" when the base is empty/invalid. */
export function buildCallbackUrl(base, provider) {
    const origin = normalizeOrigin(base);
    if (!origin || !isValidOrigin(origin)) return "";
    // Notion's public OAuth connection registers a dedicated path; GitHub/Google use the shared auth path.
    if (provider === "notion") return `${origin}/api/oauth/notion/callback`;
    return `${origin}/api/auth/${provider}/callback`;
}

/** Suggested API origin from a configured axios base URL (absolute only). */
export function suggestApiOrigin(baseUrl) {
    try {
        const url = new URL(String(baseUrl ?? ""));
        return /^https?:$/.test(url.protocol) ? url.origin : "";
    } catch {
        return "";
    }
}

/** Index API fields by key. */
export const indexFields = (fields = []) =>
    Object.fromEntries(fields.map((field) => [field.key, field]));

/**
 * Build the generic runtime-settings payload from drafts.
 * - text/url: only when the normalised draft differs from the saved value; cleared -> reset.
 * - secret: only when a non-empty value was typed (blank never sent).
 */
export function buildPayload(data, drafts) {
    const byKey = indexFields(data?.fields);
    const values = {};
    const reset = [];
    for (const key of ALL_KEYS) {
        if (!Object.hasOwn(drafts, key)) continue;
        const field = byKey[key];
        if (SECRET_KEYS.includes(key)) {
            if (drafts[key]) values[key] = drafts[key];
            continue;
        }
        const next = URL_KEYS.includes(key)
            ? normalizeOrigin(drafts[key])
            : String(drafts[key]).trim();
        const saved = String(field?.value ?? "");
        if (next === saved) continue;
        if (next === "") reset.push(key);
        else values[key] = next;
    }
    return { revision: data?.revision, values, reset };
}

/** Provider status from SAVED settings. */
export function providerStatus(byKey, idKey, secretKey) {
    const missing = [];
    if (!String(byKey[idKey]?.value ?? "").trim()) missing.push("clientId");
    if (!byKey[secretKey]?.configured) missing.push("secret");
    if (!String(byKey[KEYS.apiBase]?.value ?? "").trim())
        missing.push("apiBase");
    if (!String(byKey[KEYS.frontend]?.value ?? "").trim())
        missing.push("frontend");
    const state =
        missing.length === 0
            ? "configured"
            : missing.length === 4
              ? "unconfigured"
              : "partial";
    return { state, missing };
}
