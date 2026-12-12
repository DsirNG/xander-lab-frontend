(() => {
    const themeStorageKey = "dinqor.workspace.theme";
    const accentStorageKey = "dinqor.workspace.accent";
    let themeMode = "system";
    let accentColor = "mono";

    try {
        const storedTheme = window.localStorage.getItem(themeStorageKey);
        if (["light", "dark", "system"].includes(storedTheme)) {
            themeMode = storedTheme;
        }
        const storedAccent = window.localStorage.getItem(accentStorageKey);
        if (
            ["mono", "blue", "emerald", "violet", "amber", "rose"].includes(
                storedAccent,
            )
        ) {
            accentColor = storedAccent;
        }
    } catch {
        // Keep the defaults when local storage is unavailable.
    }

    let prefersDark = false;
    try {
        prefersDark =
            window.matchMedia?.("(prefers-color-scheme: dark)").matches ??
            false;
    } catch {
        // Fall back to the light theme when matchMedia is unavailable.
    }

    const resolvedTheme =
        themeMode === "system" ? (prefersDark ? "dark" : "light") : themeMode;
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.dataset.accent = accentColor;
    document.documentElement.style.colorScheme = resolvedTheme;
})();
