import { useMemo, useState } from "react";
import PropTypes from "prop-types";

const TONES = ["alabaster", "mist", "linen", "pearl", "sage"];

function hashString(input) {
    let h = 2166136261;
    const text = String(input || "dinqor");
    for (let i = 0; i < text.length; i += 1) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function extractMonogram(rawTitle) {
    const clean = String(rawTitle || "D")
        .replace(/[^\p{L}\p{N}\s]+/gu, " ")
        .trim();
    if (!clean) return { single: "D", compact: "DQ" };

    const chars = [...clean.replace(/\s+/g, "")];
    const first = chars[0] || "D";
    const isAscii = /^[A-Za-z0-9]$/.test(first);

    if (isAscii) {
        const words = clean.split(/\s+/).filter(Boolean);
        const pair =
            words.length >= 2
                ? `${words[0][0]}${words[1][0]}`.toUpperCase()
                : clean.slice(0, 2).toUpperCase();
        return {
            single: first.toUpperCase(),
            compact: pair,
        };
    }

    return {
        single: first,
        compact: first,
    };
}

function CoverPattern({ patternIndex }) {
    switch (patternIndex) {
        case 0:
            // Concentric meridian arcs
            return (
                <svg
                    aria-hidden="true"
                    viewBox="0 0 320 180"
                    fill="none"
                    preserveAspectRatio="xMidYMid slice"
                    className="pointer-events-none absolute inset-0 h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                >
                    <circle
                        cx="268"
                        cy="158"
                        r="74"
                        stroke="var(--ec-line)"
                        strokeWidth="0.9"
                    />
                    <circle
                        cx="268"
                        cy="158"
                        r="116"
                        stroke="var(--ec-line-soft)"
                        strokeWidth="0.9"
                    />
                    <circle
                        cx="268"
                        cy="158"
                        r="164"
                        stroke="var(--ec-line)"
                        strokeWidth="0.8"
                        strokeDasharray="2 5"
                    />
                    <line
                        x1="28"
                        y1="146"
                        x2="292"
                        y2="146"
                        stroke="var(--ec-line-soft)"
                        strokeWidth="0.8"
                    />
                    <circle cx="195" cy="146" r="2.2" fill="var(--ec-dot)" />
                </svg>
            );
        case 1:
            // Architectural Swiss grid
            return (
                <svg
                    aria-hidden="true"
                    viewBox="0 0 320 180"
                    fill="none"
                    preserveAspectRatio="xMidYMid slice"
                    className="pointer-events-none absolute inset-0 h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                >
                    <line
                        x1="88"
                        y1="0"
                        x2="88"
                        y2="180"
                        stroke="var(--ec-line-soft)"
                        strokeWidth="0.8"
                    />
                    <line
                        x1="232"
                        y1="0"
                        x2="232"
                        y2="180"
                        stroke="var(--ec-line-soft)"
                        strokeWidth="0.8"
                    />
                    <line
                        x1="0"
                        y1="62"
                        x2="320"
                        y2="62"
                        stroke="var(--ec-line-soft)"
                        strokeWidth="0.8"
                    />
                    <line
                        x1="0"
                        y1="126"
                        x2="320"
                        y2="126"
                        stroke="var(--ec-line-soft)"
                        strokeWidth="0.8"
                    />
                    <rect
                        x="88"
                        y="62"
                        width="144"
                        height="64"
                        stroke="var(--ec-line)"
                        strokeWidth="0.85"
                    />
                    <path
                        d="M84 62 H92 M88 58 V66 M228 126 H236 M232 122 V130"
                        stroke="var(--ec-dot)"
                        strokeWidth="0.9"
                    />
                </svg>
            );
        case 2:
            // Soft silk horizon strata
            return (
                <svg
                    aria-hidden="true"
                    viewBox="0 0 320 180"
                    fill="none"
                    preserveAspectRatio="xMidYMid slice"
                    className="pointer-events-none absolute inset-0 h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                >
                    <path
                        d="M-10 128 C74 102, 166 154, 330 112"
                        stroke="var(--ec-line)"
                        strokeWidth="0.9"
                    />
                    <path
                        d="M-10 144 C82 118, 174 166, 330 126"
                        stroke="var(--ec-line-soft)"
                        strokeWidth="0.85"
                    />
                    <path
                        d="M-10 160 C90 134, 182 178, 330 142"
                        stroke="var(--ec-line-soft)"
                        strokeWidth="0.8"
                    />
                    <circle
                        cx="248"
                        cy="54"
                        r="26"
                        stroke="var(--ec-line)"
                        strokeWidth="0.8"
                    />
                    <circle cx="248" cy="54" r="2" fill="var(--ec-dot)" />
                </svg>
            );
        case 3:
            // Off-axis orbital compass
            return (
                <svg
                    aria-hidden="true"
                    viewBox="0 0 320 180"
                    fill="none"
                    preserveAspectRatio="xMidYMid slice"
                    className="pointer-events-none absolute inset-0 h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                >
                    <ellipse
                        cx="160"
                        cy="90"
                        rx="112"
                        ry="52"
                        transform="rotate(-12 160 90)"
                        stroke="var(--ec-line)"
                        strokeWidth="0.85"
                    />
                    <circle
                        cx="160"
                        cy="90"
                        r="56"
                        stroke="var(--ec-line-soft)"
                        strokeWidth="0.85"
                    />
                    <line
                        x1="28"
                        y1="90"
                        x2="292"
                        y2="90"
                        stroke="var(--ec-line-soft)"
                        strokeWidth="0.75"
                    />
                    <circle cx="216" cy="90" r="2.2" fill="var(--ec-dot)" />
                </svg>
            );
        default:
            // Minimalist diagonal light planes
            return (
                <svg
                    aria-hidden="true"
                    viewBox="0 0 320 180"
                    fill="none"
                    preserveAspectRatio="xMidYMid slice"
                    className="pointer-events-none absolute inset-0 h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                >
                    <line
                        x1="36"
                        y1="180"
                        x2="216"
                        y2="0"
                        stroke="var(--ec-line)"
                        strokeWidth="0.85"
                    />
                    <line
                        x1="108"
                        y1="180"
                        x2="288"
                        y2="0"
                        stroke="var(--ec-line-soft)"
                        strokeWidth="0.85"
                    />
                    <line
                        x1="176"
                        y1="180"
                        x2="332"
                        y2="24"
                        stroke="var(--ec-line-soft)"
                        strokeWidth="0.8"
                    />
                    <circle
                        cx="160"
                        cy="90"
                        r="42"
                        stroke="var(--ec-line)"
                        strokeWidth="0.8"
                        strokeDasharray="2 4"
                    />
                    <circle cx="190" cy="60" r="2.1" fill="var(--ec-dot)" />
                </svg>
            );
    }
}

CoverPattern.propTypes = {
    patternIndex: PropTypes.number.isRequired,
};

/**
 * Displays a real article/plan cover image when available, or renders a serene,
 * quiet-luxury mineral-paper architectural cover that harmonizes with the platform UI.
 */
const EditorialCover = ({
    coverImage,
    title,
    seed,
    variant = "card",
    badge,
    className = "",
}) => {
    const [failedSrc, setFailedSrc] = useState(null);

    const design = useMemo(() => {
        const hash = hashString(`${seed ?? ""}:${title ?? ""}`);
        const tone = TONES[hash % TONES.length];
        const patternIndex = (hash >>> 3) % 5;
        const issueIndex = String(((hash >>> 6) % 99) + 1).padStart(2, "0");
        const monogram = extractMonogram(title);

        return {
            tone,
            patternIndex,
            issueIndex,
            monogram,
        };
    }, [seed, title]);

    const showImage = Boolean(coverImage) && failedSrc !== coverImage;

    if (variant === "thumb") {
        return (
            <div
                data-tone={showImage ? undefined : design.tone}
                className={`relative h-10 w-14 shrink-0 overflow-hidden rounded-lg border border-border-subtle ${
                    showImage ? "bg-surface" : "editorial-cover-surface"
                } ${className}`}
            >
                {showImage ? (
                    <img
                        src={coverImage}
                        alt=""
                        loading="lazy"
                        onError={() => setFailedSrc(coverImage)}
                        className="h-full w-full object-cover"
                    />
                ) : (
                    <div className="relative flex h-full w-full items-center justify-center overflow-hidden select-none">
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 56 40"
                            fill="none"
                            className="pointer-events-none absolute inset-0 h-full w-full"
                        >
                            <circle
                                cx="48"
                                cy="36"
                                r="22"
                                stroke="var(--ec-line)"
                                strokeWidth="0.8"
                            />
                            <circle
                                cx="48"
                                cy="36"
                                r="34"
                                stroke="var(--ec-line-soft)"
                                strokeWidth="0.7"
                            />
                        </svg>
                        <span
                            className="relative z-10 text-micro font-medium tracking-wider"
                            style={{ color: "var(--ec-ink)" }}
                        >
                            {design.monogram.compact}
                        </span>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div
            data-tone={showImage ? undefined : design.tone}
            className={`relative aspect-[16/9] w-full overflow-hidden border-b border-border-subtle ${
                showImage ? "bg-surface" : "editorial-cover-surface"
            } ${className}`}
        >
            {showImage ? (
                <img
                    src={coverImage}
                    alt={title || ""}
                    loading="lazy"
                    onError={() => setFailedSrc(coverImage)}
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
            ) : (
                <div className="relative flex h-full w-full flex-col justify-between overflow-hidden p-4 select-none">
                    <CoverPattern patternIndex={design.patternIndex} />

                    {/* Top metadata row: quiet index mark + frosted category pill */}
                    <div className="relative z-10 flex items-center justify-between gap-2">
                        <span
                            className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.18em]"
                            style={{ color: "var(--ec-muted)" }}
                        >
                            <span
                                aria-hidden="true"
                                className="h-px w-4"
                                style={{ backgroundColor: "var(--ec-dot)" }}
                            />
                            {design.issueIndex}
                        </span>
                        {badge ? (
                            <span
                                className="rounded-full border px-2.5 py-0.5 text-[10px] font-medium tracking-wide backdrop-blur-sm"
                                style={{
                                    color: "var(--ec-pill-ink)",
                                    backgroundColor: "var(--ec-pill-bg)",
                                    borderColor: "var(--ec-pill-border)",
                                }}
                            >
                                {badge}
                            </span>
                        ) : null}
                    </div>

                    {/* Centered frosted monogram seal */}
                    <div className="relative z-10 my-auto flex items-center justify-center">
                        <div
                            className="flex h-11 w-11 items-center justify-center rounded-2xl border backdrop-blur-md transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                            style={{
                                backgroundColor: "var(--ec-seal-bg)",
                                borderColor: "var(--ec-seal-border)",
                                boxShadow: "var(--ec-seal-shadow)",
                            }}
                        >
                            <span
                                className="text-[15px] font-medium tracking-wide"
                                style={{ color: "var(--ec-ink)" }}
                            >
                                {design.monogram.single}
                            </span>
                        </div>
                    </div>

                    {/* Bottom whisper hairline spacer for vertical balance */}
                    <div
                        aria-hidden="true"
                        className="relative z-10 flex items-center justify-between"
                    >
                        <span
                            className="h-1 w-1 rounded-full"
                            style={{ backgroundColor: "var(--ec-dot)" }}
                        />
                        <span
                            className="h-px w-8"
                            style={{ backgroundColor: "var(--ec-line)" }}
                        />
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
