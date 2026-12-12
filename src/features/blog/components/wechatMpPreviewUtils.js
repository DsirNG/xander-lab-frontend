import React from "react";

export const MAX_WECHAT_INLINE_IMAGES = 15;
export const MAX_WECHAT_CONTENT_CHARS = 19_500;

const HEADING_NUMBER_PATTERN = /^\s*(\d{1,2})\s*[|｜、.:：-]\s*(.*)$/;

export function safeRemoteUrl(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    try {
        const url = new URL(value.trim());
        if (
            url.username ||
            url.password ||
            (url.protocol !== "https:" && url.protocol !== "http:")
        ) {
            return null;
        }
        const host = url.hostname.toLowerCase();
        const ipv6 =
            host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : "";
        if (
            host === "localhost" ||
            host.endsWith(".localhost") ||
            host.endsWith(".local") ||
            host.endsWith(".internal") ||
            (ipv6 &&
                (ipv6 === "::" ||
                    ipv6 === "::1" ||
                    /^f[cd]/.test(ipv6) ||
                    /^fe[89ab]/.test(ipv6) ||
                    ipv6.startsWith("::ffff:")))
        ) {
            return null;
        }
        const octets = host.split(".").map(Number);
        if (
            octets.length === 4 &&
            octets.every(
                (part) => Number.isInteger(part) && part >= 0 && part <= 255,
            )
        ) {
            const [a, b] = octets;
            if (
                a === 0 ||
                a === 10 ||
                a === 127 ||
                a >= 224 ||
                (a === 169 && b === 254) ||
                (a === 172 && b >= 16 && b <= 31) ||
                (a === 192 && b === 168)
            ) {
                return null;
            }
        }
        return url.href;
    } catch {
        return null;
    }
}

export function isWechatMpHost(url) {
    try {
        return new URL(url).hostname === "mp.weixin.qq.com";
    } catch {
        return false;
    }
}

function stripCodeBlocks(markdown) {
    return markdown
        .replace(/```[\s\S]*?```/g, "")
        .replace(/~~~[\s\S]*?~~~/g, "")
        .replace(/`[^`\n]+`/g, "");
}

function mapH2Lines(markdown) {
    const lineToIndex = new Map();
    const lines = markdown.split(/\r?\n/);
    let inFence = false;
    let fenceMarker = "";
    let count = 0;

    lines.forEach((line, idx) => {
        const trimmed = line.trimStart();
        const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/);
        if (fenceMatch) {
            if (!inFence) {
                inFence = true;
                fenceMarker = fenceMatch[1][0];
            } else if (trimmed.startsWith(fenceMarker.repeat(3))) {
                inFence = false;
                fenceMarker = "";
            }
            return;
        }
        if (!inFence && /^##(?:\s+|$)/.test(trimmed)) {
            count += 1;
            lineToIndex.set(idx + 1, count);
        }
    });

    return lineToIndex;
}

/**
 * Extracts footnote references, H2 line indices, and WeChat draft limit stats from Markdown.
 */
export function extractWechatPreviewMeta(markdown) {
    const source = typeof markdown === "string" ? markdown : "";
    const cleaned = stripCodeBlocks(source);
    const references = [];
    const referenceIndex = new Map();
    const images = new Set();

    const imagePattern = /!\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g;
    for (const match of cleaned.matchAll(imagePattern)) {
        const safe = safeRemoteUrl(match[1]);
        if (safe) images.add(safe);
    }

    const htmlImagePattern = /<img\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi;
    for (const match of cleaned.matchAll(htmlImagePattern)) {
        const safe = safeRemoteUrl(match[1] || match[2] || "");
        if (safe) images.add(safe);
    }

    const registerRef = (rawLabel, rawHref) => {
        const safe = safeRemoteUrl(rawHref);
        if (!safe || isWechatMpHost(safe)) return;
        if (!referenceIndex.has(safe)) {
            const idx = references.length + 1;
            referenceIndex.set(safe, idx);
            references.push({ label: rawLabel || safe, href: safe });
        }
    };

    const linkPattern =
        /(?<!!)\[([^\]]+)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g;
    for (const match of cleaned.matchAll(linkPattern)) {
        const rawLabel = match[1].replace(/[*_~`]/g, "").trim();
        registerRef(rawLabel, match[2]);
    }

    const htmlLinkPattern =
        /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi;
    for (const match of cleaned.matchAll(htmlLinkPattern)) {
        const rawLabel = (match[3] || "").replace(/<[^>]+>/g, "").trim();
        registerRef(rawLabel, match[1] || match[2] || "");
    }

    return {
        references,
        referenceIndex,
        h2LineToIndex: mapH2Lines(source),
        imageCount: images.size,
        contentLength: source.length,
    };
}

export function extractNumberedHeading(children, fallbackIndex) {
    const childArray = React.Children.toArray(children);
    const first = childArray[0];
    if (typeof first === "string") {
        const match = first.match(HEADING_NUMBER_PATTERN);
        if (match) {
            const badge = match[1].padStart(2, "0");
            const rest = match[2];
            const nextChildren = rest
                ? [rest, ...childArray.slice(1)]
                : childArray.slice(1);
            return { badge, content: nextChildren };
        }
    }
    return {
        badge: String(fallbackIndex).padStart(2, "0"),
        content: children,
    };
}

export function extractPlainCodeText(node) {
    if (typeof node === "string") return node;
    if (Array.isArray(node)) return node.map(extractPlainCodeText).join("");
    if (React.isValidElement(node)) {
        return extractPlainCodeText(node.props?.children);
    }
    return "";
}
