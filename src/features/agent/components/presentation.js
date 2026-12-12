export const presentationTools = new Set(["create_presentation", "get_presentation", "revise_presentation_slide", "retry_presentation"]);
export const presentationActive = (status) => ["queued", "rendering", "uploading"].includes(status);
export function normalizePresentationId(value) {
    if (typeof value !== "string") return null;
    const raw = value.trim().toLowerCase();
    const normalized = raw.replaceAll("-", "");
    if (/^[a-f0-9]{32}$/.test(normalized)) return normalized;
    return raw.match(/([a-f0-9]{32})/)?.[1] || null;
}
export function presentationResult(raw) {
    let value = raw;
    for (let depth = 0; depth < 4; depth++) {
        if (!value || typeof value !== "object") return null;
        const id = normalizePresentationId(value.id);
        if (id && value.deck?.slides) return { ...value, id };
        value = value.result || value.data;
    }
    return null;
}
export function safePresentationUrl(value) {
    try {
        const url = new URL(value);
        return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
    } catch { return null; }
}
