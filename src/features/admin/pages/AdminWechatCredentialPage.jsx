import { Link } from "react-router-dom";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Coins, CreditCard, KeyRound, Trash2 } from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import { pointsCardSlots, pointsCardsPayload } from "../utils/pointsProducts";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import { formInputCls } from "@shared/ui/forms/formStyles";
import { useToast } from "@shared/hooks/useToast";
import { isRequestCancelled } from "@api";
import { adminService } from "../services/adminService";
import { AdminTabs, OperationsHeader } from "../components/OperationsUI";

/**
 * 管理台-微信登录凭据与虚拟支付配置。
 * 通过顶部三标签单屏切换：微信登录凭据 / 虚拟支付套餐 / 永久积分卡，消除长页卡片堆叠。
 */
const AdminWechatCredentialPage = () => {
    const { t } = useTranslation();
    const toast = useToast();
    const translationRef = useRef(t);
    useEffect(() => {
        translationRef.current = t;
    }, [t]);

    const [activeTab, setActiveTab] = useState("credential");
    const [loading, setLoading] = useState(true);
    const [dataReady, setDataReady] = useState(false);
    const virtualPaySaveLock = useRef(false);
    const credentialSaveLock = useRef(false);
    const [envVersion, setEnvVersion] = useState("trial");
    const [savedAppId, setSavedAppId] = useState("");
    const [appId, setAppId] = useState("");
    const [appSecret, setAppSecret] = useState("");
    const [configured, setConfigured] = useState(false);
    const [secretHint, setSecretHint] = useState(null);
    const [saving, setSaving] = useState(false);
    const [clearOpen, setClearOpen] = useState(false);
    const [clearing, setClearing] = useState(false);
    const [formError, setFormError] = useState("");
    const [virtualPay, setVirtualPay] = useState({
        pointsProducts: pointsCardSlots(),
        enabled: false,
        offerId: "",
        appKey: "",
        appKeyConfigured: false,
        plus: { productId: "", priceCents: 0, durationDays: 30 },
        pro: { productId: "", priceCents: 0, durationDays: 30 },
        ultra: { productId: "", priceCents: 0, durationDays: 30 },
    });
    const [virtualPaySaving, setVirtualPaySaving] = useState(false);
    const [virtualPayError, setVirtualPayError] = useState("");

    const load = useCallback(
        async (showLoading = true) => {
            try {
                if (showLoading) setLoading(true);
                const [data, payData] = await Promise.all([
                    adminService.getWechatCredential({ _silent: true }),
                    adminService.getVirtualPaySettings({ _silent: true }),
                ]);
                setAppId(data?.appId || "");
                setSavedAppId(data?.appId || "");
                setEnvVersion(data?.envVersion || "trial");
                setConfigured(Boolean(data?.secretConfigured));
                setSecretHint(data?.secretHint || null);
                setVirtualPay((current) => ({
                    ...current,
                    ...payData,
                    appKey: "",
                    pointsProducts: pointsCardSlots(payData?.pointsProducts),
                    plus: payData?.plus || current.plus,
                    pro: payData?.pro || current.pro,
                    ultra: payData?.ultra || current.ultra,
                }));
                setDataReady(true);
            } catch (error) {
                if (isRequestCancelled(error)) return;
                toast.error(
                    error?.message ||
                        translationRef.current(
                            "admin.wechatCredential.loadFailed",
                        ),
                );
            } finally {
                setLoading(false);
            }
        },
        [toast],
    );

    useEffect(() => {
        load();
    }, [load]);

    const handleSave = async () => {
        if (credentialSaveLock.current || !dataReady) return;
        const trimmedId = appId.trim();
        const trimmedSecret = appSecret.trim();
        if (
            !trimmedId ||
            (!trimmedSecret && (!configured || trimmedId !== savedAppId))
        ) {
            setFormError(t("admin.wechatCredential.formRequired"));
            return;
        }
        credentialSaveLock.current = true;
        try {
            setSaving(true);
            await adminService.saveWechatCredential({
                appId: trimmedId,
                appSecret: trimmedSecret,
                envVersion,
            });
            toast.success(t("admin.wechatCredential.saved"));
            setAppSecret("");
            setFormError("");
            await load(false);
        } catch (err) {
            setFormError(
                err?.response?.data?.message ||
                    t("admin.wechatCredential.saveFailed"),
            );
        } finally {
            credentialSaveLock.current = false;
            setSaving(false);
        }
    };

    const handleClear = async () => {
        try {
            setClearing(true);
            await adminService.clearWechatCredential();
            toast.success(t("admin.wechatCredential.cleared"));
            setClearOpen(false);
            setAppSecret("");
            await load(false);
        } catch {
            // HTTP 层已统一提示
        } finally {
            setClearing(false);
        }
    };

    const updateProduct = (tier, field, value) =>
        setVirtualPay((current) => ({
            ...current,
            [tier]: { ...current[tier], [field]: value },
        }));

    const handleVirtualPaySave = async () => {
        if (virtualPaySaveLock.current || !dataReady) return;
        const result = pointsCardsPayload(virtualPay.pointsProducts, [
            virtualPay.plus,
            virtualPay.pro,
            virtualPay.ultra,
        ]);
        if (result.error) {
            setVirtualPayError(t(`admin.wechatCredential.${result.error}`));
            return;
        }
        virtualPaySaveLock.current = true;
        try {
            setVirtualPaySaving(true);
            setVirtualPayError("");
            const payload = {
                ...virtualPay,
                pointsProducts: result.products,
                offerId: virtualPay.offerId.trim(),
                appKey: virtualPay.appKey.trim(),
            };
            await adminService.saveVirtualPaySettings(payload);
            toast.success(t("admin.wechatCredential.virtualPaySaved"));
            await load(false);
        } catch (err) {
            setVirtualPayError(
                err?.response?.data?.message ||
                    t("admin.wechatCredential.virtualPaySaveFailed"),
            );
        } finally {
            virtualPaySaveLock.current = false;
            setVirtualPaySaving(false);
        }
    };

    const updatePointsCard = (index, field, value) =>
        setVirtualPay((current) => ({
            ...current,
            pointsProducts: current.pointsProducts.map((card, i) =>
                i === index ? { ...card, [field]: value } : card,
            ),
        }));

    if (loading) return <PageSkeleton variant="form" />;
    if (!dataReady)
        return (
            <div className="space-y-4 p-6 text-body text-ink">
                <div role="alert">{t("admin.wechatCredential.loadFailed")}</div>
                <Button onClick={() => load()}>
                    {t("admin.wechatCredential.pointsCardsRetry")}
                </Button>
            </div>
        );

    const tabs = [
        {
            value: "credential",
            label: t("admin.wechatCredential.title"),
            icon: KeyRound,
        },
        {
            value: "virtualPay",
            label: t("admin.wechatCredential.virtualPayTitle"),
            icon: CreditCard,
        },
        {
            value: "pointsCards",
            label: t("admin.wechatCredential.pointsCardsTitle"),
            icon: Coins,
        },
    ];

    return (
        <div className="flex h-full min-h-0 min-w-0 w-full flex-col overflow-hidden">
            <OperationsHeader
                title={t("admin.wechatCredential.title")}
                description={t("admin.wechatCredential.subtitle")}
                reload={() => load(false)}
                loading={loading}
                subbar={
                    <AdminTabs
                        layoutId="wechat-admin-tabs"
                        value={activeTab}
                        onChange={setActiveTab}
                        tabs={tabs}
                    />
                }
            >
                <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-micro font-medium ${
                        configured
                            ? "bg-success-soft text-success-fg"
                            : "bg-surface-muted text-ink-faint"
                    }`}
                >
                    <KeyRound className="h-3 w-3" aria-hidden="true" />
                    {configured
                        ? t("admin.wechatCredential.configured")
                        : t("admin.wechatCredential.notConfigured")}
                </span>
            <Link to="/admin/wechat-settings" className="text-caption font-medium text-ink-secondary underline underline-offset-4">{t("admin.settings.titles.wechat")}</Link>
            </OperationsHeader>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
                {/* Tab 1: WeChat Login Credential — borderless horizontal settings rows */}
                {activeTab === "credential" && (
                    <div className="divide-y divide-border-subtle">
                        <div className="grid gap-4 px-4 py-5 sm:px-6 lg:grid-cols-12">
                            <div className="lg:col-span-4">
                                <div className="text-caption font-semibold text-ink">
                                    {t("admin.wechatCredential.appId")}
                                </div>
                                <div className="mt-1 text-micro text-ink-muted">
                                    {t("admin.wechatCredential.appIdPlaceholder")}
                                </div>
                            </div>
                            <div className="lg:col-span-8 lg:max-w-lg">
                                <FormField
                                    label={t("admin.wechatCredential.appId")}
                                    htmlFor="admin-wechat-app-id"
                                >
                                    <input
                                        id="admin-wechat-app-id"
                                        value={appId}
                                        onChange={(e) =>
                                            setAppId(e.target.value)
                                        }
                                        placeholder={t(
                                            "admin.wechatCredential.appIdPlaceholder",
                                        )}
                                        className={`${formInputCls} font-mono`}
                                        autoComplete="off"
                                    />
                                </FormField>
                            </div>
                        </div>

                        <div className="grid gap-4 px-4 py-5 sm:px-6 lg:grid-cols-12">
                            <div className="lg:col-span-4">
                                <div className="text-caption font-semibold text-ink">
                                    {t("admin.wechatCredential.appSecret")}
                                </div>
                                {configured && (
                                    <div className="mt-1 text-micro text-ink-muted">
                                        {t("admin.wechatCredential.appSecretHint")}
                                    </div>
                                )}
                            </div>
                            <div className="lg:col-span-8 lg:max-w-lg">
                                <FormField
                                    label={t("admin.wechatCredential.appSecret")}
                                    htmlFor="admin-wechat-app-secret"
                                >
                                    <PasswordInput
                                        id="admin-wechat-app-secret"
                                        value={appSecret}
                                        maskedHint={secretHint}
                                        onChange={(e) =>
                                            setAppSecret(e.target.value)
                                        }
                                        placeholder={t(
                                            "admin.wechatCredential.appSecretPlaceholder",
                                        )}
                                        spellCheck={false}
                                        autoComplete="new-password"
                                    />
                                </FormField>
                            </div>
                        </div>

                        <div className="grid gap-4 px-4 py-5 sm:px-6 lg:grid-cols-12">
                            <div className="lg:col-span-4">
                                <div className="text-caption font-semibold text-ink">
                                    {t("admin.wechatCredential.envVersion")}
                                </div>
                                <div className="mt-1 text-micro text-ink-muted">
                                    {t("admin.wechatCredential.envVersionHint")}
                                </div>
                            </div>
                            <div className="lg:col-span-8 lg:max-w-lg">
                                <FormField
                                    label={t("admin.wechatCredential.envVersion")}
                                >
                                    <CustomSelect
                                        placeholder={t(
                                            "admin.wechatCredential.envVersion",
                                        )}
                                        value={envVersion}
                                        onChange={(value) => {
                                            if (!saving) setEnvVersion(value);
                                        }}
                                        options={[
                                            "trial",
                                            "develop",
                                            "release",
                                        ].map((value) => ({
                                            value,
                                            label: t(
                                                `admin.wechatCredential.env${value}`,
                                            ),
                                        }))}
                                    />
                                </FormField>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
                            <div>
                                {formError ? (
                                    <p className="text-caption font-medium text-danger-fg">
                                        {formError}
                                    </p>
                                ) : null}
                            </div>
                            <div className="flex flex-wrap items-center gap-2.5">
                                {configured && (
                                    <Button
                                        variant="danger-outline"
                                        size="sm"
                                        icon={Trash2}
                                        disabled={clearing}
                                        onClick={() => setClearOpen(true)}
                                    >
                                        {t("admin.wechatCredential.clear")}
                                    </Button>
                                )}
                                <Button
                                    variant="ink"
                                    size="sm"
                                    loading={saving}
                                    onClick={handleSave}
                                >
                                    {t("common.save")}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Tab 2: Virtual Pay & Subscription Tiers */}
                {activeTab === "virtualPay" && (
                    <fieldset
                        disabled={virtualPaySaving}
                        className="min-w-0 divide-y divide-border-subtle"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
                            <div>
                                <div className="text-caption font-semibold text-ink">
                                    {t("admin.wechatCredential.virtualPayTitle")}
                                </div>
                                <p className="mt-0.5 text-micro text-ink-muted">
                                    {t("admin.wechatCredential.virtualPayHint")}
                                </p>
                            </div>
                            <label className="flex cursor-pointer items-center gap-2 rounded-control border border-border bg-surface px-3 py-1.5 text-caption font-medium text-ink">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-border accent-ink"
                                    checked={virtualPay.enabled}
                                    onChange={(e) =>
                                        setVirtualPay((current) => ({
                                            ...current,
                                            enabled: e.target.checked,
                                        }))
                                    }
                                />
                                {t("admin.wechatCredential.virtualPayEnabled")}
                            </label>
                        </div>

                        <div className="grid gap-4 px-4 py-5 sm:grid-cols-2 sm:px-6">
                            <FormField
                                label="OfferID"
                                htmlFor="admin-virtual-pay-offer-id"
                            >
                                <input
                                    id="admin-virtual-pay-offer-id"
                                    value={virtualPay.offerId}
                                    onChange={(e) =>
                                        setVirtualPay((current) => ({
                                            ...current,
                                            offerId: e.target.value,
                                        }))
                                    }
                                    className={`${formInputCls} font-mono`}
                                    autoComplete="off"
                                />
                            </FormField>
                            <FormField
                                label="AppKey"
                                hint={
                                    virtualPay.appKeyConfigured
                                        ? t("admin.wechatCredential.appKeyHint")
                                        : undefined
                                }
                                htmlFor="admin-virtual-pay-app-key"
                            >
                                <PasswordInput
                                    id="admin-virtual-pay-app-key"
                                    value={virtualPay.appKey}
                                    maskedHint={virtualPay.appKeyHint}
                                    onChange={(e) =>
                                        setVirtualPay((current) => ({
                                            ...current,
                                            appKey: e.target.value,
                                        }))
                                    }
                                    spellCheck={false}
                                    autoComplete="new-password"
                                />
                            </FormField>
                        </div>

                        {/* Compact 3-row Tier Matrix — zero nested cards */}
                        <div className="divide-y divide-border-subtle">
                            {["plus", "pro", "ultra"].map((tier) => (
                                <div
                                    key={tier}
                                    className="grid items-end gap-3 px-4 py-4 sm:px-6 md:grid-cols-12"
                                >
                                    <div className="flex items-center md:col-span-2 md:pb-2.5">
                                        <span className="inline-flex rounded-full bg-surface-muted px-2.5 py-0.5 text-micro font-semibold uppercase tracking-wide text-ink">
                                            {tier}
                                        </span>
                                    </div>
                                    <div className="md:col-span-4">
                                        <FormField
                                            label={t(
                                                "admin.wechatCredential.productId",
                                                { tier: tier.toUpperCase() },
                                            )}
                                        >
                                            <input
                                                value={
                                                    virtualPay[tier].productId
                                                }
                                                onChange={(e) =>
                                                    updateProduct(
                                                        tier,
                                                        "productId",
                                                        e.target.value,
                                                    )
                                                }
                                                className={`${formInputCls} font-mono`}
                                            />
                                        </FormField>
                                    </div>
                                    <div className="md:col-span-3">
                                        <FormField
                                            label={t(
                                                "admin.wechatCredential.priceCents",
                                            )}
                                        >
                                            <input
                                                type="number"
                                                min="1"
                                                value={
                                                    virtualPay[tier].priceCents
                                                }
                                                onChange={(e) =>
                                                    updateProduct(
                                                        tier,
                                                        "priceCents",
                                                        Number(e.target.value),
                                                    )
                                                }
                                                className={`${formInputCls} tabular-nums`}
                                            />
                                        </FormField>
                                    </div>
                                    <div className="md:col-span-3">
                                        <FormField
                                            label={t(
                                                "admin.wechatCredential.durationDays",
                                            )}
                                        >
                                            <input
                                                type="number"
                                                min="1"
                                                value={
                                                    virtualPay[tier]
                                                        .durationDays
                                                }
                                                onChange={(e) =>
                                                    updateProduct(
                                                        tier,
                                                        "durationDays",
                                                        Number(e.target.value),
                                                    )
                                                }
                                                className={`${formInputCls} tabular-nums`}
                                            />
                                        </FormField>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
                            <div>
                                {virtualPayError ? (
                                    <p className="text-caption font-medium text-danger-fg">
                                        {virtualPayError}
                                    </p>
                                ) : null}
                            </div>
                            <Button
                                variant="ink"
                                size="sm"
                                onClick={handleVirtualPaySave}
                                loading={virtualPaySaving}
                            >
                                {t("common.save")}
                            </Button>
                        </div>
                    </fieldset>
                )}

                {/* Tab 3: Permanent Points Cards — clean 3-column flush grid */}
                {activeTab === "pointsCards" && (
                    <fieldset
                        disabled={virtualPaySaving}
                        className="min-w-0 divide-y divide-border-subtle"
                    >
                        <div className="px-4 py-4 sm:px-6">
                            <legend className="text-caption font-semibold text-ink">
                                {t("admin.wechatCredential.pointsCardsTitle")}
                            </legend>
                            <div className="mt-0.5 text-micro text-ink-muted">
                                {t("admin.wechatCredential.pointsCardsHint")}
                            </div>
                        </div>

                        <div className="grid divide-y divide-border-subtle xl:grid-cols-3 xl:divide-x xl:divide-y-0">
                            {virtualPay.pointsProducts.map((card, index) => (
                                <div
                                    key={index}
                                    className="flex flex-col justify-between gap-4 p-4 sm:p-6"
                                >
                                    <div className="space-y-4">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="text-caption font-semibold text-ink">
                                                {t(
                                                    "admin.wechatCredential.pointsCardNumber",
                                                    { number: index + 1 },
                                                )}
                                            </div>
                                            <label className="flex cursor-pointer items-center gap-1.5 text-micro text-ink-secondary">
                                                <input
                                                    type="checkbox"
                                                    checked={card.enabled}
                                                    onChange={(e) =>
                                                        updatePointsCard(
                                                            index,
                                                            "enabled",
                                                            e.target.checked,
                                                        )
                                                    }
                                                    className="h-3.5 w-3.5 accent-ink"
                                                />
                                                {t(
                                                    "admin.wechatCredential.pointsCardEnabled",
                                                    { number: index + 1 },
                                                )}
                                            </label>
                                        </div>

                                        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                                            <FormField
                                                label={t(
                                                    "admin.wechatCredential.pointsCardId",
                                                )}
                                                htmlFor={`points-id-${index}`}
                                            >
                                                <input
                                                    id={`points-id-${index}`}
                                                    value={card.productId}
                                                    maxLength={20}
                                                    autoComplete="off"
                                                    placeholder={`POINTS_${[10, 50, 100][index]}`}
                                                    onChange={(e) =>
                                                        updatePointsCard(
                                                            index,
                                                            "productId",
                                                            e.target.value,
                                                        )
                                                    }
                                                    className={`${formInputCls} font-mono`}
                                                />
                                            </FormField>
                                            <FormField
                                                label={t(
                                                    "admin.wechatCredential.pointsCardName",
                                                )}
                                                htmlFor={`points-name-${index}`}
                                            >
                                                <input
                                                    id={`points-name-${index}`}
                                                    value={card.name}
                                                    maxLength={20}
                                                    onChange={(e) =>
                                                        updatePointsCard(
                                                            index,
                                                            "name",
                                                            e.target.value,
                                                        )
                                                    }
                                                    className={formInputCls}
                                                />
                                            </FormField>
                                            <FormField
                                                label={t(
                                                    "admin.wechatCredential.pointsCardAmount",
                                                )}
                                                htmlFor={`points-amount-${index}`}
                                            >
                                                <input
                                                    id={`points-amount-${index}`}
                                                    type="number"
                                                    min="10"
                                                    max="10000"
                                                    step="10"
                                                    value={card.points}
                                                    onChange={(e) =>
                                                        updatePointsCard(
                                                            index,
                                                            "points",
                                                            e.target.value ===
                                                                ""
                                                                ? ""
                                                                : Number(
                                                                      e.target
                                                                          .value,
                                                                  ),
                                                        )
                                                    }
                                                    className={`${formInputCls} tabular-nums`}
                                                />
                                            </FormField>
                                            <FormField
                                                label={t(
                                                    "admin.wechatCredential.pointsCardPrice",
                                                )}
                                                htmlFor={`points-price-${index}`}
                                            >
                                                <input
                                                    id={`points-price-${index}`}
                                                    value={
                                                        card.points === ""
                                                            ? ""
                                                            : card.points / 10
                                                    }
                                                    readOnly
                                                    className={`${formInputCls} bg-surface-muted tabular-nums text-ink-muted`}
                                                />
                                            </FormField>
                                        </div>
                                    </div>
                                    <div className="flex justify-end">
                                        <Button
                                            variant="ghost"
                                            size="xs"
                                            onClick={() =>
                                                setVirtualPay((current) => ({
                                                    ...current,
                                                    pointsProducts:
                                                        current.pointsProducts.map(
                                                            (item, i) =>
                                                                i === index
                                                                    ? pointsCardSlots()[
                                                                          index
                                                                      ]
                                                                    : item,
                                                        ),
                                                }))
                                            }
                                        >
                                            {t(
                                                "admin.wechatCredential.pointsCardClear",
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
                            <div>
                                {virtualPayError ? (
                                    <p className="text-caption font-medium text-danger-fg">
                                        {virtualPayError}
                                    </p>
                                ) : null}
                            </div>
                            <Button
                                variant="ink"
                                size="sm"
                                onClick={handleVirtualPaySave}
                                loading={virtualPaySaving}
                            >
                                {t("common.save")}
                            </Button>
                        </div>
                    </fieldset>
                )}
            </div>

            <ConfirmModal
                isOpen={clearOpen}
                title={t("admin.wechatCredential.clearTitle")}
                message={t("admin.wechatCredential.clearMessage")}
                confirmText={t("common.delete")}
                cancelText={t("common.cancel")}
                confirming={clearing}
                onConfirm={handleClear}
                onClose={() => setClearOpen(false)}
            />
        </div>
    );
};

export default AdminWechatCredentialPage;
