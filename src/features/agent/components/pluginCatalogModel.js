import {
    CalendarDays,
    Feather,
    Github,
    HardDrive,
    ListChecks,
    Mail,
    NotebookText,
} from "lucide-react";

/** Plugin catalog helpers. The server returns keys only; all texts live in i18n. */

export const CATALOG_CATEGORIES = [
    "creation",
    "development",
    "productivity",
    "communication",
];

export const PLUGIN_ICONS = {
    dinqor: Feather,
    github: Github,
    gmail: Mail,
    google_calendar: CalendarDays,
    google_drive: HardDrive,
    notion: NotebookText,
    linear: ListChecks,
};

const I18N_ROOT = "workspace.pluginsPage.catalog";

export const isComingSoon = (plugin) => plugin?.status === "COMING_SOON";

export const isWriteCapability = (capability) => capability?.access === "WRITE";

export const hasWriteCapability = (plugin) =>
    (plugin?.capabilities || []).some(isWriteCapability);

/** Texts for a plugin key: name / description / developer / example prompts. */
export const getPluginText = (t, key, field) => {
    const full = `${I18N_ROOT}.items.${key}.${field}`;
    const value = t(full, { defaultValue: "" });
    return !value || value === full ? "" : value;
};

export const getPluginName = (t, plugin) =>
    getPluginText(t, plugin.key, "name") || plugin.key;

export const getPluginExamples = (t, plugin) =>
    [1, 2, 3]
        .map((index) => getPluginText(t, plugin.key, `example${index}`))
        .filter(Boolean);

export const isOAuthPlugin = (plugin) => plugin?.kind === "OAUTH";

/** Capability label: `<key>.label` (new shape) or the flat `<key>` string. */
export const getCapabilityText = (t, capabilityKey) => {
    const base = `${I18N_ROOT}.capabilities.${capabilityKey}`;
    const label = t(`${base}.label`, { defaultValue: "" });
    if (label && label !== `${base}.label`) return label;
    return t(base, { defaultValue: capabilityKey });
};

/** Optional capability description (`<key>.description`), else "". */
export const getCapabilityDescription = (t, capabilityKey) => {
    const full = `${I18N_ROOT}.capabilities.${capabilityKey}.description`;
    const value = t(full, { defaultValue: "" });
    return !value || value === full ? "" : value;
};

export const getCategoryText = (t, category) =>
    t(`${I18N_ROOT}.categories.${category}`, { defaultValue: category });

/** READ capabilities are pre-selected when installing. */
export const getDefaultSelection = (plugin) =>
    (plugin?.capabilities || [])
        .filter((capability) => !isWriteCapability(capability))
        .map((capability) => capability.key);

export const matchesPluginQuery = (t, plugin, query) => {
    const needle = (query || "").trim().toLowerCase();
    if (!needle) return true;
    const text = [
        plugin.key,
        getPluginName(t, plugin),
        getPluginText(t, plugin.key, "description"),
    ]
        .join(" ")
        .toLowerCase();
    return text.includes(needle);
};

export const groupPluginsByCategory = (plugins) => {
    const groups = CATALOG_CATEGORIES.map((category) => ({
        category,
        plugins: plugins.filter((plugin) => plugin.category === category),
    }));
    return groups.filter((group) => group.plugins.length > 0);
};
