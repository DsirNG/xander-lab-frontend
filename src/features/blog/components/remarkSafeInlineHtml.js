const ALLOWED_TAGS = new Set([
    "section",
    "div",
    "p",
    "span",
    "strong",
    "em",
    "b",
    "i",
    "u",
    "s",
    "del",
    "mark",
    "blockquote",
    "br",
    "hr",
    "sup",
    "sub",
    "small",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "ul",
    "ol",
    "li",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "pre",
    "code",
    "img",
    "a",
]);

const VOID_TAGS = new Set(["br", "hr", "img"]);

const ALLOWED_CSS_PROPS = new Set([
    "color",
    "background",
    "background-color",
    "font-size",
    "font-weight",
    "font-style",
    "font-family",
    "line-height",
    "letter-spacing",
    "text-align",
    "text-decoration",
    "text-indent",
    "word-break",
    "white-space",
    "display",
    "margin",
    "margin-top",
    "margin-right",
    "margin-bottom",
    "margin-left",
    "padding",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
    "border",
    "border-top",
    "border-right",
    "border-bottom",
    "border-left",
    "border-color",
    "border-width",
    "border-style",
    "border-radius",
    "width",
    "max-width",
    "min-width",
    "height",
    "vertical-align",
    "box-sizing",
    "overflow-x",
    "list-style",
    "list-style-type",
    "border-collapse",
    "opacity",
]);

const ALLOWED_DISPLAY_VALUES = new Set([
    "block",
    "inline",
    "inline-block",
    "flex",
    "inline-flex",
    "table",
    "table-cell",
    "none",
]);

const UNSAFE_CSS_VALUE =
    /url\s*\(|expression\s*\(|javascript\s*:|vbscript\s*:|@import|behavior\s*:|-moz-binding|\/\*|\*\/|[<>\\]/i;

const TAG_TOKEN_PATTERN = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g;

function extractAttr(attrString, name) {
    if (!attrString) return "";
    const doubleQuoted = attrString.match(
        new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, "i"),
    );
    if (doubleQuoted) return doubleQuoted[1];
    const singleQuoted = attrString.match(
        new RegExp(`\\b${name}\\s*=\\s*'([^']*)'`, "i"),
    );
    if (singleQuoted) return singleQuoted[1];
    return "";
}

function safeRemoteImageUrl(raw) {
    if (!raw) return null;
    try {
        const url = new URL(raw.trim());
        if (url.protocol !== "https:" && url.protocol !== "http:") return null;
        if (url.username || url.password) return null;
        const host = url.hostname.toLowerCase();
        if (
            host === "localhost" ||
            host.endsWith(".localhost") ||
            host.endsWith(".local") ||
            host.endsWith(".internal")
        ) {
            return null;
        }
        return url.href;
    } catch {
        return null;
    }
}

export function sanitizeInlineStyleString(rawStyle) {
    if (!rawStyle) return "";
    const safe = [];
    for (const part of rawStyle.split(";")) {
        const colon = part.indexOf(":");
        if (colon <= 0) continue;
        const prop = part.slice(0, colon).trim().toLowerCase();
        const val = part.slice(colon + 1).trim();
        if (!prop || !val || !ALLOWED_CSS_PROPS.has(prop)) continue;
        if (UNSAFE_CSS_VALUE.test(val)) continue;
        if (prop === "display" && !ALLOWED_DISPLAY_VALUES.has(val.toLowerCase())) {
            continue;
        }
        const cleanVal = val.replaceAll('"', "'").replace(/[\r\n]+/g, " ").trim();
        if (cleanVal) safe.push(`${prop}:${cleanVal}`);
    }
    return safe.join(";");
}

function hasWechatOnlyAttr(attrString) {
    return /\bdata-wechat-only\b/i.test(attrString || "");
}

function makeElementNode(tag, rawAttrs, children = [], mode = "wechat") {
    const cleanStyle =
        mode === "web"
            ? ""
            : sanitizeInlineStyleString(extractAttr(rawAttrs, "style"));
    if (tag === "img") {
        const safeSrc = safeRemoteImageUrl(extractAttr(rawAttrs, "src"));
        if (!safeSrc) return null;
        const alt = extractAttr(rawAttrs, "alt").trim();
        const hProperties = {
            src: safeSrc,
            alt,
            ...(cleanStyle ? { style: cleanStyle } : {}),
        };
        return {
            type: "safeHtmlElement",
            data: { hName: "img", hProperties },
            children: [],
        };
    }
    if (tag === "a") {
        const safeHref = safeRemoteImageUrl(extractAttr(rawAttrs, "href"));
        if (!safeHref) {
            return {
                type: "safeHtmlElement",
                data: { hName: "span", hProperties: {} },
                children,
            };
        }
        return {
            type: "safeHtmlElement",
            data: {
                hName: "a",
                hProperties: {
                    href: safeHref,
                    ...(cleanStyle ? { style: cleanStyle } : {}),
                },
            },
            children,
        };
    }
    const hProperties = cleanStyle ? { style: cleanStyle } : {};
    return {
        type: "safeHtmlElement",
        data: { hName: tag, hProperties },
        children,
    };
}

function parseSingleTag(value) {
    const trimmed = String(value || "").trim();
    const match = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*?)\s*(\/?)>$/.exec(
        trimmed,
    );
    if (!match) return null;
    const tag = match[2].toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return null;
    return {
        tag,
        isClosing: match[1] === "/",
        isSelfClosing: match[4] === "/" || VOID_TAGS.has(tag),
        rawAttrs: match[3] || "",
    };
}

