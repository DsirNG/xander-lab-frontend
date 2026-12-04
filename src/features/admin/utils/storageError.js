/** Preserve safe API messages while giving connection failures an actionable explanation. */
export function storageErrorMessage(error, t) {
    const status = error?.status ?? error?.response?.status;
    const message = error?.message || error?.response?.data?.message;
    if (status === 409) return t("cloudCredentials.conflict");
    if (status === 503 && /存储服务尚未配置|Storage service.*not configured/i.test(message || "")) return t("storage.connectionMissing");
    if (status === 404) return t("storage.serviceUpgradeRequired");
    return message || t("storage.requestFailed");
}
