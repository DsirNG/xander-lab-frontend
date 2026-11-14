import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuthSession } from "@features/auth";
import Button from "@shared/ui/primitives/Button";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import { miniPaymentService } from "../services/miniPaymentService";
import { pointsService, formatPoints } from "../services/pointsService";
import { activeTier, canBuyTier, money } from "../utils/miniPayment";
import MiniPaymentQrModal from "./MiniPaymentQrModal";

function SubscriptionContent({ userInfo, refresh }) {
    const { t, i18n } = useTranslation();
    const [data, setData] = useState(null);
    const [error, setError] = useState(false);
    const [loading, setLoading] = useState(false);
    const [target, setTarget] = useState(null);
    const request = useRef(null);
    const load = useCallback(async () => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setLoading(true);
        setError(false);
        try {
            const [catalog, wallet] = await Promise.all([
                miniPaymentService.catalog({ signal: controller.signal }),
                pointsService.overview({ signal: controller.signal, _silent: true, dedupe: false }),
            ]);
            if (!controller.signal.aborted) setData({ catalog, wallet });
        } catch {
            if (!controller.signal.aborted) setError(true);
        } finally { if (!controller.signal.aborted) setLoading(false); }
    }, []);
    useEffect(() => { void load(); return () => request.current?.abort(); }, [load]);
    const onPaid = useCallback(async () => { await Promise.all([load(), refresh()]); }, [load, refresh]);
    const tier = activeTier(userInfo?.tier, userInfo?.tierExpiresAt);
    if (!data && !error) return <LoadingSpinner fullScreen />;
    if (!data) return <div role="alert" className="space-y-3"><div>{t("webAccount.loadFailed")}</div><Button loading={loading} onClick={load}>{t("webAccount.retry")}</Button></div>;
    return (
        <section className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div><div className="text-caption text-ink-muted">{t("webAccount.currentPlan")}</div><div className="text-display text-ink">{tier}</div><div className="text-caption text-ink-muted">{tier !== "FREE" && userInfo?.tierExpiresAt ? t("webAccount.expires", { date: userInfo.tierExpiresAt.slice(0, 10) }) : t("webAccount.freePlan")}</div></div>
                <Button variant="ghost" loading={loading} onClick={onPaid}>{t("webAccount.refresh")}</Button>
            </div>
            {error ? <div role="alert" className="text-caption text-danger-fg">{t("webAccount.loadFailed")}</div> : null}
            <div className="grid gap-3 sm:grid-cols-3">
                {[ ["balance", data.wallet.balance], ["subscriptionBalance", data.wallet.subscriptionBalance], ["permanentBalance", data.wallet.permanentBalance] ].map(([key, value]) => <div key={key} className="rounded-card border border-border p-3"><div className="text-caption text-ink-muted">{t(`webAccount.${key}`)}</div><div className="text-title text-ink">{formatPoints(value)}</div></div>)}
            </div>
            {data.wallet.nextExpiry ? <div className="text-caption text-ink-muted">{t("webAccount.pointsExpiry", { date: data.wallet.nextExpiry.slice(0, 10) })}</div> : null}
            {!data.catalog.enabled ? <div role="status" className="text-body text-ink-muted">{t("webAccount.unavailable")}</div> : null}
            {["subscription", "points"].map(kind => <div key={kind} className="space-y-3">
                <div className="text-title text-ink">{t(kind === "points" ? "webAccount.pointsCards" : "webAccount.choosePlan")}</div>
                {kind === "points" ? <div className="text-caption text-ink-muted">{t("webAccount.pointsRule")}</div> : null}
                <div className="grid gap-3 sm:grid-cols-2">
                    {data.catalog.products.filter(product => (product.kind || "subscription") === kind).map(product => {
                        const allowed = kind === "points" ? tier !== "FREE" : canBuyTier(tier, product.tier);
                        return <article key={product.productId} className="min-w-0 space-y-3 rounded-card border border-border bg-canvas p-4">
                            <div className="text-title text-ink">{kind === "points" ? t("webAccount.pointsQuantity", { points: product.points ?? 0 }) : product.tier}</div>
                            <div className="text-display text-ink">{money(product.goodsPrice, i18n.language)}</div>
                            {kind !== "points" ? <><div className="text-caption text-ink-muted">{t("webAccount.duration", { days: product.durationDays })}</div><div className="text-caption text-ink-muted">{t("webAccount.planPoints", { points: product.points ?? 0 })}</div></> : null}
                            <Button block disabled={!allowed || !data.catalog.enabled} onClick={() => setTarget({ productId: product.productId })}>{!allowed ? t(kind === "points" ? "webAccount.subscriberOnly" : tier === product.tier ? "webAccount.currentPlan" : "webAccount.upgradeOnly") : t("webAccount.scanPay")}</Button>
                        </article>;
                    })}
                </div>
            </div>)}
            {target ? <MiniPaymentQrModal target={target} onClose={() => setTarget(null)} onPaid={onPaid} /> : null}
        </section>
    );
}
export default function MiniSubscriptionPanel() {
    const { userInfo, refresh } = useAuthSession();
    return <SubscriptionContent key={userInfo?.id} userInfo={userInfo} refresh={refresh} />;
}
