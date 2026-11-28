import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuthSession } from "@features/auth";
import Button from "@shared/ui/primitives/Button";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import { alipayService } from "../services/alipayService";
import { finishCheckout, savedCheckout } from "../utils/alipayCheckout";

/** Callback parameters are untrusted. Only query an order stored by this user's checkout session. */
export default function AlipayReturnPage() {
    const { t } = useTranslation();
    const { userInfo, sessionStatus, refresh } = useAuthSession();
    const [order, setOrder] = useState(null);
    const [checking, setChecking] = useState(false);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const userId = userInfo?.id;
    const requestVersion = useRef(0);

    useEffect(() => {
        const version = ++requestVersion.current;
        if (sessionStatus !== "authenticated" || !userId) return undefined;
        let tradeNo;
        try {
            tradeNo = savedCheckout(userId);
        } catch {
            return undefined;
        }
        if (!tradeNo) return undefined;
        const controller = new AbortController();
        setChecking(true);
        setFailed(false);
        setOrder(null);
        alipayService
            .reconcile(tradeNo, { signal: controller.signal })
            .then((data) => {
                if (requestVersion.current !== version) return;
                setOrder(data);
                if (["DELIVERED", "CLOSED", "REFUNDED"].includes(data.status))
                    finishCheckout(userId, data.productId);
                if (data.status === "DELIVERED") refresh();
            })
            .catch(() => {
                if (requestVersion.current === version) setFailed(true);
            })
            .finally(() => {
                if (requestVersion.current === version) setChecking(false);
            });
        return () => {
            requestVersion.current += 1;
            controller.abort();
        };
    }, [userId, sessionStatus, refresh, attempt]);

    let message = t("alipay.noOrder");
    if (failed) message = t("alipay.confirmFailed");
    else if (order && sessionStatus === "authenticated")
        message = t(`alipay.status.${order.status}`, {
            defaultValue: t("alipay.pending"),
        });
    if (sessionStatus === "checking" || checking)
        return <LoadingSpinner fullScreen text={t("alipay.confirming")} />;
    return (
        <main className="flex min-h-dvh items-center justify-center bg-canvas p-6">
            <section className="w-full max-w-md space-y-5 rounded-panel border border-border bg-surface-elevated p-8 text-center text-ink shadow-subtle">
                <div className="text-heading font-semibold tracking-tight text-ink">
                    {t("alipay.resultTitle")}
                </div>
                <div role="status" className="text-body leading-relaxed text-ink-muted">
                    {message}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    {sessionStatus === "authenticated" ? (
                        <Button
                            variant="outline"
                            onClick={() => setAttempt((value) => value + 1)}
                            className="rounded-full px-4"
                        >
                            {t("alipay.refresh")}
                        </Button>
                    ) : (
                        <Link
                            className="inline-flex h-10 items-center rounded-full border border-border bg-surface px-4 text-caption font-medium text-ink transition-colors hover:bg-surface-hover"
                            to="/login"
                        >
                            {t("alipay.signIn")}
                        </Link>
                    )}
                    <Link
                        className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-caption font-medium text-canvas transition-colors hover:bg-ink-secondary"
                        to="/app"
                    >
                        {t("alipay.back")}
                    </Link>
                </div>
            </section>
        </main>
    );
}
