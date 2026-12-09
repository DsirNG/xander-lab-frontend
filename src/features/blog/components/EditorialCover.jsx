import { useMemo, useState } from "react";
import PropTypes from "prop-types";

const PALETTES = [
    {
        bg: "linear-gradient(135deg, #f5f0e8 0%, #e7dcc8 100%)",
        ink: "#1f1b16",
        muted: "rgba(31, 27, 22, 0.56)",
        ghost: "rgba(31, 27, 22, 0.08)",
        accent: "#b45309",
    },
    {
        bg: "linear-gradient(135deg, #eef2f7 0%, #dce4f0 100%)",
        ink: "#162032",
        muted: "rgba(22, 32, 50, 0.58)",
        ghost: "rgba(22, 32, 50, 0.08)",
        accent: "#2563eb",
    },
    {
        bg: "linear-gradient(135deg, #edf5f0 0%, #d6e7dd 100%)",
        ink: "#142920",
        muted: "rgba(20, 41, 32, 0.58)",
        ghost: "rgba(20, 41, 32, 0.08)",
        accent: "#059669",
    },
    {
        bg: "linear-gradient(135deg, #f7eff2 0%, #ebd9e1 100%)",
        ink: "#2d1822",
        muted: "rgba(45, 24, 34, 0.56)",
        ghost: "rgba(45, 24, 34, 0.08)",
        accent: "#be185d",
    },
    {
        bg: "linear-gradient(135deg, #1c1f26 0%, #2c313d 100%)",
        ink: "#f4f4f5",
        muted: "rgba(244, 244, 245, 0.62)",
        ghost: "rgba(255, 255, 255, 0.07)",
        accent: "#a1a1aa",
    },
    {
        bg: "linear-gradient(135deg, #f1effa 0%, #e0daf3 100%)",
        ink: "#211a36",
        muted: "rgba(33, 26, 54, 0.56)",
        ghost: "rgba(33, 26, 54, 0.08)",
        accent: "#6d28d9",
    },
];

