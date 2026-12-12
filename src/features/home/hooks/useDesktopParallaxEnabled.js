import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

const supportsIntersectionObserver = () =>
    typeof window !== "undefined" &&
    typeof window.IntersectionObserver !== "undefined";

/**
 * Enables bold staggered/opposing scroll offsets strictly on desktop (>= 1024px)
 * when prefers-reduced-motion is off, keeping mobile stacking 100% collision-free.
 */
export const useDesktopParallaxEnabled = () => {
    const reduceMotion = useReducedMotion();
    const canObserve = supportsIntersectionObserver();
    const [isDesktop, setIsDesktop] = useState(() => {
        if (
            typeof window === "undefined" ||
            typeof window.matchMedia !== "function"
        ) {
            return false;
        }
        return window.matchMedia("(min-width: 1024px)").matches;
    });

    useEffect(() => {
        if (
            typeof window === "undefined" ||
            typeof window.matchMedia !== "function"
        ) {
            return undefined;
        }
        const media = window.matchMedia("(min-width: 1024px)");
        const handleChange = (event) => setIsDesktop(event.matches);
        if (typeof media.addEventListener === "function") {
            media.addEventListener("change", handleChange);
            return () => media.removeEventListener("change", handleChange);
        }
        media.addListener(handleChange);
        return () => media.removeListener(handleChange);
    }, []);

    return Boolean(isDesktop && !reduceMotion && canObserve);
};
