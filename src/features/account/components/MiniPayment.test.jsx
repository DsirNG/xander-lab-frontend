import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import i18n, { i18nReady } from "@/locales";
import MiniPaymentQrModal from "./MiniPaymentQrModal";
import MiniOrdersPanel from "./MiniOrdersPanel";
import MiniSubscriptionPanel from "./MiniSubscriptionPanel";
import { miniPaymentService } from "../services/miniPaymentService";
import { activeTier, canBuyTier, orderState } from "../utils/miniPayment";

const session = vi.hoisted(() => ({ userInfo: { id: 7, tier: "FREE" }, refresh: vi.fn() }));
vi.mock("@features/auth", () => ({ useAuthSession: () => session }));
vi.mock("../services/miniPaymentService", () => ({ miniPaymentService: {
    createHandoff: vi.fn(), handoff: vi.fn(), reconcile: vi.fn(), catalog: vi.fn(),
    orders: vi.fn(), refundQuote: vi.fn(), refund: vi.fn(), refundStatus: vi.fn(),
} }));
vi.mock("../services/pointsService", () => ({
    pointsService: { overview: vi.fn().mockResolvedValue({ balance: 5000, subscriptionBalance: 0, permanentBalance: 5000 }) },
    formatPoints: value => String(value / 1000),
}));
beforeEach(async () => {
    vi.clearAllMocks();
    session.userInfo = { id: 7, tier: "FREE" };
    session.refresh.mockResolvedValue(undefined);
    await i18nReady;
    await i18n.changeLanguage("zh");
    miniPaymentService.createHandoff.mockResolvedValue({ ticket: "a".repeat(32), qrCode: "data:image/png;base64,test", expiresAt: Date.now() + 300000, serverNow: Date.now() });
    miniPaymentService.handoff.mockResolvedValue({ outTradeNo: null });
});
afterEach(() => { vi.useRealTimers(); });

it("does not treat scanning as payment and refreshes benefits only after server delivery", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onPaid = vi.fn();
    miniPaymentService.handoff.mockResolvedValue({ outTradeNo: "order1" });
    miniPaymentService.reconcile.mockResolvedValue({ status: "PENDING" });
    render(<MiniPaymentQrModal target={{ productId: "pro" }} onClose={vi.fn()} onPaid={onPaid} />);
    await waitFor(() => expect(miniPaymentService.reconcile).toHaveBeenCalledTimes(1));
    expect(onPaid).not.toHaveBeenCalled();
    miniPaymentService.reconcile.mockResolvedValue({ status: "DELIVERED" });
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(onPaid).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
    expect(onPaid).toHaveBeenCalledTimes(1);
});

it("aborts polling on unmount and expires QR codes without declaring payment", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onPaid = vi.fn();
    miniPaymentService.createHandoff.mockResolvedValue({ ticket: "a".repeat(32), qrCode: "data:image/png;base64,test", expiresAt: 6000, serverNow: 1000 });
    const view = render(<MiniPaymentQrModal target={{ productId: "pro" }} onClose={vi.fn()} onPaid={onPaid} />);
    await waitFor(() => expect(miniPaymentService.handoff).toHaveBeenCalled());
    const signal = miniPaymentService.handoff.mock.calls[0][1].signal;
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(screen.getByText("二维码已过期，请重新生成")).toBeInTheDocument();
    expect(signal.aborted).toBe(true);
    expect(onPaid).not.toHaveBeenCalled();
    view.unmount();
});

it("requires a server refund quote and deduplicates repeated confirmation", async () => {
    miniPaymentService.orders.mockResolvedValue({ records: [{ outTradeNo: "order1", productId: "pro", tier: "PRO", status: "DELIVERED", amount: 2000, points: 100, createdAt: "2026-11-14T00:00:00Z", refund: null }], nextCursor: null });
    miniPaymentService.refundQuote.mockResolvedValue({ eligible: true, amount: 1500, remainingPoints: 75, originalPoints: 100, terminatesSubscription: true });
    let finish;
    miniPaymentService.refund.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    render(<MiniOrdersPanel />);
    fireEvent.click(await screen.findByRole("button", { name: "申请退款" }));
    expect(await screen.findByText(/75 \/ 100/)).toBeInTheDocument();
    expect(screen.getByText(/退款成功后，该订单对应/)).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "确认" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(miniPaymentService.refund).toHaveBeenCalledTimes(1);
    expect(miniPaymentService.refund.mock.calls[0].slice(0, 2)).toEqual(["order1", 1500]);
    await act(async () => finish({ status: "PROCESSING" }));
});

it("blocks free users from points packs and shows actual catalog prices", async () => {
    miniPaymentService.catalog.mockResolvedValue({ enabled: true, products: [
        { productId: "pro", tier: "PRO", goodsPrice: 2400, durationDays: 30, points: 100 },
        { productId: "pack", kind: "points", goodsPrice: 200, points: 10 },
    ] });
    render(<MiniSubscriptionPanel />);
    expect(await screen.findByRole("button", { name: "仅会员可购买" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "微信扫码支付" }));
    await waitFor(() => expect(miniPaymentService.createHandoff).toHaveBeenCalled());
    expect(miniPaymentService.createHandoff.mock.calls[0][0]).toEqual({ productId: "pro", quantity: 1 });
});

it("uses the mini program expiry, upgrade and order deadline rules", () => {
    const now = Date.parse("2026-11-14T00:00:00Z");
    expect(activeTier("PRO", "2026-11-14 00:00:00", now)).toBe("FREE");
    expect(activeTier("PRO", "2026-11-15 00:00:00", now)).toBe("PRO");
    expect(canBuyTier("PRO", "PLUS")).toBe(false);
    expect(canBuyTier("PRO", "ULTRA")).toBe(true);
    expect(orderState({ status: "PENDING", createdAt: "2026-11-13T23:45:00Z" }, now)).toBe("EXPIRED");
});
