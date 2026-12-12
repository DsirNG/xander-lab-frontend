import { useRef, useState } from "react";
import { ArrowLeft, Check, ChevronRight, Settings, Trash2, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToast } from "@shared/hooks/useToast";
import Button from "@shared/ui/primitives/Button";
import Drawer from "@shared/ui/overlays/Drawer";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import { agentPluginService } from "../services/agentPluginService";
import {
    getCapabilityDescription,
    getCapabilityText,
    getCategoryText,
    getDefaultSelection,
    getPluginExamples,
    getPluginName,
    getPluginText,
    hasWriteCapability,
    isComingSoon,
    isOAuthPlugin,
    isWriteCapability,
} from "./pluginCatalogModel";
import PluginIcon from "./PluginIcon";

const ROOT = "workspace.pluginsPage.catalog";

const PluginDetail = ({ plugin, onBack, onChanged, onTry, embedded = false }) => {
    const { t } = useTranslation();
    const toast = useToast();
    const [consentMode, setConsentMode] = useState(null); // "install" | "settings"
    const [selected, setSelected] = useState([]);
    const [saving, setSaving] = useState(false);
    const [confirmUninstall, setConfirmUninstall] = useState(false);
    const [removing, setRemoving] = useState(false);
    const redirectingRef = useRef(false);

    const name = getPluginName(t, plugin);
    const examples = getPluginExamples(t, plugin);
    const comingSoon = isComingSoon(plugin);
    const capabilities = plugin.capabilities || [];
    const granted = new Set(plugin.grantedCapabilities || []);
    const oauth = isOAuthPlugin(plugin);

    const openConsent = (mode) => {
        setSelected(
            mode === "settings"
                ? capabilities
                      .map((capability) => capability.key)
                      .filter((key) => granted.has(key))
                : getDefaultSelection(plugin),
        );
        setConsentMode(mode);
    };

    const closeConsent = () => {
        if (saving) return;
        setConsentMode(null);
    };

    const toggleCapability = (key) =>
        setSelected((current) =>
            current.includes(key)
                ? current.filter((item) => item !== key)
                : [...current, key],
        );

    const submitConsent = async (event) => {
        event.preventDefault();
        if (!selected.length || saving) return;
        setSaving(true);
        // Open the authorization tab synchronously inside the submit gesture
        // so browser popup blockers allow it; close it if no OAuth hop is needed.
        const authTab = oauth ? window.open("", "_blank") : null;
        try {
            const saved =
                consentMode === "settings"
                    ? await agentPluginService.updatePlugin(
                          plugin.key,
                          selected,
                      )
                    : await agentPluginService.installPlugin(
                          plugin.key,
                          selected,
                      );
            if (saved?.authorizationUrl) {
                if (authTab && !authTab.closed) {
                    try {
                        authTab.opener = null;
                    } catch {
                        // Ignore read-only opener implementations.
                    }
                    authTab.location.replace(saved.authorizationUrl);
                    setConsentMode(null);
                    return;
                }
                // Fallback when the browser blocks opening a new tab.
                redirectingRef.current = true;
                window.location.assign(saved.authorizationUrl);
                return;
            }
            if (authTab && !authTab.closed) authTab.close();
            onChanged?.(plugin.key, saved);
            setConsentMode(null);
        } catch (saveError) {
            if (authTab && !authTab.closed) authTab.close();
            toast.error(
                saveError?.message ||
                    t(
                        consentMode === "settings"
                            ? `${ROOT}.updateFailed`
                            : `${ROOT}.installFailed`,
                    ),
            );
        } finally {
            if (!redirectingRef.current) setSaving(false);
        }
    };

    const submitUninstall = async () => {
        if (removing) return;
        setRemoving(true);
        try {
            await agentPluginService.uninstallPlugin(plugin.key);
            onChanged?.(plugin.key, {
                installed: false,
                grantedCapabilities: [],
                installedAt: null,
                connectedAccount: null,
            });
        } catch (removeError) {
            toast.error(removeError?.message || t(`${ROOT}.uninstallFailed`));
        } finally {
            setRemoving(false);
            setConfirmUninstall(false);
        }
    };

    const infoRows = [
        [t(`${ROOT}.infoCategory`), getCategoryText(t, plugin.category)],
        [t(`${ROOT}.infoVersion`), plugin.version || "-"],
        [
            t(`${ROOT}.infoDeveloper`),
            getPluginText(t, plugin.key, "developer") || "-",
        ],
    ];

    const consentFormBody = (
        <form
            id="agent-plugin-consent-form"
            onSubmit={submitConsent}
            className="space-y-4"
        >
            <p className="text-caption text-ink-secondary">
                {t(`${ROOT}.consentHint`)}
            </p>
            <fieldset className="space-y-2 rounded-card border border-border-subtle bg-surface p-3.5">
                <legend className="px-1 text-caption font-semibold text-ink-secondary">
                    {t(`${ROOT}.capabilitiesTitle`)}
                </legend>
                {capabilities.map((capability) => (
                    <label
                        key={capability.key}
                        className="flex cursor-pointer items-center gap-2 text-caption text-ink"
                    >
                        <input
                            type="checkbox"
                            checked={selected.includes(capability.key)}
                            disabled={saving}
                            onChange={() => toggleCapability(capability.key)}
                            className="h-4 w-4 rounded border-border accent-accent"
                        />
                        <span className="min-w-0 flex-1">
                            {getCapabilityText(t, capability.key)}
                            {getCapabilityDescription(t, capability.key) ? (
                                <span className="mt-0.5 block text-micro text-ink-muted">
                                    {getCapabilityDescription(
                                        t,
                                        capability.key,
                                    )}
                                </span>
                            ) : null}
                        </span>
                        {isWriteCapability(capability) ? (
                            <span className="rounded-md bg-warning-soft px-1.5 py-0.5 text-micro font-medium text-warning-fg">
                                {t(`${ROOT}.writeBadge`)}
                            </span>
                        ) : null}
                    </label>
                ))}
            </fieldset>
            {!selected.length ? (
                <p className="text-micro text-danger-fg">
                    {t(`${ROOT}.selectAtLeastOne`)}
                </p>
            ) : null}
            {oauth ? (
                <p className="rounded-control border border-border-subtle bg-surface px-3 py-2.5 text-micro text-ink-secondary">
                    {t(`${ROOT}.oauthRedirectHint`)}
                </p>
            ) : null}
            {hasWriteCapability(plugin) ? (
                <p className="rounded-control border border-warning/30 bg-warning-soft px-3 py-2.5 text-micro text-warning-fg">
                    {t(`${ROOT}.riskNotice`)}
                </p>
            ) : null}
        </form>
    );

    const consentActions = (
        <>
            <Button variant="ghost" disabled={saving} onClick={closeConsent}>
                {t("common.cancel")}
            </Button>
            <Button
                type="submit"
                form="agent-plugin-consent-form"
                variant="ink"
                icon={Check}
                loading={saving}
                disabled={!selected.length}
            >
                {consentMode === "settings"
                    ? t("common.save")
                    : t(`${ROOT}.install`)}
            </Button>
        </>
    );

    if (embedded && consentMode) {
        return (
            <div className="space-y-5">
                <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
                    <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        icon={ArrowLeft}
                        disabled={saving}
                        onClick={closeConsent}
                    >
                        {t("common.goBack")}
                    </Button>
                    <h2 className="text-body font-semibold text-ink">
                        {t(
                            consentMode === "settings"
                                ? `${ROOT}.settingsTitle`
                                : `${ROOT}.installTitle`,
                            { name },
                        )}
                    </h2>
                </div>
                {consentFormBody}
                <div className="flex items-center justify-end gap-2 border-t border-border-subtle pt-4">
                    {consentActions}
                </div>
            </div>
        );
    }

    return (
        <div
            className={
                embedded
                    ? "space-y-6"
                    : "mx-auto max-w-3xl space-y-6 pt-2"
            }
        >
            {!embedded ? (
                <nav
                    aria-label={t(`${ROOT}.breadcrumb`)}
                    className="flex items-center gap-1 text-caption text-ink-muted"
                >
                    <button
                        type="button"
                        onClick={onBack}
                        className="rounded-md px-1 hover:text-ink"
                    >
                        {t(`${ROOT}.breadcrumbRoot`)}
                    </button>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="font-medium text-ink">{name}</span>
                </nav>
            ) : null}

            <div className="flex flex-wrap items-start gap-4">
                <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-border-subtle bg-surface-muted/60 text-ink-secondary">
                    <PluginIcon
                        pluginKey={plugin.key}
                        className={
                            plugin.key === "dinqor"
                                ? "h-12 w-12 rounded-xl"
                                : "h-10 w-10"
                        }
                    />
                </span>
                <div className="min-w-0 flex-1">
                    <h1 className="text-display font-semibold tracking-tight text-ink">
                        {name}
                    </h1>
                    <div className="mt-0.5 text-caption text-ink-muted">
                        {getPluginText(t, plugin.key, "developer")}
                    </div>
                    <p className="mt-2 text-body text-ink-secondary">
                        {getPluginText(t, plugin.key, "description")}
                    </p>
                    {plugin.installed && plugin.connectedAccount ? (
                        <p className="mt-1.5 text-caption text-ink-muted">
                            {t(`${ROOT}.connectedAccount`, {
                                account: plugin.connectedAccount,
                            })}
                        </p>
                    ) : null}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {comingSoon ? (
                        <span className="rounded-full bg-surface-muted px-3 py-1 text-caption font-medium text-ink-faint">
                            {t(`${ROOT}.comingSoon`)}
                        </span>
                    ) : plugin.installed ? (
                        <>
                            <Button
                                variant="outline"
                                size="sm"
                                icon={Settings}
                                onClick={() => openConsent("settings")}
                            >
                                {t(`${ROOT}.settings`)}
                            </Button>
                            <Button
                                variant="ink"
                                size="sm"
                                icon={Play}
                                disabled={!examples.length}
                                onClick={() => onTry?.(examples[0])}
                            >
                                {t(`${ROOT}.tryNow`)}
                            </Button>
                            <Button
                                variant="ghost"
                                size="sm"
                                icon={Trash2}
                                className="text-ink-muted hover:bg-danger-soft hover:text-danger"
                                onClick={() => setConfirmUninstall(true)}
                                title={t(`${ROOT}.uninstall`)}
                                aria-label={t(`${ROOT}.uninstall`)}
                            />
                        </>
                    ) : (
                        <Button
                            variant="ink"
                            size="sm"
                            onClick={() => openConsent("install")}
                        >
                            {t(`${ROOT}.install`)}
                        </Button>
                    )}
                </div>
            </div>

            {examples.length ? (
                <section>
                    <h2 className="mb-2 text-body font-semibold text-ink">
                        {t(`${ROOT}.examples`)}
                    </h2>
                    <div className="space-y-2">
                        {examples.map((example) => (
                            <div
                                key={example}
                                className="rounded-card border border-border bg-surface-elevated px-3.5 py-2.5 text-caption text-ink-secondary"
                            >
                                {example}
                            </div>
                        ))}
                    </div>
                </section>
            ) : null}

            {capabilities.length ? (
                <section>
                    <h2 className="mb-2 text-body font-semibold text-ink">
                        {t(`${ROOT}.capabilitiesTitle`)}
                    </h2>
                    <ul className="divide-y divide-border-subtle rounded-card border border-border bg-surface-elevated">
                        {capabilities.map((capability) => (
                            <li
                                key={capability.key}
                                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-caption text-ink"
                            >
                                <span className="min-w-0">
                                    <span className="block truncate">
                                        {getCapabilityText(t, capability.key)}
                                    </span>
                                    {getCapabilityDescription(
                                        t,
                                        capability.key,
                                    ) ? (
                                        <span className="mt-0.5 block text-micro text-ink-muted">
                                            {getCapabilityDescription(
                                                t,
                                                capability.key,
                                            )}
                                        </span>
                                    ) : null}
                                </span>
                                <span className="flex shrink-0 items-center gap-2">
                                    {isWriteCapability(capability) ? (
                                        <span className="rounded-md bg-warning-soft px-1.5 py-0.5 text-micro font-medium text-warning-fg">
                                            {t(`${ROOT}.writeBadge`)}
                                        </span>
                                    ) : null}
                                    {plugin.installed &&
                                    granted.has(capability.key) ? (
                                        <Check
                                            className="h-4 w-4 text-success-fg"
                                            aria-label={t(`${ROOT}.granted`)}
                                        />
                                    ) : null}
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}

            <section>
                <h2 className="mb-2 text-body font-semibold text-ink">
                    {t(`${ROOT}.infoTitle`)}
                </h2>
                <dl className="divide-y divide-border-subtle rounded-card border border-border bg-surface-elevated">
                    {infoRows.map(([label, value]) => (
                        <div
                            key={label}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-caption"
                        >
                            <dt className="text-ink-muted">{label}</dt>
                            <dd className="font-medium text-ink">{value}</dd>
                        </div>
                    ))}
                </dl>
            </section>

            {!embedded ? (
                <Drawer
                    isOpen={Boolean(consentMode)}
                    onClose={closeConsent}
                    title={t(
                        consentMode === "settings"
                            ? `${ROOT}.settingsTitle`
                            : `${ROOT}.installTitle`,
                        { name },
                    )}
                    width="max-w-lg"
                    footer={consentActions}
                >
                    {consentFormBody}
                </Drawer>
            ) : null}

            <ConfirmModal
                isOpen={confirmUninstall}
                onClose={() => !removing && setConfirmUninstall(false)}
                onConfirm={submitUninstall}
                confirming={removing}
                title={t(`${ROOT}.uninstall`)}
                message={t(
                    oauth
                        ? `${ROOT}.uninstallConfirmOauth`
                        : `${ROOT}.uninstallConfirm`,
                    { name },
                )}
                confirmText={t(`${ROOT}.uninstall`)}
                cancelText={t("common.cancel")}
                danger
            />
        </div>
    );
};

export default PluginDetail;
