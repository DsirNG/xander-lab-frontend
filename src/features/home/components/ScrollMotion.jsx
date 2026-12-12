import React, { useEffect, useRef, useState } from "react";
import {
    motion,
    useReducedMotion,
    useScroll,
    useSpring,
    useTransform,
} from "framer-motion";
import {
    EDITORIAL_EASE,
    PARALLAX_SPRING,
    interpolateMetricCount,
} from "../utils/scrollChoreography";
import { useDesktopParallaxEnabled } from "../hooks/useDesktopParallaxEnabled";

const supportsIntersectionObserver = () =>
    typeof window !== "undefined" &&
    typeof window.IntersectionObserver !== "undefined";

/**
 * Editorial scroll-reveal wrapper using compositor-only transform & opacity.
 * Degrades cleanly to zero-latency static rendering when prefers-reduced-motion
 * is active or in JSDOM environments without IntersectionObserver.
 */
export const ScrollReveal = ({
    children,
    className = "",
    delay = 0,
    distance = 28,
    duration = 0.72,
    as = "div",
    amount = 0.16,
}) => {
    const reduceMotion = useReducedMotion();
    const canObserve = supportsIntersectionObserver();
    const MotionTag = motion[as] || motion.div;

    if (reduceMotion || !canObserve) {
        const StaticTag = as;
        return <StaticTag className={className}>{children}</StaticTag>;
    }

    return (
        <MotionTag
            initial={{ opacity: 0, y: distance }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount, margin: "0px 0px -48px 0px" }}
            transition={{
                duration,
                delay,
                ease: EDITORIAL_EASE,
            }}
            className={className}
        >
            {children}
        </MotionTag>
    );
};

/**
 * Windowed optical parallax container for high-resolution photography.
 * Uses a positioned (`relative`) container so Framer Motion scroll offsets
 * compute accurately without warnings, scrubbed smoothly with spring inertia.
 */
export const ParallaxMediaFrame = ({
    children,
    className = "",
    innerClassName = "",
    offsetRange = ["-8%", "8%"],
    scaleRange = [1.09, 1.0],
}) => {
    const containerRef = useRef(null);
    const reduceMotion = useReducedMotion();
    const canObserve = supportsIntersectionObserver();

    const { scrollYProgress } = useScroll({
        target: containerRef,
        offset: ["start end", "end start"],
    });

    const smoothProgress = useSpring(scrollYProgress, PARALLAX_SPRING);
    const y = useTransform(smoothProgress, [0, 1], offsetRange);
    const scale = useTransform(smoothProgress, [0, 1], scaleRange);

    return (
        <div
            ref={containerRef}
            className={`relative overflow-hidden ${className}`}
        >
            {reduceMotion || !canObserve ? (
                <div className={`h-full w-full ${innerClassName}`}>
                    {children}
                </div>
            ) : (
                <motion.div
                    style={{ y, scale }}
                    className={`h-full w-full will-change-transform ${innerClassName}`}
                >
                    {children}
                </motion.div>
            )}
        </div>
    );
};

/**
 * Spring-damped differential-velocity scroll column/card.
 * Scrubs GPU-composited translateY (and optional translateX / scale) against a
 * parent track's `scrollYProgress` (or its own viewport travel if omitted).
 */
export const ParallaxColumn = ({
    children,
    className = "",
    as = "div",
    scrollYProgress: externalProgress,
    yRange = [0, 0],
    xRange = [0, 0],
    scaleRange = [1, 1],
    offset = ["start end", "end start"],
}) => {
    const selfRef = useRef(null);
    const desktopParallax = useDesktopParallaxEnabled();

    const { scrollYProgress: localProgress } = useScroll({
        target: selfRef,
        offset,
    });

    const activeProgress = externalProgress || localProgress;
    const smoothProgress = useSpring(activeProgress, PARALLAX_SPRING);

    const y = useTransform(smoothProgress, [0, 1], yRange);
    const x = useTransform(smoothProgress, [0, 1], xRange);
    const scale = useTransform(smoothProgress, [0, 1], scaleRange);

    const MotionTag = motion[as] || motion.div;

    if (!desktopParallax) {
        const StaticTag = as;
        return (
            <StaticTag ref={selfRef} className={`relative ${className}`}>
                {children}
            </StaticTag>
        );
    }

    return (
        <MotionTag
            ref={selfRef}
            style={{ y, x, scale }}
            className={`relative will-change-transform ${className}`}
        >
            {children}
        </MotionTag>
    );
};

/**
 * Sticky-stacked architectural card that pins at stepped vertical offsets on desktop
 * and subtly scales down as subsequent cards glide over it.
 */
export const StickyDeckCard = ({
    children,
    index,
    total,
    sectionProgress,
    className = "",
    topBasePx = 112,
    topStepPx = 24,
}) => {
    const desktopParallax = useDesktopParallaxEnabled();
    const smoothProgress = useSpring(sectionProgress, PARALLAX_SPRING);

    const depthBehindTop = Math.max(0, total - 1 - index);
    const targetMinScale = Math.max(0.93, 1 - depthBehindTop * 0.022);
    const startAt = total > 1 ? index / total : 0;

    const scale = useTransform(
        smoothProgress,
        [startAt, 1],
        [1, depthBehindTop > 0 ? targetMinScale : 1],
    );

    if (!desktopParallax) {
        return <article className={className}>{children}</article>;
    }

    return (
        <motion.article
            style={{
                scale,
                top: `${topBasePx + index * topStepPx}px`,
                transformOrigin: "top center",
            }}
            className={`lg:sticky will-change-transform ${className}`}
        >
            {children}
        </motion.article>
    );
};

/**
 * Scroll-triggered count-up numeral with tabular figure stability.
 * Renders final value immediately under reduced motion or non-IntersectionObserver environments.
 */
export const AnimatedMetricValue = ({ value, durationMs = 860 }) => {
    const reduceMotion = useReducedMotion();
    const canObserve = supportsIntersectionObserver();
    const spanRef = useRef(null);
    const [progress, setProgress] = useState(0);
    const hasAnimatedRef = useRef(false);

    useEffect(() => {
        if (reduceMotion || !canObserve) {
            return undefined;
        }

        const node = spanRef.current;
        if (!node || hasAnimatedRef.current) return undefined;

        let rafId = 0;
        const observer = new window.IntersectionObserver(
            (entries) => {
                const entry = entries[0];
                if (!entry?.isIntersecting || hasAnimatedRef.current) return;
                hasAnimatedRef.current = true;
                observer.disconnect();

                const startedAt = performance.now();
                const step = (now) => {
                    const elapsed = now - startedAt;
                    const nextProgress = Math.min(1, elapsed / durationMs);
                    setProgress(nextProgress);
                    if (nextProgress < 1) {
                        rafId = window.requestAnimationFrame(step);
                    }
                };
                rafId = window.requestAnimationFrame(step);
            },
            { threshold: 0.25 },
        );

        observer.observe(node);

        return () => {
            observer.disconnect();
            if (rafId) window.cancelAnimationFrame(rafId);
        };
    }, [canObserve, durationMs, reduceMotion]);

    const renderedValue =
        reduceMotion || !canObserve
            ? value
            : interpolateMetricCount(value, progress);

    return <span ref={spanRef}>{renderedValue}</span>;
};
