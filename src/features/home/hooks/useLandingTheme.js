import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { resolveNextTheme } from "../utils/showcaseData";

const THEME_STORAGE_KEY = "dinqor.workspace.theme";

const readInitialTheme = () => {
    if (typeof window === "undefined") return "light";
    try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === "light" || stored === "dark") return stored;
    } catch {
        // Ignore storage read failures in restricted contexts.
    }
    const attr = document.documentElement.dataset.theme;
    if (attr === "light" || attr === "dark") return attr;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
};

/**
 * Self-contained theme state for the public landing page, synchronized with
 * the workspace's `dinqor.workspace.theme` preference without deep-importing
 * from `@features/workspace`.
 */
export const useLandingTheme = () => {
    const [theme, setTheme] = useState(readInitialTheme);

    useLayoutEffect(() => {
        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = theme;
    }, [theme]);

    useEffect(() => {
        try {
            window.localStorage.setItem(THEME_STORAGE_KEY, theme);
        } catch {
            // Keep session-only state when localStorage is unavailable.
        }
    }, [theme]);

    const toggleTheme = useCallback(() => {
        setTheme((current) => resolveNextTheme(current));
    }, []);

    return { theme, toggleTheme };
};
