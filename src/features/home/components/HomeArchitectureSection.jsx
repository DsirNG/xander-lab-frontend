import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useScroll } from "framer-motion";
import mcpHardwareGridImage from "@/assets/images/mcp_protocol_hardware_grid_1796980152280.jpg";
import {
    PLATFORM_METRICS,
    splitBalancedHeadlineClauses,
} from "../utils/showcaseData";
import { computeCascadingColumnRange } from "../utils/scrollChoreography";
import {
    AnimatedMetricValue,
    ParallaxColumn,
    ParallaxMediaFrame,
    ScrollReveal,
    StickyDeckCard,
} from "./ScrollMotion";

const ARCHITECTURE_PILLARS = [
    { id: "routing" },
    { id: "playground" },
    { id: "credentials" },
    { id: "diagnostics" },
];

const BalancedClauses = ({ text }) => {
    const clauses = splitBalancedHeadlineClauses(text);
    if (clauses.length <= 1) return text;
    return clauses.map((clause) => (
        <span key={clause} className="inline-block">
            {clause}
        </span>
    ));
};

const HomeArchitectureSection = () => {
    const { t } = useTranslation();
    const [imageError, setImageError] = useState(false);

    const ecosystemRef = useRef(null);
    const metricsRef = useRef(null);
    const deckRef = useRef(null);

    const { scrollYProgress: ecosystemProgress } = useScroll({
        target: ecosystemRef,
        offset: ["start end", "end start"],
    });

    const { scrollYProgress: metricsProgress } = useScroll({
        target: metricsRef,
        offset: ["start end", "end start"],
    });

    const { scrollYProgress: deckProgress } = useScroll({
        target: deckRef,
        offset: ["start center", "end end"],
    });

    return (
        <>
            {/* Open Plugins & MCP Ecosystem — Opposing Caliper-Slide Split Parallax */}
            <section
                ref={ecosystemRef}
                id="ecosystem"
                className="relative scroll-mt-[4.25rem] overflow-x-clip border-t border-border bg-surface-elevated py-28 sm:py-36 lg:py-44"
            >
                <div className="mx-auto max-w-[1360px] px-6 sm:px-10 lg:px-14">
                    <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-16 xl:gap-20">
                        <ParallaxColumn
                            scrollYProgress={ecosystemProgress}
                            yRange={[64, -64]}
                            className="lg:col-span-7"
                        >
                            <ParallaxMediaFrame
                                className="aspect-16/10 w-full rounded-2xl border border-border bg-[#111215] shadow-float"
                                offsetRange={["-8%", "8%"]}
                                scaleRange={[1.09, 1.0]}
                            >
                                {!imageError ? (
                                    <img
                                        src={mcpHardwareGridImage}
                                        alt={t("home.ecosystem.imageAlt")}
                                        referrerPolicy="no-referrer"
                                        onError={() => setImageError(true)}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <div className="flex h-full w-full items-center justify-center bg-surface p-8">
                                        <span className="text-body font-medium text-ink-muted">
                                            {t("home.ecosystem.title")}
                                        </span>
                                    </div>
                                )}
                            </ParallaxMediaFrame>
                        </ParallaxColumn>

                        <ParallaxColumn
                            scrollYProgress={ecosystemProgress}
                            yRange={[-36, 44]}
                            className="lg:col-span-5"
                        >
                            <p className="text-caption font-medium text-ink-muted">
                                {t("home.ecosystem.kicker")}
                            </p>
                            <h2
                                style={{
                                    fontSize: "clamp(1.95rem, 3vw, 2.75rem)",
                                    lineHeight: 1.18,
                                }}
                                className="mt-3.5 font-bold tracking-[-0.025em] text-ink"
                            >
                                <BalancedClauses
                                    text={t("home.ecosystem.title")}
                                />
                            </h2>
                            <p className="mt-5 text-[1rem] leading-[1.76] text-ink-secondary">
                                {t("home.ecosystem.subtitle")}
                            </p>

                            <dl className="mt-10 divide-y divide-border border-y border-border">
                                <div className="py-6">
                                    <dt className="text-title font-semibold text-ink">
                                        {t("home.ecosystem.item1Title")}
                                    </dt>
                                    <dd className="mt-2 text-[0.9375rem] leading-[1.72] text-ink-muted">
                                        {t("home.ecosystem.item1Body")}
                                    </dd>
                                </div>
                                <div className="py-6">
                                    <dt className="text-title font-semibold text-ink">
                                        {t("home.ecosystem.item2Title")}
                                    </dt>
                                    <dd className="mt-2 text-[0.9375rem] leading-[1.72] text-ink-muted">
                                        {t("home.ecosystem.item2Body")}
                                    </dd>
                                </div>
                            </dl>
                        </ParallaxColumn>
                    </div>
                </div>
            </section>

            {/* Platform Proof Horizon & Sticky-Stacked Architectural Deck */}
            <section
                id="architecture"
                className="relative scroll-mt-[4.25rem] border-t border-border bg-canvas py-28 sm:py-36 lg:py-44"
            >
                <div className="mx-auto max-w-[1360px] px-6 sm:px-10 lg:px-14">
                    {/* Diagonal Cascading KPI Metrics Strip */}
                    <div
                        ref={metricsRef}
                        className="relative grid gap-10 border-b border-border pb-20 sm:grid-cols-2 lg:grid-cols-4 lg:gap-12 lg:pb-24"
                    >
                        {PLATFORM_METRICS.map((metric, idx) => (
                            <ParallaxColumn
                                key={metric.id}
                                scrollYProgress={metricsProgress}
                                yRange={computeCascadingColumnRange(
                                    idx,
                                    PLATFORM_METRICS.length,
                                    20,
                                )}
                            >
                                <p className="font-mono text-[2.75rem] leading-none font-semibold tracking-tight tabular-nums text-ink sm:text-[3.35rem]">
                                    <AnimatedMetricValue value={metric.value} />
                                </p>
                                <p className="mt-4 text-title font-semibold text-ink">
                                    {t(
                                        `home.architecture.metrics.${metric.id}Label`,
                                    )}
                                </p>
                                <p className="mt-2 text-body leading-[1.68] text-ink-muted">
                                    {t(
                                        `home.architecture.metrics.${metric.id}Desc`,
                                    )}
                                </p>
                            </ParallaxColumn>
                        ))}
                    </div>

                    {/* Sticky Editorial Left Column + Sticky-Stacked Architectural Deck Cards on the Right */}
                    <div
                        ref={deckRef}
                        className="relative mt-20 grid gap-12 lg:mt-28 lg:grid-cols-12 lg:gap-16 xl:gap-24"
                    >
                        <ScrollReveal className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
                            <p className="text-caption font-medium text-ink-muted">
                                {t("home.architecture.kicker")}
                            </p>
                            <h2
                                style={{
                                    fontSize: "clamp(1.75rem, 2.6vw, 2.4rem)",
                                    lineHeight: 1.18,
                                    textWrap: "balance",
                                }}
                                className="mt-3.5 font-bold tracking-[-0.025em] text-ink"
                            >
                                {t("home.architecture.title")}
                            </h2>
                            <p className="mt-5 text-[0.96875rem] leading-[1.74] text-ink-secondary">
                                {t("home.architecture.subtitle")}
                            </p>
                        </ScrollReveal>

                        <div className="space-y-6 pb-8 lg:col-span-8 lg:space-y-8 lg:pb-12">
                            {ARCHITECTURE_PILLARS.map((pillar, idx) => (
                                <StickyDeckCard
                                    key={pillar.id}
                                    index={idx}
                                    total={ARCHITECTURE_PILLARS.length}
                                    sectionProgress={deckProgress}
                                    className="rounded-2xl border border-border bg-surface-elevated p-8 shadow-subtle sm:p-10"
                                >
                                    <div className="grid gap-4 sm:grid-cols-12 sm:items-start sm:gap-8">
                                        <h3 className="text-heading font-semibold tracking-tight text-ink sm:col-span-5">
                                            {t(
                                                `home.architecture.pillars.${pillar.id}Title`,
                                            )}
                                        </h3>
                                        <p className="text-[0.96875rem] leading-[1.75] text-ink-secondary sm:col-span-7">
                                            {t(
                                                `home.architecture.pillars.${pillar.id}Body`,
                                            )}
                                        </p>
                                    </div>
                                </StickyDeckCard>
                            ))}
                        </div>
                    </div>
                </div>
            </section>
        </>
    );
};

export default HomeArchitectureSection;
