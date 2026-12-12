const tiers = ["FREE", "PLUS", "PRO", "ULTRA"];
export function utcTime(value) {
    if (!value) return NaN;
    const raw = value.trim().replace(" ", "T");
    return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}Z`);
}
export function activeTier(tier, expiresAt, now = Date.now()) {
    if (!tiers.includes(tier)) return "FREE";
    return !expiresAt || utcTime(expiresAt) > now ? tier : "FREE";
}
export function canBuyTier(current, target) {
    return tiers.indexOf(target) > Math.max(0, tiers.indexOf(current));
}
export function orderDeadline(order) {
    return order.expiresAt ? utcTime(order.expiresAt) : utcTime(order.createdAt) + 15 * 60 * 1000;
}
export function orderState(order, now = Date.now()) {
    if (order.refund) return order.refund.status === "FAILED" ? "REFUND_FAILED" : order.refund.status;
    return order.status === "PENDING" && !(orderDeadline(order) > now) ? "EXPIRED" : order.status;
}
export function countdown(order, now) {
    const seconds = Math.max(0, Math.ceil((orderDeadline(order) - now) / 1000));
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
export function money(cents, locale) {
    return new Intl.NumberFormat(locale, { style: "currency", currency: "CNY" }).format(cents / 100);
}
