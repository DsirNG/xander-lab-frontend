import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "@shared/ui/overlays/Modal";
import Button from "@shared/ui/primitives/Button";
import { miniPaymentService } from "../services/miniPaymentService";

export default function MiniPaymentQrModal({ target, onClose, onPaid }) {
    const { t } = useTranslation();
    const [attempt, setAttempt] = useState(0);
    const [qr, setQr] = useState(null);
    const [state, setState] = useState("loading");
    const [failure, setFailure] = useState("");
    const callback = useRef(onPaid);
    useEffect(() => { callback.current = onPaid; }, [onPaid]);
    const { productId, quantity = 1, outTradeNo } = target;
    useEffect(() => {
        const controller = new AbortController();
        let timer;
        let expiry;
        let checking = false;
        let finished = false;
        const config = { signal: controller.signal };
        const check = async (ticket) => {
            if (checking || finished || controller.signal.aborted || document.visibilityState === "hidden") return;
            checking = true;
            try {
                const intent = await miniPaymentService.handoff(ticket, config);
                if (!intent.outTradeNo || controller.signal.aborted) return;
                // A handoff is navigation metadata. Only the owned payment order can confirm delivery.
                const order = await miniPaymentService.reconcile(intent.outTradeNo, config);
                if (controller.signal.aborted) return;
                if (order.status === "DELIVERED") {
                    finished = true;
                    clearTimeout(expiry);
                    setState("paid");
                    await callback.current?.();
                } else if (["EXPIRED", "FAILED", "REFUNDED"].includes(order.status)) {
                    finished = true;
                    setState("closed");
                }
                setFailure("");
            } catch (error) {
                if (controller.signal.aborted) return;
                if (error?.response?.status === 404) { finished = true; setState("expired"); }
                else setFailure("checkFailed");
            } finally { checking = false; }
        };
        let currentTicket;
        const resume = () => { if (currentTicket) void check(currentTicket); };
        setState("loading");
        setFailure("");
        setQr(null);
        miniPaymentService.createHandoff({ productId, quantity, ...(outTradeNo ? { outTradeNo } : {}) }, config)
            .then((created) => {
                if (controller.signal.aborted) return;
                currentTicket = created.ticket;
                setQr(created.qrCode);
                setState("waiting");
                expiry = setTimeout(() => {
                    finished = true;
                    controller.abort();
                    setState("expired");
                }, Math.max(0, created.expiresAt - (created.serverNow ?? Date.now())));
                const poll = async () => {
                    await check(created.ticket);
                    if (!finished && !controller.signal.aborted) timer = setTimeout(poll, 5000);
                };
                void poll();
            })
            .catch(() => { if (!controller.signal.aborted) setState("error"); });
        document.addEventListener("visibilitychange", resume);
        window.addEventListener("focus", resume);
        return () => {
            finished = true;
            controller.abort();
            clearTimeout(timer);
            clearTimeout(expiry);
            document.removeEventListener("visibilitychange", resume);
            window.removeEventListener("focus", resume);
        };
    }, [productId, quantity, outTradeNo, attempt]);
    return (
        <Modal isOpen onClose={onClose} title={t("webAccount.scanPay")} width="max-w-md" height={520} bodyScrollable={false}>
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                {state === "loading" ? (
                    <div
                        className="flex h-56 w-56 max-w-full flex-col items-center justify-center gap-3 rounded-card border border-border-subtle bg-surface/60 p-5"
                        aria-busy="true"
                        aria-label={t("webAccount.qrLoading")}
                    >
                        <div className="h-36 w-36 animate-pulse rounded-xl bg-ink-muted/10" />
                        <div className="h-2.5 w-24 animate-pulse rounded-full bg-ink-muted/10 opacity-70" />
                    </div>
                ) : null}
                {state === "waiting" && qr ? <img src={qr} alt={t("webAccount.scanPay")} className="h-56 w-56 max-w-full rounded-card bg-white p-3" /> : null}
                <div role="status" className="text-body text-ink">{t(`webAccount.qrState.${state}`)}</div>
                {state === "waiting" ? <div className="text-caption text-ink-muted">{t("webAccount.scanHint")}</div> : null}
                {failure ? <div role="alert" className="text-caption text-danger-fg">{t(`webAccount.${failure}`)}</div> : null}
                {["error", "expired", "closed"].includes(state) ? <Button onClick={() => setAttempt(value => value + 1)}>{t("webAccount.regenerate")}</Button> : null}
                <Button variant="ghost" onClick={onClose}>{t("common.close")}</Button>
            </div>
        </Modal>
    );
}
