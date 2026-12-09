import { Check, ExternalLink, Loader2, ShieldAlert, X } from "lucide-react";
import { useState } from "react";
import { get } from "@api";
import {
    getPlatformConnectorInfo,
    markLocalPlatformSynced,
    openLocalPlatformLogin,
    syncArticleViaLocalConnector,
} from "@features/platformIntegrations";
import { CARD_TOOLS } from "./resultCardModel";
import { useTranslation } from "react-i18next";

const parseSummary = (approval) => {
    if (
        approval?.summary &&
        typeof approval.summary === "object" &&
        !Array.isArray(approval.summary)
    ) {
        return approval.summary;
    }
    if (!approval?.summaryJson) return {};
    try {
        return JSON.parse(approval.summaryJson);
    } catch {
        return {};
    }
};

/** Presents a durable, owner-scoped approval request inside an agent timeline. */
const AgentApprovalCard = ({ approval, deciding, onDecision }) => {
    const { t } = useTranslation();
    const summary = parseSummary(approval);
    const tool =
        t(`agentCards.${CARD_TOOLS[summary.tool || approval?.toolName] || "tool"}`);
    const reason = summary.reason;
    const locationApproval = approval?.toolName === "get_user_location";
    const localPublishApproval =
        approval?.toolName === "publish_post" &&
        summary?.deliveryTrack === "local_connector" &&
        summary?.args?.postId &&
        summary?.args?.platform;
    const [requestingLocation, setRequestingLocation] = useState(false);
    const [syncingLocal, setSyncingLocal] = useState(false);
    const [localError, setLocalError] = useState("");
    const [needsLocalLogin, setNeedsLocalLogin] = useState(false);
    const busy = Boolean(deciding || requestingLocation || syncingLocal);

    if (!approval?.id) return null;

    const approveLocalPublish = async () => {
        const postId = summary.args.postId;
        const platform = summary.args.platform;
        setSyncingLocal(true);
        setLocalError("");
        setNeedsLocalLogin(false);
        try {
            const connector = await getPlatformConnectorInfo();
            if (!connector.available || !connector.localSyncSupported) {
                setLocalError(
                    t("blog.agentChat.approval.localExtensionMissing"),
                );
                return;
            }
            const raw = await get(
                `/api/blog/posts/mine/${postId}`,
                undefined,
                { _silent: true },
            );
            const article = raw?.data ?? raw;
            if (!article?.title || !article?.content) {
                await onDecision(approval.id, true, "", null, {
                    ok: false,
                    errorMessage: t(
                        "blog.agentChat.approval.localArticleUnavailable",
                    ),
                });
                return;
            }
            const synced = await syncArticleViaLocalConnector(
                platform,
                article,
                { mode: "draft" },
            );
            markLocalPlatformSynced(postId, platform);
            await onDecision(approval.id, true, "", null, {
                ok: true,
                deliveryMode: synced?.deliveryMode || "api_draft",
                url: synced?.url || null,
            });
        } catch (error) {
            const code = error?.code || "";
            if (code === "NOT_LOGGED_IN" || code === "UNAUTHORIZED") {
                setNeedsLocalLogin(true);
                setLocalError(t("blog.agentChat.approval.localLoginRequired"));
                return;
            }
            await onDecision(approval.id, true, "", null, {
                ok: false,
                errorMessage:
                    String(error?.message || "").slice(0, 280) ||
                    t("blog.agentChat.approval.localSyncFailed"),
            });
        } finally {
            setSyncingLocal(false);
        }
    };

    const approve = async () => {
        if (localPublishApproval) return approveLocalPublish();
        if (!locationApproval) return onDecision(approval.id, true);
        if (!navigator.geolocation) {
            return onDecision(
                approval.id,
                false,
                t("blog.agentChat.approval.locationUnsupported"),
            );
        }
        setRequestingLocation(true);
        try {
            navigator.geolocation.getCurrentPosition(
                async ({ coords }) => {
                    try {
                        await onDecision(approval.id, true, "", {
                            latitude: coords.latitude,
                            longitude: coords.longitude,
                        });
                    } finally {
                        setRequestingLocation(false);
                    }
                },
                async (error) => {
                    try {
                        const message =
                            error.code === error.PERMISSION_DENIED
                                ? t("blog.agentChat.approval.locationDenied")
                                : t("blog.agentChat.approval.locationUnavailable");
                        await onDecision(approval.id, false, message);
                    } finally {
                        setRequestingLocation(false);
                    }
                },
                {
                    enableHighAccuracy: false,
                    timeout: 10_000,
                    maximumAge: 300_000,
                },
            );
        } catch {
            setRequestingLocation(false);
            return onDecision(
                approval.id,
                false,
                t("blog.agentChat.approval.locationUnavailable"),
            );
        }
    };

    const reject = () =>
        onDecision(
            approval.id,
            false,
            locationApproval
                ? t("blog.agentChat.approval.locationDenied")
                : "",
        );

    return (
        <section
            className="rounded-card border border-warning/35 bg-warning-soft px-4 py-3 text-body text-ink"
            aria-live="polite"
        >
            <div className="flex items-start gap-3">
                <ShieldAlert
                    className="mt-0.5 h-5 w-5 shrink-0 text-warning"
                    aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                    <div className="text-title">
                        {locationApproval
                            ? t("blog.agentChat.approval.locationTitle")
                            : t("blog.agentChat.approval.title")}
                    </div>
                    <div className="mt-1 text-caption text-ink-secondary">
                        {locationApproval
                            ? t("blog.agentChat.approval.locationDescription")
                            : reason ||
                              t("blog.agentChat.approval.description", { tool })}
                    </div>
                    {!locationApproval && (
                        <div className="mt-1 text-micro text-ink-muted">
                            {t("blog.agentChat.approval.tool", { tool })}
                        </div>
                    )}
                    {summary.args ? <details className="mt-2 text-caption text-ink-muted"><summary>{t('agentCards.details')}</summary><pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(summary.args, null, 2)}</pre></details> : null}
                    {localError ? (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-danger-soft px-3 py-2 text-caption text-danger-fg">
                            <span>{localError}</span>
                            {needsLocalLogin && localPublishApproval ? (
                                <button
                                    type="button"
                                    onClick={() =>
                                        openLocalPlatformLogin(
                                            summary.args.platform,
                                        ).catch(() => {})
                                    }
                                    className="inline-flex items-center gap-1 rounded-md border border-danger/30 bg-canvas px-2 py-1 text-micro font-medium text-ink hover:bg-surface-muted"
                                >
                                    <ExternalLink
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                    />
                                    {t("blog.agentChat.approval.openLocalLogin")}
                                </button>
                            ) : null}
                        </div>
                    ) : null}
                    <div className="mt-3 flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={approve}
                            disabled={busy}
                            className="inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3 text-caption font-semibold text-canvas transition-colors hover:bg-ink-secondary disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {busy ? (
                                <Loader2
                                    className="h-4 w-4 animate-spin"
                                    aria-hidden="true"
                                />
                            ) : (
                                <Check className="h-4 w-4" aria-hidden="true" />
                            )}
                            {locationApproval
                                ? t("blog.agentChat.approval.allowLocation")
                                : localPublishApproval
                                  ? t("blog.agentChat.approval.approveLocalPublish")
                                  : t("blog.agentChat.approval.approve")}
                        </button>
                        <button
                            type="button"
                            onClick={reject}
                            disabled={busy}
                            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-canvas px-3 text-caption font-semibold text-ink-secondary transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            <X className="h-4 w-4" aria-hidden="true" />
                            {locationApproval
                                ? t("blog.agentChat.approval.useCity")
                                : t("blog.agentChat.approval.reject")}
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default AgentApprovalCard;
