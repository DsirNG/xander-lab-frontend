import { get, post } from "@api";

const options = (config) => ({ _sensitive: true, _silent: true, dedupe: false, ...config });
const orderPath = (id) => `/api/virtual-pay/orders/${encodeURIComponent(id)}`;
export const miniPaymentService = {
    catalog: (config) => get("/api/virtual-pay/products", undefined, options(config)),
    orders: (before, config) => get("/api/virtual-pay/orders", before ? { before } : undefined, options(config)),
    status: (id, config) => get(orderPath(id), undefined, options(config)),
    reconcile: (id, config) => post(`${orderPath(id)}/reconcile`, {}, options(config)),
    refundQuote: (id, config) => get(`${orderPath(id)}/refund-quote`, undefined, options(config)),
    refund: (id, expectedAmount, config) => post(`${orderPath(id)}/refund`, { expectedAmount }, options(config)),
    refundStatus: (id, config) => get(`${orderPath(id)}/refund-status`, undefined, options(config)),
    createHandoff: (target, config) => post("/api/payment-handoffs", target, options(config)),
    handoff: (ticket, config) => get(`/api/payment-handoffs/${encodeURIComponent(ticket)}`, undefined, options(config)),
};
