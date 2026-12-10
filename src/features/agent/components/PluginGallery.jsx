import { Check, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
    getCategoryText,
    getPluginName,
    getPluginText,
    groupPluginsByCategory,
    isComingSoon,
    matchesPluginQuery,
} from "./pluginCatalogModel";
import PluginIcon from "./PluginIcon";

const PluginCard = ({ plugin, onOpen }) => {
    const { t } = useTranslation();
    const comingSoon = isComingSoon(plugin);
    const name = getPluginName(t, plugin);
    return (
        <button
            type="button"
            onClick={() => onOpen(plugin.key)}
            aria-label={name}
            className="flex min-w-0 items-center gap-3.5 rounded-card border border-border bg-surface-elevated p-4 text-left shadow-subtle transition-colors duration-150 hover:border-border-strong"
        >
            <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-border-subtle bg-surface-muted/60 text-ink-secondary">
                <PluginIcon
                    pluginKey={plugin.key}
                    className={
                        plugin.key === "dinqor"
                            ? "h-10 w-10 rounded-lg"
                            : "h-8 w-8"
                    }
                />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-semibold text-ink">
                    {name}
                </span>
                <span className="mt-0.5 block truncate text-caption text-ink-muted">
                    {getPluginText(t, plugin.key, "description")}
                </span>
            </span>
            {comingSoon ? (
                <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-micro font-medium text-ink-faint">
                    {t("workspace.pluginsPage.catalog.comingSoon")}
                </span>
            ) : plugin.installed ? (
                <Check
                    className="h-4 w-4 shrink-0 text-success-fg"
                    aria-label={t("workspace.pluginsPage.installed")}
                />
            ) : (
                <Plus
                    className="h-4 w-4 shrink-0 text-ink-faint"
                    aria-hidden="true"
                />
            )}
        </button>
    );
};

const PluginGallery = ({ plugins = [], query = "", onOpen }) => {
    const { t } = useTranslation();
    const visible = plugins.filter((plugin) =>
        matchesPluginQuery(t, plugin, query),
    );
    const groups = groupPluginsByCategory(visible);

    if (!groups.length) {
        return (
            <div className="flex min-h-48 flex-col items-center justify-center text-center text-caption text-ink-muted">
                {t("workspace.pluginsPage.catalog.empty")}
            </div>
        );
    }

    return (
        <div className="space-y-6 pt-2">
            {groups.map((group) => (
                <section key={group.category}>
                    <h2 className="mb-2.5 text-body font-semibold text-ink">
                        {getCategoryText(t, group.category)}
                    </h2>
                    <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
                        {group.plugins.map((plugin) => (
                            <PluginCard
                                key={plugin.key}
                                plugin={plugin}
                                onOpen={onOpen}
                            />
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
};

export default PluginGallery;