function hashString(input) {
    let h = 2166136261;
    const text = String(input || "dinqor");
    for (let i = 0; i < text.length; i += 1) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function seededRandom(seed) {
    let state = seed || 1;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

function splitTitleTokens(rawTitle) {
    const clean = String(rawTitle || "DinQor")
        .replace(/\s+/g, " ")
        .trim();
    if (!clean) return ["DinQor"];

    const punctuated = clean
        .split(/[，。：！？|｜、,.;:!?]+/)
        .map((part) => part.trim())
        .filter(Boolean);

    if (punctuated.length >= 2) {
        return punctuated.slice(0, 4);
    }

    const words = clean.split(" ").filter(Boolean);
    if (words.length >= 3) {
        const mid = Math.ceil(words.length / 2);
        return [
            words.slice(0, Math.min(2, mid)).join(" "),
            words.slice(Math.min(2, mid), mid + 2).join(" "),
            words.slice(mid + 2).join(" "),
        ].filter(Boolean);
    }

    const chars = [...clean];
    if (chars.length <= 6) return [clean];
    const cut1 = Math.max(2, Math.min(5, Math.floor(chars.length * 0.35)));
    const cut2 = Math.max(cut1 + 2, Math.min(chars.length, Math.floor(chars.length * 0.72)));
    return [
        chars.slice(0, cut1).join(""),
        chars.slice(cut1, cut2).join(""),
        chars.slice(cut2).join(""),
    ].filter(Boolean);
}

/**
 * Displays a real article/plan cover image when available, or generates a deterministic
 * editorial typographic cover with varied font sizes, weights, and layout rhythm from the title.
 */
const EditorialCover = ({
    coverImage,
    title,
    seed,
    variant = "card",
    badge,
    className = "",
}) => {
    const [imgFailed, setImgFailed] = useState(false);

    const design = useMemo(() => {
        const hash = hashString(`${seed ?? ""}:${title ?? ""}`);
        const rand = seededRandom(hash);
        const palette = PALETTES[hash % PALETTES.length];
        const layout = hash % 3; // 0: staggered editorial, 1: swiss grid, 2: diagonal collage
        const tokens = splitTitleTokens(title);
        const leadChar = [...String(title || "D").trim()][0] || "D";
        const thumbChars = [...String(title || "DQ").trim()]
            .filter((ch) => !/\s/.test(ch))
            .slice(0, 2)
            .join("");

        const styledTokens = tokens.map((text, index) => {
            const isHero = index === (hash % tokens.length);
            const sizeClass = isHero
                ? "text-base sm:text-lg font-extrabold tracking-tight"
                : index === 0
                  ? "text-sm font-bold tracking-tight"
                  : "text-xs font-medium tracking-normal";
            const rotateDeg = Math.round((rand() - 0.5) * 6);
            const offsetX = Math.round((rand() - 0.5) * 14);
            const useAccent = isHero && rand() > 0.45;
            return {
                text,
                sizeClass,
                rotateDeg,
                offsetX,
                useAccent,
            };
        });

        return {
            palette,
            layout,
            leadChar,
            thumbChars,
            styledTokens,
            watermarkRotate: Math.round((rand() - 0.5) * 28),
        };
    }, [seed, title]);

    const showImage = Boolean(coverImage) && !imgFailed;

    if (variant === "thumb") {
        return (
            <div
                className={`relative h-10 w-14 shrink-0 overflow-hidden rounded-lg border border-border-subtle ${className}`}
                style={showImage ? undefined : { background: design.palette.bg }}
            >
                {showImage ? (
                    <img
                        src={coverImage}
                        alt=""
                        loading="lazy"
                        onError={() => setImgFailed(true)}
                        className="h-full w-full object-cover"
                    />
                ) : (
                    <div className="relative flex h-full w-full items-center justify-center overflow-hidden px-1 select-none">
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -right-1 -top-2 text-2xl font-black leading-none"
                            style={{
                                color: design.palette.ghost,
                                transform: `rotate(${design.watermarkRotate}deg)`,
                            }}
                        >
                            {design.leadChar}
                        </span>
                        <span
                            className="relative z-10 text-xs font-extrabold tracking-tight"
                            style={{ color: design.palette.ink }}
                        >
                            {design.thumbChars}
                        </span>
                        <span
                            aria-hidden="true"
                            className="absolute bottom-1 left-1.5 h-0.5 w-3 rounded-full"
                            style={{ backgroundColor: design.palette.accent }}
                        />
                    </div>
                )}
            </div>
        );
    }

    return (
        <div
            className={`relative aspect-[16/9] w-full overflow-hidden border-b border-border-subtle ${className}`}
            style={showImage ? undefined : { background: design.palette.bg }}
        >
            {showImage ? (
                <img
                    src={coverImage}
                    alt={title || ""}
                    loading="lazy"
                    onError={() => setImgFailed(true)}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
            ) : (
                <div className="relative flex h-full w-full flex-col justify-between overflow-hidden p-4 select-none">
                    {/* Oversized watermark glyph */}
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-5 -right-2 text-[92px] font-black leading-none"
                        style={{
                            color: design.palette.ghost,
                            transform: `rotate(${design.watermarkRotate}deg)`,
                        }}
                    >
                        {design.leadChar}
                    </span>

                    {/* Subtle editorial rule */}
                    <div className="relative z-10 flex items-center justify-between gap-2">
                        <span
                            className="h-1 w-7 rounded-full"
                            style={{ backgroundColor: design.palette.accent }}
                        />
                        {badge ? (
                            <span
                                className="rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide"
                                style={{
                                    color: design.palette.ink,
                                    backgroundColor: design.palette.ghost,
                                }}
                            >
                                {badge}
                            </span>
                        ) : null}
                    </div>

                    {/* Randomized typographic fragments */}
                    <div
                        className={`relative z-10 my-auto flex flex-col gap-1 py-1 ${
                            design.layout === 1
                                ? "items-start"
                                : design.layout === 2
                                  ? "items-center text-center"
                                  : "items-start"
                        }`}
                    >
                        {design.styledTokens.map((token, idx) => (
                            <span
                                key={`${token.text}-${idx}`}
                                className={`line-clamp-1 max-w-full leading-snug ${token.sizeClass}`}
                                style={{
                                    color: token.useAccent
                                        ? design.palette.accent
                                        : idx === 0
                                          ? design.palette.ink
                                          : design.palette.muted,
                                    transform:
                                        design.layout === 2
                                            ? `translateX(${token.offsetX}px) rotate(${token.rotateDeg}deg)`
                                            : `translateX(${Math.max(0, token.offsetX)}px)`,
                                }}
                            >
                                {token.text}
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

EditorialCover.propTypes = {
    coverImage: PropTypes.string,
    title: PropTypes.string,
    seed: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    variant: PropTypes.oneOf(["card", "thumb"]),
    badge: PropTypes.string,
    className: PropTypes.string,
};

export default EditorialCover;
