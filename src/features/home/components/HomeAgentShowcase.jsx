import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    AnimatePresence,
    motion,
    useReducedMotion,
    useScroll,
    useSpring,
    useTransform,
} from "framer-motion";
import { ArrowRight, Check, Copy, RotateCcw } from "lucide-react";
import pptKeynoteVisual from "@/assets/images/deliverable_ppt_keynote_visual_1796980150613.jpg";
import visualStudioArt from "@/assets/images/deliverable_visual_studio_art_1796980152131.jpg";
import {
    DOCUMENT_FORMATS,
    WORKFLOW_IDS,
    clampSlideIndex,
    evaluateDemoQuiz,
    resolveActiveWorkflow,
    splitBalancedHeadlineClauses,
} from "../utils/showcaseData";
import {
    EDITORIAL_EASE,
    PARALLAX_SPRING,
} from "../utils/scrollChoreography";
import {
    ParallaxColumn,
    ScrollReveal,
} from "./ScrollMotion";
import { useDesktopParallaxEnabled } from "../hooks/useDesktopParallaxEnabled";

const PILL_SPRING = {
    type: "spring",
    stiffness: 460,
    damping: 36,
    mass: 0.7,
};

const BalancedClauses = ({ text }) => {
    const clauses = splitBalancedHeadlineClauses(text);
    if (clauses.length <= 1) return text;
    return clauses.map((clause) => (
        <span key={clause} className="inline-block">
            {clause}
        </span>
    ));
};

