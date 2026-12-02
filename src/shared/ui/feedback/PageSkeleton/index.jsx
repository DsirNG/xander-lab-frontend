import React from "react";
import PropTypes from "prop-types";

const BAR = "animate-pulse rounded-full bg-ink-muted/10";
const BLOCK = "animate-pulse rounded-xl bg-ink-muted/[0.07]";
const CARD = "rounded-card border border-border-subtle bg-surface/40 p-4";

const PageHeader = ({ hasAction = false }) => (
    <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
            <div className={`${BAR} h-4 w-36`} />
            <div className={`${BAR} h-2.5 w-56 opacity-70`} />
        </div>
        {hasAction ? <div className={`${BLOCK} h-8 w-24 rounded-full`} /> : null}
    </div>
);

const SkeletonCaption = ({ text }) =>
    text ? (
        <div className="mt-4 text-center text-caption text-ink-muted">
            {text}
        </div>
    ) : null;

/**
 * 克制、简洁的页面级骨架屏
 * 按页面布局结构提供对应的轻量骨架，避免整页空白 + 旋转圈。
 */
const PageSkeleton = ({
    variant = "default",
    compact = false,
    text = "",
    className = "",
}) => {
    const outer = compact
        ? `w-full min-w-0 py-2 ${className}`
        : `flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden bg-canvas px-4 py-6 sm:px-6 ${className}`;

    if (variant === "workspace") {
        return (
            <div
                className={`flex h-full min-h-screen w-full min-w-0 flex-col bg-canvas px-4 py-6 sm:px-8 ${className}`}
                aria-busy="true"
                aria-label="loading"
            >
                <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-between gap-8 py-4">
                    <div className="flex justify-center">
                        <div className={`${BAR} h-8 w-44 opacity-60`} />
                    </div>
                    <div className="space-y-6">
                        <div className="flex justify-end">
                            <div className="w-48 max-w-[65%] space-y-2 rounded-2xl bg-surface/70 px-4 py-3">
                                <div className={`${BAR} h-3 w-full`} />
                                <div className={`${BAR} h-3 w-2/3`} />
                            </div>
                        </div>
                        <div className="space-y-2.5">
                            <div className={`${BAR} h-3 w-[85%]`} />
                            <div className={`${BAR} h-3 w-[70%]`} />
                            <div className={`${BAR} h-3 w-[45%] opacity-70`} />
                        </div>
                    </div>
                    <div className="mx-auto w-full max-w-2xl">
                        <div
                            className={`${BLOCK} h-14 w-full rounded-2xl border border-border-subtle`}
                        />
                    </div>
                </div>
                <SkeletonCaption text={text} />
            </div>
        );
    }

    if (variant === "auth") {
        return (
            <div
                className={`flex min-h-screen w-full items-center justify-center bg-canvas px-4 ${className}`}
                aria-busy="true"
                aria-label="loading"
            >
                <div className="w-full max-w-sm space-y-5 rounded-panel border border-border-subtle bg-surface/50 p-6">
                    <div className="space-y-2">
                        <div className={`${BAR} h-5 w-32`} />
                        <div className={`${BAR} h-3 w-48 opacity-70`} />
                    </div>
                    <div className="space-y-3">
                        <div className={`${BLOCK} h-10 w-full`} />
                        <div className={`${BLOCK} h-10 w-full`} />
                    </div>
                    <div className={`${BLOCK} h-10 w-full rounded-full`} />
                    <SkeletonCaption text={text} />
                </div>
            </div>
        );
    }

    if (variant === "dashboard") {
        return (
            <div className={outer} aria-busy="true" aria-label="loading">
                <div className="mx-auto w-full max-w-6xl space-y-6">
                    <PageHeader hasAction />
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        {[0, 1, 2, 3].map((idx) => (
                            <div key={idx} className={`${CARD} space-y-2.5`}>
                                <div className={`${BAR} h-2.5 w-16 opacity-70`} />
                                <div className={`${BAR} h-5 w-24`} />
                            </div>
                        ))}
                    </div>
                    <div className={`${CARD} space-y-4 p-5`}>
                        <div className={`${BAR} h-3.5 w-28`} />
                        <div className={`${BLOCK} h-44 w-full`} />
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                        {[0, 1].map((idx) => (
                            <div
                                key={idx}
                                className={`${CARD} space-y-2.5 opacity-75`}
                            >
                                <div className={`${BAR} h-3 w-28`} />
                                <div className={`${BAR} h-2.5 w-3/4`} />
                                <div className={`${BAR} h-2.5 w-1/2`} />
                            </div>
                        ))}
                    </div>
                </div>
                <SkeletonCaption text={text} />
            </div>
        );
    }

    if (variant === "table") {
        const rows = [
            ["w-28", "w-44", "w-20", "w-16"],
            ["w-32", "w-52", "w-16", "w-14"],
            ["w-24", "w-40", "w-24", "w-16"],
            ["w-36", "w-48", "w-16", "w-12"],
            ["w-28", "w-36", "w-20", "w-14"],
        ];
        return (
            <div className={outer} aria-busy="true" aria-label="loading">
                <div className="mx-auto w-full max-w-6xl space-y-5">
                    {!compact ? <PageHeader hasAction /> : null}
                    <div className="overflow-hidden rounded-card border border-border-subtle bg-surface/40">
                        <div className="flex items-center gap-6 border-b border-border-subtle px-4 py-3">
                            <div className={`${BAR} h-2.5 w-20 opacity-60`} />
                            <div className={`${BAR} h-2.5 w-28 opacity-60`} />
                            <div className={`${BAR} h-2.5 w-16 opacity-60`} />
                            <div className={`${BAR} ml-auto h-2.5 w-12 opacity-60`} />
                        </div>
                        <div className="divide-y divide-border-subtle">
                            {rows.map((cols, idx) => (
                                <div
                                    key={idx}
                                    className={`flex items-center gap-6 px-4 py-3.5 ${
                                        idx >= 3 ? "opacity-60" : ""
                                    }`}
                                >
                                    <div className={`${BAR} h-3 ${cols[0]}`} />
                                    <div
                                        className={`${BAR} hidden h-3 sm:block ${cols[1]}`}
                                    />
                                    <div
                                        className={`${BAR} hidden h-3 md:block ${cols[2]}`}
                                    />
                                    <div
                                        className={`${BAR} ml-auto h-3 ${cols[3]}`}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                <SkeletonCaption text={text} />
            </div>
        );
    }

    if (variant === "form") {
        return (
            <div className={outer} aria-busy="true" aria-label="loading">
                <div className="mx-auto w-full max-w-4xl space-y-6">
                    {!compact ? <PageHeader hasAction /> : null}
                    <div className={`${CARD} space-y-5 p-5`}>
                        {[0, 1, 2, 3].map((idx) => (
                            <div
                                key={idx}
                                className={`space-y-2 ${idx === 3 ? "opacity-65" : ""}`}
                            >
                                <div className={`${BAR} h-2.5 w-24 opacity-80`} />
                                <div className={`${BLOCK} h-9 w-full`} />
                            </div>
                        ))}
                        <div className="flex justify-end gap-2 pt-2">
                            <div className={`${BLOCK} h-8 w-20 rounded-full`} />
                            <div className={`${BLOCK} h-8 w-24 rounded-full`} />
                        </div>
                    </div>
                </div>
                <SkeletonCaption text={text} />
            </div>
        );
    }

    if (variant === "detail") {
        return (
            <div className={outer} aria-busy="true" aria-label="loading">
                <div className="mx-auto w-full max-w-4xl space-y-6">
                    <div className="space-y-3">
                        <div className={`${BAR} h-3 w-20 opacity-60`} />
                        <div className={`${BAR} h-5 w-64 max-w-full`} />
                        <div className="flex items-center gap-2">
                            <div className={`${BAR} h-5 w-16`} />
                            <div className={`${BAR} h-5 w-24 opacity-70`} />
                        </div>
                    </div>
                    <div className={`${CARD} space-y-3 p-5`}>
                        <div className={`${BAR} h-3 w-[90%]`} />
                        <div className={`${BAR} h-3 w-[78%]`} />
                        <div className={`${BAR} h-3 w-[84%]`} />
                        <div className={`${BAR} h-3 w-[52%] opacity-70`} />
                    </div>
                    <div className={`${CARD} space-y-3 p-5 opacity-70`}>
                        <div className={`${BAR} h-3 w-32`} />
                        <div className={`${BAR} h-3 w-[72%]`} />
                        <div className={`${BAR} h-3 w-[48%]`} />
                    </div>
                </div>
                <SkeletonCaption text={text} />
            </div>
        );
    }

    if (variant === "editor") {
        return (
            <div className={outer} aria-busy="true" aria-label="loading">
                <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5">
                    <div className="flex items-center justify-between gap-3">
                        <div className={`${BAR} h-6 w-64 max-w-[60%]`} />
                        <div className="flex items-center gap-2">
                            <div className={`${BLOCK} h-8 w-20 rounded-full`} />
                            <div className={`${BLOCK} h-8 w-20 rounded-full`} />
                        </div>
                    </div>
                    <div className="flex gap-2 border-y border-border-subtle py-2.5">
                        {[0, 1, 2, 3, 4].map((idx) => (
                            <div key={idx} className={`${BAR} h-4 w-8 opacity-60`} />
                        ))}
                    </div>
                    <div className="space-y-3.5 pt-2">
                        <div className={`${BAR} h-3 w-[92%]`} />
                        <div className={`${BAR} h-3 w-[84%]`} />
                        <div className={`${BAR} h-3 w-[76%]`} />
                        <div className={`${BAR} h-3 w-[88%] opacity-75`} />
                        <div className={`${BAR} h-3 w-[54%] opacity-55`} />
                    </div>
                </div>
                <SkeletonCaption text={text} />
            </div>
        );
    }

    if (variant === "split") {
        return (
            <div className={outer} aria-busy="true" aria-label="loading">
                <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 lg:flex-row">
                    <div className="w-full shrink-0 space-y-4 rounded-card border border-border-subtle bg-surface/40 p-4 lg:w-72">
                        {[0, 1, 2, 3].map((idx) => (
                            <div key={idx} className="space-y-2">
                                <div className={`${BAR} h-2.5 w-20 opacity-75`} />
                                <div className={`${BLOCK} h-9 w-full`} />
                            </div>
                        ))}
                    </div>
                    <div className="flex flex-1 flex-col justify-between gap-5 rounded-card border border-border-subtle bg-surface/30 p-5">
                        <div className="space-y-3">
                            <div className={`${BAR} h-3.5 w-36`} />
                            <div className={`${BAR} h-3 w-[82%]`} />
                            <div className={`${BAR} h-3 w-[64%] opacity-70`} />
                        </div>
                        <div className={`${BLOCK} h-12 w-full rounded-2xl`} />
                    </div>
                </div>
                <SkeletonCaption text={text} />
            </div>
        );
    }

    if (variant === "cards") {
        return (
            <div className={outer} aria-busy="true" aria-label="loading">
                <div className="mx-auto w-full max-w-5xl space-y-5">
                    {!compact ? <PageHeader /> : null}
                    <div className="grid gap-3.5 sm:grid-cols-2">
                        {[0, 1, 2, 3].map((idx) => (
                            <div
                                key={idx}
                                className={`${CARD} space-y-3 ${
                                    idx >= 2 ? "opacity-70" : ""
                                }`}
                            >
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5">
                                        <div className={`${BLOCK} h-8 w-8 rounded-lg`} />
                                        <div className="space-y-1.5">
                                            <div className={`${BAR} h-3 w-24`} />
                                            <div className={`${BAR} h-2.5 w-16 opacity-65`} />
                                        </div>
                                    </div>
                                    <div className={`${BLOCK} h-7 w-16 rounded-full`} />
                                </div>
                                <div className={`${BAR} h-2.5 w-4/5 opacity-70`} />
                            </div>
                        ))}
                    </div>
                </div>
                <SkeletonCaption text={text} />
            </div>
        );
    }

    if (variant === "list") {
        return (
            <div className={outer} aria-busy="true" aria-label="loading">
                <div className="mx-auto w-full max-w-4xl space-y-3">
                    {!compact ? <PageHeader /> : null}
                    {[0, 1, 2, 3].map((idx) => (
                        <div
                            key={idx}
                            className={`${CARD} flex items-center justify-between gap-4 py-3.5 ${
                                idx >= 2 ? "opacity-65" : ""
                            }`}
                        >
                            <div className="min-w-0 flex-1 space-y-2">
                                <div className={`${BAR} h-3 w-40 max-w-[65%]`} />
                                <div className={`${BAR} h-2.5 w-56 max-w-[85%] opacity-65`} />
                            </div>
                            <div className={`${BAR} h-3 w-16 shrink-0`} />
                        </div>
                    ))}
                </div>
                <SkeletonCaption text={text} />
            </div>
        );
    }

    return (
        <div className={outer} aria-busy="true" aria-label="loading">
            <div className="mx-auto w-full max-w-4xl space-y-5">
                <PageHeader />
                <div className={`${CARD} space-y-3 p-5`}>
                    <div className={`${BAR} h-3 w-[85%]`} />
                    <div className={`${BAR} h-3 w-[68%]`} />
                    <div className={`${BAR} h-3 w-[44%] opacity-70`} />
                </div>
                <div className={`${CARD} space-y-3 p-5 opacity-65`}>
                    <div className={`${BAR} h-3 w-[76%]`} />
                    <div className={`${BAR} h-3 w-[52%]`} />
                </div>
            </div>
            <SkeletonCaption text={text} />
        </div>
    );
};

PageSkeleton.propTypes = {
    variant: PropTypes.oneOf([
        "default",
        "workspace",
        "auth",
        "dashboard",
        "table",
        "form",
        "detail",
        "editor",
        "split",
        "cards",
        "list",
    ]),
    compact: PropTypes.bool,
    text: PropTypes.string,
    className: PropTypes.string,
};

export default PageSkeleton;