function parseHtmlBlockFragment(rawHtml, mode = "wechat") {
    const rootChildren = [];
    const stack = [{ tag: null, children: rootChildren, skip: false }];
    let lastIndex = 0;

    TAG_TOKEN_PATTERN.lastIndex = 0;
    let match;
    while ((match = TAG_TOKEN_PATTERN.exec(rawHtml)) !== null) {
        const top = stack[stack.length - 1];
        if (match.index > lastIndex && !top.skip) {
            const textChunk = rawHtml.slice(lastIndex, match.index);
            if (textChunk) {
                top.children.push({
                    type: "text",
                    value: textChunk,
                });
            }
        }
        lastIndex = match.index + match[0].length;

        const isClosing = match[1] === "/";
        const tag = match[2].toLowerCase();
        const rawAttrs = match[3] || "";
        const isSelfClosing =
            /\/\s*$/.test(rawAttrs) || VOID_TAGS.has(tag);

        if (!ALLOWED_TAGS.has(tag)) {
            if (!top.skip) {
                top.children.push({
                    type: "text",
                    value: match[0],
                });
            }
            continue;
        }

        if (isClosing) {
            if (VOID_TAGS.has(tag)) continue;
            for (let i = stack.length - 1; i >= 1; i -= 1) {
                if (stack[i].tag === tag) {
                    stack.length = i;
                    break;
                }
            }
            continue;
        }

        const shouldSkip =
            top.skip || (mode === "web" && hasWechatOnlyAttr(rawAttrs));
        if (shouldSkip) {
            if (!isSelfClosing) {
                stack.push({ tag, children: [], skip: true });
            }
            continue;
        }

        const element = makeElementNode(tag, rawAttrs, [], mode);
        if (!element) continue;
        top.children.push(element);
        if (!isSelfClosing) {
            stack.push({ tag, children: element.children, skip: false });
        }
    }

    const finalTop = stack[stack.length - 1];
    if (lastIndex < rawHtml.length && !finalTop.skip) {
        const trailing = rawHtml.slice(lastIndex);
        if (trailing) {
            finalTop.children.push({
                type: "text",
                value: trailing,
            });
        }
    }

    return rootChildren;
}

function transformChildren(children, mode = "wechat") {
    if (!Array.isArray(children) || !children.length) return children;
    const rootChildren = [];
    const stack = [{ tag: null, children: rootChildren, skip: false }];

    for (const child of children) {
        const top = stack[stack.length - 1];
        if (child?.type === "html" && typeof child.value === "string") {
            const single = parseSingleTag(child.value);
            if (single) {
                if (single.isClosing) {
                    if (!VOID_TAGS.has(single.tag)) {
                        for (let i = stack.length - 1; i >= 1; i -= 1) {
                            if (stack[i].tag === single.tag) {
                                stack.length = i;
                                break;
                            }
                        }
                    }
                    continue;
                }
                const shouldSkip =
                    top.skip ||
                    (mode === "web" && hasWechatOnlyAttr(single.rawAttrs));
                if (shouldSkip) {
                    if (!single.isSelfClosing) {
                        stack.push({
                            tag: single.tag,
                            children: [],
                            skip: true,
                        });
                    }
                    continue;
                }
                const element = makeElementNode(
                    single.tag,
                    single.rawAttrs,
                    [],
                    mode,
                );
                if (!element) continue;
                top.children.push(element);
                if (!single.isSelfClosing) {
                    stack.push({
                        tag: single.tag,
                        children: element.children,
                        skip: false,
                    });
                }
                continue;
            }

            // Block or multi-tag HTML snippet (e.g. <section style="...">...</section>)
            if (!top.skip) {
                const parsedNodes = parseHtmlBlockFragment(child.value, mode);
                top.children.push(...parsedNodes);
            }
            continue;
        }

        if (top.skip) {
            continue;
        }
        if (Array.isArray(child?.children)) {
            child.children = transformChildren(child.children, mode);
        }
        top.children.push(child);
    }

    return rootChildren;
}

/**
 * Remark plugin that safely converts whitelisted WeChat-compatible inline HTML tags
 * and inline styles into HAST elements without requiring dangerouslySetInnerHTML.
 *
 * Options:
 * - `mode: "wechat"` (default): preserves `data-wechat-only` blocks and safe inline styles.
 * - `mode: "web"`: hides `data-wechat-only` blocks and strips WeChat inline styles for clean web rendering.
 */
export default function remarkSafeInlineHtml(options = {}) {
    const mode = options?.mode === "web" ? "web" : "wechat";
    return (tree) => {
        if (Array.isArray(tree?.children)) {
            tree.children = transformChildren(tree.children, mode);
        }
    };
}