const DarkSlideVisualArtwork = ({ slideNumber, imageAlt }) => {
    const [imgErr, setImgErr] = useState(false);

    if (slideNumber === "1") {
        return (
            <div className="relative h-full min-h-[240px] w-full overflow-hidden rounded-xl bg-black ring-1 ring-white/14">
                {!imgErr ? (
                    <img
                        src={pptKeynoteVisual}
                        alt={imageAlt}
                        referrerPolicy="no-referrer"
                        onError={() => setImgErr(true)}
                        className="h-full w-full object-cover"
                    />
                ) : (
                    <div className="flex h-full w-full items-center justify-center p-4 text-caption text-white/55">
                        {imageAlt}
                    </div>
                )}
            </div>
        );
    }

    if (slideNumber === "2") {
        const bars = [
            { label: "WeChat MP", pct: 92 },
            { label: "Juejin", pct: 84 },
            { label: "CSDN", pct: 78 },
            { label: "Zhihu", pct: 66 },
        ];
        return (
            <div className="flex h-full min-h-[240px] flex-col justify-between rounded-xl bg-white/[0.04] p-6 ring-1 ring-white/12">
                <div className="flex items-center justify-between text-micro text-white/55">
                    <span>Channel Distribution</span>
                    <span className="font-mono tabular-nums">8 Channels</span>
                </div>
                <div className="mt-5 space-y-3.5">
                    {bars.map((bar) => (
                        <div key={bar.label} className="space-y-1.5">
                            <div className="flex justify-between font-mono text-caption tabular-nums text-white/85">
                                <span>{bar.label}</span>
                                <span>{bar.pct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                                <div
                                    style={{ width: `${bar.pct}%` }}
                                    className="h-full rounded-full bg-white/90"
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-full min-h-[240px] flex-col justify-between rounded-xl bg-white/[0.04] p-6 ring-1 ring-white/12">
            <span className="text-micro text-white/55">
                Model Failover Topology
            </span>
            <svg
                viewBox="0 0 220 104"
                className="my-3 h-32 w-full text-white"
                aria-hidden="true"
            >
                <line
                    x1="48"
                    y1="52"
                    x2="112"
                    y2="24"
                    stroke="currentColor"
                    strokeOpacity="0.32"
                    strokeWidth="1.2"
                />
                <line
                    x1="48"
                    y1="52"
                    x2="112"
                    y2="52"
                    stroke="currentColor"
                    strokeOpacity="0.85"
                    strokeWidth="1.5"
                />
                <line
                    x1="48"
                    y1="52"
                    x2="112"
                    y2="80"
                    stroke="currentColor"
                    strokeOpacity="0.32"
                    strokeWidth="1.2"
                />
                <line
                    x1="160"
                    y1="24"
                    x2="194"
                    y2="52"
                    stroke="currentColor"
                    strokeOpacity="0.32"
                    strokeWidth="1.2"
                />
                <line
                    x1="160"
                    y1="52"
                    x2="194"
                    y2="52"
                    stroke="currentColor"
                    strokeOpacity="0.85"
                    strokeWidth="1.5"
                />
                <rect
                    x="6"
                    y="40"
                    width="42"
                    height="24"
                    rx="5"
                    fill="currentColor"
                />
                <text
                    x="27"
                    y="55"
                    textAnchor="middle"
                    fontSize="7.5"
                    fill="#111215"
                    fontFamily="monospace"
                    fontWeight="600"
                >
                    Router
                </text>
                <rect
                    x="112"
                    y="13"
                    width="48"
                    height="21"
                    rx="4"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.38"
                />
                <text
                    x="136"
                    y="26"
                    textAnchor="middle"
                    fontSize="7.5"
                    fill="currentColor"
                    fontFamily="monospace"
                >
                    Chat
                </text>
                <rect
                    x="112"
                    y="41"
                    width="48"
                    height="22"
                    rx="4"
                    fill="currentColor"
                />
                <text
                    x="136"
                    y="55"
                    textAnchor="middle"
                    fontSize="7.5"
                    fill="#111215"
                    fontFamily="monospace"
                    fontWeight="600"
                >
                    Vision
                </text>
                <rect
                    x="112"
                    y="70"
                    width="48"
                    height="21"
                    rx="4"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.38"
                />
                <text
                    x="136"
                    y="83"
                    textAnchor="middle"
                    fontSize="7.5"
                    fill="currentColor"
                    fontFamily="monospace"
                >
                    GIF
                </text>
                <circle cx="200" cy="52" r="8" fill="currentColor" />
            </svg>
            <div className="flex items-center justify-between font-mono text-micro tabular-nums text-white/60">
                <span>Primary → Fallback</span>
                <span>180ms P95</span>
            </div>
        </div>
    );
};

const PptWorkflowPreview = () => {
    const { t } = useTranslation();
    const reduceMotion = useReducedMotion();
    const [slideIndex, setSlideIndex] = useState(0);
    const slides = [
        {
            number: "1",
            shortTitle: t("home.agent.ppt.slide1Short"),
            stat: t("home.agent.ppt.slide1Stat"),
            title: t("home.agent.ppt.slide1Title"),
            summary: t("home.agent.ppt.slide1Summary"),
            metric: t("home.agent.ppt.slide1Metric"),
        },
        {
            number: "2",
            shortTitle: t("home.agent.ppt.slide2Short"),
            stat: t("home.agent.ppt.slide2Stat"),
            title: t("home.agent.ppt.slide2Title"),
            summary: t("home.agent.ppt.slide2Summary"),
            metric: t("home.agent.ppt.slide2Metric"),
        },
        {
            number: "3",
            shortTitle: t("home.agent.ppt.slide3Short"),
            stat: t("home.agent.ppt.slide3Stat"),
            title: t("home.agent.ppt.slide3Title"),
            summary: t("home.agent.ppt.slide3Summary"),
            metric: t("home.agent.ppt.slide3Metric"),
        },
    ];
    const safeIdx = clampSlideIndex(slideIndex, slides.length);
    const currentSlide = slides[safeIdx];

    return (
        <div className="flex flex-col">
            {/* Calm Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-canvas/70 px-6 py-4 sm:px-8">
                <div className="min-w-0">
                    <p className="text-micro text-ink-muted">
                        {t("home.agent.ppt.deckLabel")}
                    </p>
                    <p className="mt-0.5 truncate text-title font-semibold text-ink">
                        {t("home.agent.ppt.deckTitle")}
                    </p>
                </div>
                <span className="shrink-0 text-caption text-ink-muted">
                    {t("home.agent.ppt.footerFormat")}
                </span>
            </div>

            {/* Wide Obsidian 16:9 Keynote Presentation Canvas */}
            <div className="bg-[#111215] p-6 text-white sm:p-10 lg:p-12">
                <motion.div
                    key={currentSlide.number}
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                    className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-12"
                >
                    <div className="flex flex-col justify-between lg:col-span-7">
                        <div>
                            <p className="text-caption text-white/55">
                                {t("home.agent.ppt.slidePrefix", {
                                    number: currentSlide.number,
                                })}
                            </p>
                            <h4
                                style={{ textWrap: "balance" }}
                                className="mt-3 text-[1.45rem] font-bold leading-[1.28] tracking-[-0.015em] text-white sm:text-[1.75rem]"
                            >
                                <BalancedClauses text={currentSlide.title} />
                            </h4>
                            <p className="mt-4 max-w-xl text-[0.96875rem] leading-[1.76] text-white/74">
                                {currentSlide.summary}
                            </p>
                        </div>

                        <div className="mt-8 flex items-baseline gap-4 border-t border-white/12 pt-5">
                            <span className="font-mono text-[1.75rem] leading-none font-semibold tabular-nums text-white">
                                {currentSlide.stat}
                            </span>
                            <span className="text-caption text-white/65">
                                {currentSlide.metric}
                            </span>
                        </div>
                    </div>

                    <div className="lg:col-span-5">
                        <DarkSlideVisualArtwork
                            slideNumber={currentSlide.number}
                            imageAlt={currentSlide.title}
                        />
                    </div>
                </motion.div>
            </div>

            {/* Clean Slide Filmstrip Switcher (Zero Arbitrary 01/02/03 Stamps) */}
            <div
                role="tablist"
                aria-label={t("home.agent.ppt.thumbnailListLabel")}
                className="grid grid-cols-1 divide-y divide-border border-t border-border bg-surface-elevated sm:grid-cols-3 sm:divide-x sm:divide-y-0"
            >
                {slides.map((slide, idx) => {
                    const active = idx === safeIdx;
                    return (
                        <button
                            key={slide.number}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setSlideIndex(idx)}
                            className={`relative flex items-center justify-between gap-4 px-6 py-4 text-left transition-colors duration-150 sm:px-8 sm:py-5 ${
                                active
                                    ? "bg-canvas/85 text-ink"
                                    : "bg-surface-elevated text-ink-muted hover:bg-canvas/45 hover:text-ink"
                            }`}
                        >
                            {active ? (
                                <motion.span
                                    layoutId="ppt-slide-active-hairline"
                                    aria-hidden="true"
                                    transition={
                                        reduceMotion
                                            ? { duration: 0 }
                                            : PILL_SPRING
                                    }
                                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-ink"
                                />
                            ) : null}
                            <div className="min-w-0">
                                <p className="text-micro text-ink-muted">
                                    {t("home.agent.ppt.slidePrefix", {
                                        number: slide.number,
                                    })}
                                </p>
                                <p
                                    className={`mt-1 truncate text-body font-medium ${
                                        active
                                            ? "text-ink"
                                            : "text-ink-secondary"
                                    }`}
                                >
                                    {slide.shortTitle}
                                </p>
                            </div>
                            <span className="shrink-0 font-mono text-caption tabular-nums text-ink-muted">
                                {slide.stat}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

const DocumentsWorkflowPreview = () => {
    const { t } = useTranslation();
    const reduceMotion = useReducedMotion();
    const [format, setFormat] = useState("docx");
    const [sandboxLoad, setSandboxLoad] = useState(4);
    const [copied, setCopied] = useState(false);

    const codeLines = [
        "export async function publishArtifact(taskId, targets) {",
        "  const snapshot = await verifyArtifactHash(taskId);",
        "  const approved = await requestApproval(snapshot, targets);",
        "  return dispatchToPlatforms(approved, { idempotent: true });",
        "}",
    ];

    const formatDetails = {
        docx: {
            filename: "Q4-architecture-review.docx",
            meta: t("home.agent.documents.docxMeta"),
            heading: t("home.agent.documents.docxHeading"),
            body: t("home.agent.documents.docxBody"),
        },
        pdf: {
            filename: "product-launch-brief.pdf",
            meta: t("home.agent.documents.pdfMeta"),
            heading: t("home.agent.documents.pdfHeading"),
            body: t("home.agent.documents.pdfBody"),
        },
        html: {
            filename: "interactive-routing-widget.html",
            meta: t("home.agent.documents.htmlMeta"),
            heading: t("home.agent.documents.htmlHeading"),
            body: t("home.agent.documents.htmlBody"),
        },
        code: {
            filename: "sync-pipeline.mjs",
            meta: t("home.agent.documents.codeMeta"),
            heading: t("home.agent.documents.codeHeading"),
            body: t("home.agent.documents.codeBody"),
        },
    };

    const current = formatDetails[format] || formatDetails.docx;

    const handleCopyCode = () => {
        const raw = codeLines.join("\n");
        if (
            typeof navigator !== "undefined" &&
            navigator.clipboard &&
            typeof navigator.clipboard.writeText === "function"
        ) {
            navigator.clipboard.writeText(raw).catch(() => {});
        }
        setCopied(true);
        if (typeof window !== "undefined") {
            window.setTimeout(() => setCopied(false), 1600);
        }
    };

    const loadTelemetry = {
        1: { latency: "132ms", chatPct: 38, visionPct: 26 },
        4: { latency: "168ms", chatPct: 68, visionPct: 54 },
        8: { latency: "214ms", chatPct: 91, visionPct: 79 },
    };
    const activeLoad = loadTelemetry[sandboxLoad] || loadTelemetry[4];

    return (
        <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-canvas/70 px-6 py-3.5 sm:px-8">
                <div
                    role="tablist"
                    aria-label={t("home.agent.documents.formatTabsLabel")}
                    className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-surface p-1"
                >
                    {DOCUMENT_FORMATS.map((item) => {
                        const active = format === item;
                        return (
                            <button
                                key={item}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setFormat(item)}
                                className={`relative min-h-8 rounded-lg px-3.5 py-1 text-caption font-medium whitespace-nowrap transition-colors duration-150 ${
                                    active
                                        ? "text-ink"
                                        : "text-ink-muted hover:text-ink"
                                }`}
                            >
                                {active ? (
                                    <motion.span
                                        layoutId="doc-format-active-pill"
                                        aria-hidden="true"
                                        transition={
                                            reduceMotion
                                                ? { duration: 0 }
                                                : PILL_SPRING
                                        }
                                        className="pointer-events-none absolute inset-0 rounded-lg bg-surface-elevated shadow-xs"
                                    />
                                ) : null}
                                <span className="relative z-10">
                                    {item.toUpperCase()}
                                </span>
                            </button>
                        );
                    })}
                </div>
                <span className="font-mono text-caption text-ink-muted">
                    {current.filename}
                </span>
            </div>

            <motion.div
                key={format}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
                className="grid min-h-[380px] divide-y divide-border lg:grid-cols-12 lg:divide-x lg:divide-y-0"
            >
                <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-5 lg:p-10">
                    <div>
                        <p className="text-caption text-ink-muted">
                            {current.meta}
                        </p>
                        <h4
                            style={{ textWrap: "balance" }}
                            className="mt-3 text-[1.25rem] font-bold leading-snug tracking-tight text-ink"
                        >
                            {current.heading}
                        </h4>
                        <p className="mt-3.5 text-[0.9375rem] leading-[1.74] text-ink-secondary">
                            {current.body}
                        </p>
                    </div>

                    <dl className="mt-8 space-y-3 border-t border-border pt-5 text-caption">
                        <div className="flex items-center justify-between gap-4">
                            <dt className="text-ink-muted">
                                {t("home.agent.documents.specRenderLabel")}
                            </dt>
                            <dd className="font-medium text-ink">
                                {t("home.agent.documents.specRenderValue")}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                            <dt className="text-ink-muted">
                                {t("home.agent.documents.specCacheLabel")}
                            </dt>
                            <dd className="font-medium text-ink">
                                {t("home.agent.documents.specCacheValue")}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                            <dt className="text-ink-muted">
                                {t("home.agent.documents.specLinkLabel")}
                            </dt>
                            <dd className="font-medium text-ink">
                                {t("home.agent.documents.specLinkValue")}
                            </dd>
                        </div>
                    </dl>
                </div>

                <div className="flex flex-col justify-center bg-canvas/55 p-6 sm:p-8 lg:col-span-7 lg:p-10">
                    {format === "code" ? (
                        <div className="rounded-xl bg-[#111215] p-6 text-white shadow-subtle">
                            <div className="mb-4 flex items-center justify-between border-b border-white/12 pb-3">
                                <span className="font-mono text-caption text-white/60">
                                    JavaScript (ESM)
                                </span>
                                <button
                                    type="button"
                                    onClick={handleCopyCode}
                                    className="inline-flex min-h-8 items-center gap-1.5 text-caption font-medium text-white/75 transition-colors hover:text-white"
                                >
                                    {copied ? (
                                        <Check
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                    ) : (
                                        <Copy
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                    )}
                                    <span>
                                        {copied
                                            ? t("home.hero.copiedCode")
                                            : t("home.hero.copyCode")}
                                    </span>
                                </button>
                            </div>
                            <pre className="overflow-x-auto font-mono text-caption leading-[1.85] text-white/90">
                                <code>
                                    {codeLines.map((line, i) => (
                                        <span key={line} className="block">
                                            <span className="mr-4 select-none text-white/35 tabular-nums">
                                                {i + 1}
                                            </span>
                                            {line}
                                        </span>
                                    ))}
                                </code>
                            </pre>
                        </div>
                    ) : format === "html" ? (
                        <div className="rounded-xl border border-border bg-surface-elevated p-6 shadow-subtle">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                                <span className="text-body font-semibold text-ink">
                                    {t("home.hero.sandboxPresetLabel")}
                                </span>
                                <div className="inline-flex items-center gap-1 rounded-lg bg-surface p-1">
                                    {[1, 4, 8].map((preset) => (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() =>
                                                setSandboxLoad(preset)
                                            }
                                            className={`rounded-md px-3 py-1 font-mono text-caption tabular-nums transition-colors ${
                                                sandboxLoad === preset
                                                    ? "bg-accent text-brand-contrast"
                                                    : "text-ink-muted hover:text-ink"
                                            }`}
                                        >
                                            {preset}x
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="mt-5 space-y-4">
                                <div className="space-y-1.5">
                                    <div className="flex justify-between font-mono text-caption tabular-nums text-ink-muted">
                                        <span>Chat Stream</span>
                                        <span>{activeLoad.chatPct}%</span>
                                    </div>
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                                        <div
                                            style={{
                                                width: `${activeLoad.chatPct}%`,
                                            }}
                                            className="h-full rounded-full bg-ink transition-all duration-200"
                                        />
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    <div className="flex justify-between font-mono text-caption tabular-nums text-ink-muted">
                                        <span>Artifact Worker</span>
                                        <span>{activeLoad.visionPct}%</span>
                                    </div>
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                                        <div
                                            style={{
                                                width: `${activeLoad.visionPct}%`,
                                            }}
                                            className="h-full rounded-full bg-ink/65 transition-all duration-200"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="mt-5 flex items-end justify-between border-t border-border pt-4">
                                <div>
                                    <p className="text-micro text-ink-muted">
                                        {t("home.hero.sandboxLatencyLabel")}
                                    </p>
                                    <p className="mt-1 font-mono text-display font-bold tabular-nums text-ink">
                                        {activeLoad.latency}
                                    </p>
                                </div>
                                <span className="text-caption text-ink-muted">
                                    {t("home.hero.sandboxIsolationLabel")}
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="rounded-xl border border-border bg-surface-elevated p-6 shadow-subtle sm:p-7">
                            <div className="flex items-center justify-between gap-3 border-b border-border pb-3.5">
                                <span className="text-caption font-medium text-ink-muted">
                                    {t("home.agent.documents.docSheetHeader")}
                                </span>
                                <span className="font-mono text-micro text-ink-muted">
                                    {format.toUpperCase()}
                                </span>
                            </div>
                            <div className="mt-5 space-y-5">
                                <div>
                                    <p className="text-body font-semibold text-ink">
                                        {t(
                                            "home.agent.documents.docClause1Title",
                                        )}
                                    </p>
                                    <p className="mt-1.5 text-caption leading-[1.72] text-ink-secondary">
                                        {t(
                                            "home.agent.documents.docClause1Body",
                                        )}
                                    </p>
                                </div>
                                <div className="border-t border-border pt-4">
                                    <p className="text-body font-semibold text-ink">
                                        {t(
                                            "home.agent.documents.docClause2Title",
                                        )}
                                    </p>
                                    <p className="mt-1.5 text-caption leading-[1.72] text-ink-secondary">
                                        {t(
                                            "home.agent.documents.docClause2Body",
                                        )}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </motion.div>
        </div>
    );
};

const VisualWorkflowPreview = () => {
    const { t } = useTranslation();
    const reduceMotion = useReducedMotion();
    const [cleaned, setCleaned] = useState(true);
    const [studioImgError, setStudioImgError] = useState(false);

    return (
        <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-canvas/70 px-6 py-3.5 sm:px-8">
                <div>
                    <p className="text-micro text-ink-muted">
                        {t("home.agent.visual.toolLabel")}
                    </p>
                    <p className="mt-0.5 text-title font-semibold text-ink">
                        {t("home.agent.visual.toolTitle")}
                    </p>
                </div>

                <div
                    role="group"
                    aria-label={t("home.agent.visual.compareLabel")}
                    className="inline-flex items-center gap-1 rounded-xl bg-surface p-1"
                >
                    <button
                        type="button"
                        aria-pressed={!cleaned}
                        onClick={() => setCleaned(false)}
                        className={`relative min-h-8 rounded-lg px-3.5 py-1 text-caption font-medium whitespace-nowrap transition-colors duration-150 ${
                            !cleaned
                                ? "text-ink"
                                : "text-ink-muted hover:text-ink"
                        }`}
                    >
                        {!cleaned ? (
                            <motion.span
                                layoutId="visual-compare-active-pill"
                                aria-hidden="true"
                                transition={
                                    reduceMotion ? { duration: 0 } : PILL_SPRING
                                }
                                className="pointer-events-none absolute inset-0 rounded-lg bg-surface-elevated shadow-xs"
                            />
                        ) : null}
                        <span className="relative z-10">
                            {t("home.agent.visual.beforeToggle")}
                        </span>
                    </button>
                    <button
                        type="button"
                        aria-pressed={cleaned}
                        onClick={() => setCleaned(true)}
                        className={`relative min-h-8 rounded-lg px-3.5 py-1 text-caption font-medium whitespace-nowrap transition-colors duration-150 ${
                            cleaned
                                ? "text-ink"
                                : "text-ink-muted hover:text-ink"
                        }`}
                    >
                        {cleaned ? (
                            <motion.span
                                layoutId="visual-compare-active-pill"
                                aria-hidden="true"
                                transition={
                                    reduceMotion ? { duration: 0 } : PILL_SPRING
                                }
                                className="pointer-events-none absolute inset-0 rounded-lg bg-surface-elevated shadow-xs"
                            />
                        ) : null}
                        <span className="relative z-10">
                            {t("home.agent.visual.afterToggle")}
                        </span>
                    </button>
                </div>
            </div>

            <div className="grid min-h-[380px] divide-y divide-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
                <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7 lg:p-10">
                    <div className="flex items-center justify-between border-b border-border pb-3.5 text-caption text-ink-muted">
                        <span>{t("home.agent.visual.sheetTitle")}</span>
                        <span className="font-medium text-ink-secondary">
                            {cleaned
                                ? t("home.agent.visual.stateClean")
                                : t("home.agent.visual.stateAnnotated")}
                        </span>
                    </div>

                    <div className="my-6 flex-1 space-y-5 font-mono text-caption text-ink-secondary">
                        <div className="border-b border-border pb-4">
                            <p className="font-sans text-[0.96875rem] font-medium text-ink">
                                {t("home.agent.visual.questionOne")}
                            </p>
                            <p className="mt-2">
                                f(x) = x² − 4x + 3 → (x − 1)(x − 3) = 0
                            </p>
                            <AnimatePresence initial={false}>
                                {!cleaned ? (
                                    <motion.div
                                        initial={
                                            reduceMotion
                                                ? false
                                                : { opacity: 0 }
                                        }
                                        animate={{ opacity: 1 }}
                                        exit={
                                            reduceMotion
                                                ? undefined
                                                : { opacity: 0 }
                                        }
                                        transition={{ duration: 0.18 }}
                                        className="mt-2.5 flex items-center justify-between rounded-lg border border-dashed border-danger/45 bg-danger-soft/60 px-3.5 py-2 text-danger"
                                    >
                                        <span className="font-sans text-caption font-medium">
                                            {t("home.agent.visual.redMarkOne")}
                                        </span>
                                        <svg
                                            viewBox="0 0 56 24"
                                            className="h-4 w-11 shrink-0 stroke-danger"
                                            fill="none"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M6 18 L22 5 M8 6 L24 19 M34 12 C34 6, 50 6, 50 12 C50 18, 34 18, 34 12 Z"
                                                strokeWidth="1.8"
                                                strokeLinecap="round"
                                            />
                                        </svg>
                                    </motion.div>
                                ) : null}
                            </AnimatePresence>
                        </div>

                        <div>
                            <p className="font-sans text-[0.96875rem] font-medium text-ink">
                                {t("home.agent.visual.questionTwo")}
                            </p>
                            <p className="mt-2">
                                ∫₀² (3x² − 2x) dx = [x³ − x²]₀² = 4
                            </p>
                            <AnimatePresence initial={false}>
                                {!cleaned ? (
                                    <motion.div
                                        initial={
                                            reduceMotion
                                                ? false
                                                : { opacity: 0 }
                                        }
                                        animate={{ opacity: 1 }}
                                        exit={
                                            reduceMotion
                                                ? undefined
                                                : { opacity: 0 }
                                        }
                                        transition={{ duration: 0.18 }}
                                        className="mt-2.5 flex items-center justify-between rounded-lg border border-dashed border-danger/45 bg-danger-soft/60 px-3.5 py-2 text-danger"
                                    >
                                        <span className="font-sans text-caption font-medium">
                                            {t("home.agent.visual.redMarkTwo")}
                                        </span>
                                        <svg
                                            viewBox="0 0 56 24"
                                            className="h-4 w-11 shrink-0 stroke-danger"
                                            fill="none"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M6 13 L15 20 L34 4 M40 16 L52 14"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            />
                                        </svg>
                                    </motion.div>
                                ) : null}
                            </AnimatePresence>
                        </div>
                    </div>

                    <p className="text-caption text-ink-muted">
                        {t("home.agent.visual.modelNote")}
                    </p>
                </div>

                <div className="flex flex-col justify-between bg-canvas/55 p-6 sm:p-8 lg:col-span-5 lg:p-10">
                    <div className="aspect-4/3 w-full overflow-hidden rounded-xl border border-border bg-[#111215]">
                        {!studioImgError ? (
                            <img
                                src={visualStudioArt}
                                alt={t("home.hero.studioRenderAlt")}
                                referrerPolicy="no-referrer"
                                onError={() => setStudioImgError(true)}
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <div className="flex h-full w-full items-center justify-center p-4 text-caption text-white/55">
                                {t("home.hero.studioRenderLabel")}
                            </div>
                        )}
                    </div>
                    <div className="mt-5 flex items-end justify-between gap-3 border-t border-border pt-4">
                        <div>
                            <p className="text-body font-semibold text-ink">
                                {t("home.hero.studioRenderLabel")}
                            </p>
                            <p className="mt-0.5 text-caption text-ink-muted">
                                {t("home.agent.visual.footerNote")}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const ReasoningWorkflowPreview = () => {
    const { t } = useTranslation();
    const reduceMotion = useReducedMotion();
    const [selectedOption, setSelectedOption] = useState(null);
    const quizResult = evaluateDemoQuiz(selectedOption);

    const options = [
        { id: "a", label: t("home.agent.reasoning.optionA") },
        { id: "b", label: t("home.agent.reasoning.optionB") },
        { id: "c", label: t("home.agent.reasoning.optionC") },
    ];

    const planSteps = [
        {
            stage: t("home.hero.traceStep1"),
            text: t("home.agent.reasoning.planStep1"),
        },
        {
            stage: t("home.hero.traceStep2"),
            text: t("home.agent.reasoning.planStep2"),
        },
        {
            stage: t("home.hero.traceStep3"),
            text: t("home.agent.reasoning.planStep3"),
        },
    ];

    return (
        <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-canvas/70 px-6 py-4 sm:px-8">
                <div>
                    <p className="text-micro text-ink-muted">
                        {t("home.agent.reasoning.quizLabel")}
                    </p>
                    <p className="mt-0.5 text-title font-semibold text-ink">
                        {t("home.agent.reasoning.quizTitle")}
                    </p>
                </div>
                {quizResult.answered ? (
                    <button
                        type="button"
                        onClick={() => setSelectedOption(null)}
                        className="inline-flex min-h-8 items-center gap-1.5 text-caption font-medium text-ink-secondary transition-colors hover:text-ink"
                    >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t("home.agent.reasoning.resetQuiz")}</span>
                    </button>
                ) : (
                    <span className="text-caption text-ink-muted">
                        {t("home.agent.reasoning.footerNote")}
                    </span>
                )}
            </div>

            <div className="grid min-h-[380px] divide-y divide-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
                {/* Left Pane: Calm Human-Readable Execution & Approval Ledger (Zero 01/02/03) */}
                <div className="flex flex-col justify-between bg-canvas/55 p-6 sm:p-8 lg:col-span-5 lg:p-10">
                    <div>
                        <p className="text-caption font-medium text-ink-muted">
                            {t("home.agent.reasoning.planHeader")}
                        </p>
                        <ol className="mt-5 space-y-4">
                            {planSteps.map((step) => (
                                <li
                                    key={step.stage}
                                    className="border-b border-border pb-4 last:border-b-0 last:pb-0"
                                >
                                    <p className="text-micro font-medium text-ink-muted">
                                        {step.stage}
                                    </p>
                                    <p className="mt-1 text-body font-medium text-ink">
                                        {step.text}
                                    </p>
                                </li>
                            ))}
                        </ol>
                    </div>

                    <div className="mt-6 rounded-xl bg-[#111215] px-5 py-4 text-white">
                        <p className="text-micro text-white/60">
                            {t("home.creator.approvalKicker")}
                        </p>
                        <p className="mt-1 text-caption text-white/92">
                            {t("home.agent.reasoning.approvalParamLabel")}
                        </p>
                    </div>
                </div>

                {/* Right Pane: Interactive Persisted Quiz Card */}
                <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7 lg:p-10">
                    <div>
                        <p className="text-[1.03125rem] font-semibold leading-[1.68] text-ink">
                            {t("home.agent.reasoning.questionPrompt")}
                        </p>

                        <div className="mt-5 space-y-3">
                            {options.map((option) => {
                                const isSelected = selectedOption === option.id;
                                return (
                                    <button
                                        key={option.id}
                                        type="button"
                                        aria-pressed={isSelected}
                                        onClick={() =>
                                            setSelectedOption(option.id)
                                        }
                                        className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-body transition-colors duration-150 ${
                                            isSelected
                                                ? "bg-surface font-medium text-ink ring-1 ring-accent"
                                                : "bg-canvas text-ink-secondary ring-1 ring-border hover:bg-surface/65 hover:text-ink"
                                        }`}
                                    >
                                        <span className="min-w-0">
                                            <span className="mr-3 font-mono text-caption uppercase text-ink-muted">
                                                {option.id}.
                                            </span>
                                            <span>{option.label}</span>
                                        </span>
                                        {isSelected ? (
                                            <Check
                                                className="h-4 w-4 shrink-0 text-ink"
                                                aria-hidden="true"
                                            />
                                        ) : null}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {quizResult.answered ? (
                        <motion.div
                            role="status"
                            aria-live="polite"
                            initial={
                                reduceMotion ? false : { opacity: 0, y: 6 }
                            }
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                                duration: 0.18,
                                ease: EDITORIAL_EASE,
                            }}
                            className="mt-5 border-t border-border pt-4 text-caption leading-relaxed text-ink-secondary"
                        >
                            <strong className="mr-1.5 font-semibold text-ink">
                                {quizResult.isCorrect
                                    ? t(
                                          "home.agent.reasoning.feedbackCorrectTitle",
                                      )
                                    : t(
                                          "home.agent.reasoning.feedbackRetryTitle",
                                      )}
                            </strong>
                            <span>
                                {t("home.agent.reasoning.feedbackBody")}
                            </span>
                        </motion.div>
                    ) : (
                        <p className="mt-5 border-t border-border pt-4 text-caption text-ink-muted">
                            {t("home.agent.reasoning.promptHint")}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
};

const HomeAgentShowcase = () => {
    const { t } = useTranslation();
    const reduceMotion = useReducedMotion();
    const desktopParallax = useDesktopParallaxEnabled();
    const sectionRef = useRef(null);
    const [activeWorkflow, setActiveWorkflow] = useState("ppt");
    const safeWorkflow = resolveActiveWorkflow(activeWorkflow);

    const { scrollYProgress } = useScroll({
        target: sectionRef,
        offset: ["start end", "end start"],
    });
    const smoothProgress = useSpring(scrollYProgress, PARALLAX_SPRING);
    const theaterY = useTransform(smoothProgress, [0, 0.5, 1], [52, 0, -32]);
    const theaterScale = useTransform(
        smoothProgress,
        [0, 0.36, 1],
        [0.965, 1, 1],
    );

    const workflowMeta = {
        ppt: {
            title: t("home.agent.tabs.pptTitle"),
            summary: t("home.agent.tabs.pptSummary"),
            preview: <PptWorkflowPreview />,
        },
        documents: {
            title: t("home.agent.tabs.documentsTitle"),
            summary: t("home.agent.tabs.documentsSummary"),
            preview: <DocumentsWorkflowPreview />,
        },
        visual: {
            title: t("home.agent.tabs.visualTitle"),
            summary: t("home.agent.tabs.visualSummary"),
            preview: <VisualWorkflowPreview />,
        },
        reasoning: {
            title: t("home.agent.tabs.reasoningTitle"),
            summary: t("home.agent.tabs.reasoningSummary"),
            preview: <ReasoningWorkflowPreview />,
        },
    };

    const currentWorkflow = workflowMeta[safeWorkflow];

    return (
        <section
            ref={sectionRef}
            id="agent"
            className="relative scroll-mt-[4.25rem] border-t border-border bg-surface-elevated py-24 sm:py-32 lg:py-36"
        >
            <div className="mx-auto max-w-[1360px] px-6 sm:px-10 lg:px-14">
                {/* Flagship Editorial Header (Zero 01/02/03 Prefix, Pure Typographic Authority) */}
                <ScrollReveal className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-12">
                    <div className="lg:col-span-7">
                        <h2
                            style={{
                                fontSize: "clamp(2rem, 3.2vw, 2.9rem)",
                                lineHeight: 1.18,
                            }}
                            className="font-bold tracking-[-0.025em] text-ink"
                        >
                            <BalancedClauses text={t("home.agent.title")} />
                        </h2>
                    </div>

                    <div className="flex flex-col items-start justify-between gap-4 lg:col-span-5">
                        <p className="text-[1rem] leading-[1.74] text-ink-secondary">
                            {t("home.agent.subtitle")}
                        </p>
                        <Link
                            to="/app"
                            className="inline-flex min-h-9 shrink-0 items-center gap-2 text-body font-medium text-ink underline-offset-4 whitespace-nowrap transition-opacity hover:underline"
                        >
                            <span>{t("home.agent.tryWorkspace")}</span>
                            <ArrowRight
                                className="h-4 w-4 shrink-0"
                                aria-hidden="true"
                            />
                        </Link>
                    </div>
                </ScrollReveal>

                {/* Horizontal 4-Column Editorial Selector Strip with Subtle Cascading Scroll Settle */}
                <div
                    role="tablist"
                    aria-label={t("home.agent.tablistLabel")}
                    className="mt-14 grid grid-cols-1 gap-2 border-t border-border pt-2 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4 lg:gap-6"
                >
                    {WORKFLOW_IDS.map((id, idx) => {
                        const item = workflowMeta[id];
                        const active = safeWorkflow === id;
                        return (
                            <ParallaxColumn
                                key={id}
                                scrollYProgress={scrollYProgress}
                                yRange={[18 + idx * 14, -(8 + idx * 6)]}
                            >
                                <button
                                    type="button"
                                    role="tab"
                                    id={`workflow-tab-${id}`}
                                    aria-selected={active}
                                    aria-controls={`workflow-panel-${id}`}
                                    onClick={() => setActiveWorkflow(id)}
                                    className={`group relative flex w-full flex-col pt-5 pb-4 text-left transition-colors duration-200 ${
                                        active
                                            ? "text-ink"
                                            : "text-ink-muted hover:text-ink"
                                    }`}
                                >
                                    {active ? (
                                        <motion.span
                                            layoutId="agent-theater-tab-indicator"
                                            aria-hidden="true"
                                            transition={
                                                reduceMotion
                                                    ? { duration: 0 }
                                                    : PILL_SPRING
                                            }
                                            className="pointer-events-none absolute inset-x-0 -top-[9px] h-[2px] bg-ink"
                                        />
                                    ) : null}
                                    <span
                                        className={`text-[1rem] font-semibold tracking-tight transition-colors ${
                                            active
                                                ? "text-ink"
                                                : "text-ink-secondary group-hover:text-ink"
                                        }`}
                                    >
                                        {item.title}
                                    </span>
                                    <span
                                        className={`mt-2 text-caption leading-[1.65] ${
                                            active
                                                ? "text-ink-secondary"
                                                : "text-ink-muted"
                                        }`}
                                    >
                                        {item.summary}
                                    </span>
                                </button>
                            </ParallaxColumn>
                        );
                    })}
                </div>

                {/* Full-Width Interactive Deliverable Theater with Spring-Scrubbed Elevation */}
                <motion.div
                    role="tabpanel"
                    id={`workflow-panel-${safeWorkflow}`}
                    aria-labelledby={`workflow-tab-${safeWorkflow}`}
                    style={
                        desktopParallax
                            ? { y: theaterY, scale: theaterScale }
                            : undefined
                    }
                    className="mt-8 overflow-hidden rounded-2xl border border-border-strong bg-surface-elevated shadow-dialog will-change-transform"
                >
                    <motion.div
                        key={safeWorkflow}
                        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                            duration: 0.22,
                            ease: EDITORIAL_EASE,
                        }}
                    >
                        {currentWorkflow.preview}
                    </motion.div>
                </motion.div>
            </div>
        </section>
    );
};

export default HomeAgentShowcase;
