import { useState } from "react";
import { Cloud, Laptop } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
    getPlatformLogoSrc,
    PUBLISHING_PLATFORMS,
} from "@features/platformIntegrations";

const CLOUD_PLAN_PLATFORMS = [
    { id: "local", nameKey: "blogPlans.localPlatform", available: true },
    ...PUBLISHING_PLATFORMS.filter((item) => item.scheduledSupported).map(
        (item) => ({
            id: item.id,
            nameKey: item.nameKey,
            available: true,
        }),
    ),
];

const LOCAL_PLAN_PLATFORMS = PUBLISHING_PLATFORMS.filter(
    (item) => !item.scheduledSupported,
).map((item) => ({
    id: item.id,
    nameKey: item.nameKey,
    available: false,
}));

const PlatformLogo = ({ platformId, name }) => {
    const [failed, setFailed] = useState(false);
    const logoSrc = getPlatformLogoSrc(platformId);

    return (
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-canvas p-1.5">
            {logoSrc && !failed ? (
                <img
                    src={logoSrc}
                    alt=""
                    className="h-full w-full object-contain"
                    loading="lazy"
                    decoding="async"
                    onError={() => setFailed(true)}
                />
            ) : (
                <span
                    aria-hidden="true"
                    className="text-body font-bold text-ink-muted"
                >
                    {name.slice(0, 1)}
                </span>
            )}
        </span>
    );
};

const PlanPlatformPicker = ({
    value = ["local"],
    onChange,
    disabled = false,
}) => {
    const { t } = useTranslation();
    const selected = new Set(value);
    const toggle = (id) => {
        if (id === "local" || disabled) return;
        const next = new Set(selected);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        onChange(["local", ...[...next].filter((item) => item !== "local")]);
    };

    const renderItem = ({ id, nameKey, available }, badgeKey) => {
        const checked = selected.has(id);
        const isDisabled = disabled || !available || id === "local";
        const name = t(nameKey);
        return (
            <label
                key={id}
                className={`flex min-h-14 items-center gap-2.5 rounded-xl border px-3 py-2 text-caption ${
                    checked
                        ? "border-border-strong bg-surface-muted text-ink"
                        : "border-border bg-canvas text-ink-secondary"
                } ${
                    isDisabled && id !== "local"
                        ? "cursor-not-allowed opacity-65"
                        : "cursor-pointer"
                }`}
                title={name}
            >
                <input
                    type="checkbox"
                    checked={checked}
                    disabled={isDisabled}
                    aria-label={name}
                    onChange={() => toggle(id)}
                    className="h-4 w-4 rounded border-border accent-ink outline-none"
                />
                <PlatformLogo platformId={id} name={name} />
                <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{name}</div>
                    <div className="truncate text-micro text-ink-muted">
                        {t(badgeKey)}
                    </div>
                </div>
            </label>
        );
    };

    return (
        <div
            className="space-y-3"
            aria-label={t("blogPlans.publishPlatforms")}
        >
            <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-micro font-medium text-ink-secondary">
                    <Cloud className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                    <span>{t("blogPlans.cloudTrackGroup")}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {CLOUD_PLAN_PLATFORMS.map((item) =>
                        renderItem(item, "blogPlans.cloudTrackBadge"),
                    )}
                </div>
            </div>

            <div className="space-y-1.5 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-micro text-ink-muted">
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
                        <Laptop className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("blogPlans.localTrackGroup")}
                    </span>
                    <span>{t("blogPlans.localTrackPlanNote")}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {LOCAL_PLAN_PLATFORMS.map((item) =>
                        renderItem(item, "blogPlans.localTrackBadge"),
                    )}
                </div>
            </div>
        </div>
    );
};

export default PlanPlatformPicker;
