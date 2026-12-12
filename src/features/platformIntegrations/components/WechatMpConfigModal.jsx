import { useEffect, useRef, useState } from "react";
import { Copy, Check, AlertTriangle, ShieldCheck, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import Modal from "@shared/ui/overlays/Modal";
import Button from "@shared/ui/primitives/Button";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import SegmentedTabs from "@shared/ui/navigation/SegmentedTabs";
import { formInputCls } from "@shared/ui/forms/formStyles";
import { useToast } from "@shared/hooks/useToast";
import { wechatMpService } from "../services/publishingService";

const DEFAULT_FORM = {
    appId: "",
    appSecret: "",
    accountNickname: "",
    accountType: "personal",
    integrationMode: "publish_only",
    publishAction: "draft",
    callbackToken: "",
    encodingAesKey: "",
    autoReplyText: "",
    aiReplyEnabled: false,
    aiReplyPrompt: "",
};

const WechatMpConfigModal = ({ isOpen, onClose, onSaved }) => {
    const { t } = useTranslation();
    const toast = useToast();
    const submitLockRef = useRef(false);
    const translationRef = useRef(t);
    useEffect(() => {
        translationRef.current = t;
    }, [t]);

    const [loading, setLoading] = useState(true);
    const [savingMode, setSavingMode] = useState("");
    const [formError, setFormError] = useState("");
    const [meta, setMeta] = useState({
        configured: false,
        secretConfigured: false,
        secretHint: null,
        callbackTokenConfigured: false,
        callbackTokenHint: null,
        encodingAesKeyConfigured: false,
        callbackUrl: null,
        egressIp: null,
    });
    const [form, setForm] = useState(DEFAULT_FORM);
    const [copiedKey, setCopiedKey] = useState("");

    useEffect(() => {
        if (!isOpen) return undefined;
        let active = true;
        setLoading(true);
        setFormError("");
        wechatMpService
            .getConfig()
            .then((data) => {
                if (!active) return;
                setMeta({
                    configured: Boolean(data?.configured),
                    secretConfigured: Boolean(data?.secretConfigured),
                    secretHint: data?.secretHint || null,
                    callbackTokenConfigured: Boolean(
                        data?.callbackTokenConfigured,
                    ),
                    callbackTokenHint: data?.callbackTokenHint || null,
                    encodingAesKeyConfigured: Boolean(
                        data?.encodingAesKeyConfigured,
                    ),
                    callbackUrl: data?.callbackUrl || null,
                    egressIp: data?.egressIp || null,
                });
                setForm({
                    appId: data?.appId || "",
                    appSecret: "",
                    accountNickname: data?.accountNickname || "",
                    accountType:
                        data?.accountType === "verified"
                            ? "verified"
                            : "personal",
                    integrationMode:
                        data?.integrationMode === "publish_and_reply"
                            ? "publish_and_reply"
                            : "publish_only",
                    publishAction:
                        data?.accountType === "verified" &&
                        data?.publishAction === "freepublish"
                            ? "freepublish"
                            : "draft",
                    callbackToken: "",
                    encodingAesKey: "",
                    autoReplyText: data?.autoReplyText || "",
                    aiReplyEnabled: Boolean(data?.aiReplyEnabled),
                    aiReplyPrompt: data?.aiReplyPrompt || "",
                });
            })
            .catch((error) => {
                if (!active) return;
                setFormError(
                    error?.response?.data?.message ||
                        error?.message ||
                        translationRef.current("profile.wechatMp.loadFailed"),
                );
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [isOpen]);

    const updateField = (key, value) => {
        setFormError("");
        setForm((prev) => {
            const next = { ...prev, [key]: value };
            if (key === "accountType" && value === "personal") {
                next.publishAction = "draft";
            }
            return next;
        });
    };

    const copyValue = async (key, text) => {
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            setCopiedKey(key);
            toast.success(t("profile.wechatMp.copied"));
            window.setTimeout(() => setCopiedKey(""), 1800);
        } catch {
            toast.error(t("profile.wechatMp.copyFailed"));
        }
    };

    const handleSubmit = async (verify) => {
        if (submitLockRef.current || loading) return;
        const trimmedAppId = form.appId.trim();
        const trimmedSecret = form.appSecret.trim();
        if (!/^wx[0-9a-fA-F]{16}$/.test(trimmedAppId)) {
            setFormError(t("profile.wechatMp.invalidAppId"));
            return;
        }
        if (!trimmedSecret && !meta.secretConfigured) {
            setFormError(t("profile.wechatMp.secretRequired"));
            return;
        }
        if (
            form.integrationMode === "publish_and_reply" &&
            !form.callbackToken.trim() &&
            !meta.callbackTokenConfigured
        ) {
            setFormError(t("profile.wechatMp.callbackTokenRequired"));
            return;
        }

        submitLockRef.current = true;
        setSavingMode(verify ? "verify" : "save");
        setFormError("");
        try {
            const saved = await wechatMpService.saveConfig({
                appId: trimmedAppId,
                ...(trimmedSecret ? { appSecret: trimmedSecret } : {}),
                accountNickname: form.accountNickname.trim(),
                accountType: form.accountType,
                integrationMode: form.integrationMode,
                publishAction:
                    form.accountType === "verified"
                        ? form.publishAction
                        : "draft",
                ...(form.callbackToken.trim()
                    ? { callbackToken: form.callbackToken.trim() }
                    : {}),
                ...(form.encodingAesKey.trim()
                    ? { encodingAesKey: form.encodingAesKey.trim() }
                    : {}),
                autoReplyText: form.autoReplyText.trim(),
                aiReplyEnabled: Boolean(form.aiReplyEnabled),
                aiReplyPrompt: form.aiReplyPrompt.trim(),
                verify,
            });
            toast.success(
                verify
                    ? t("profile.wechatMp.savedAndVerified")
                    : t("profile.wechatMp.saved"),
            );
            onSaved?.(saved);
            onClose();
        } catch (error) {
            if (verify) {
                // Credentials were persisted before live token verification; refresh parent card state.
                onSaved?.();
            }
            setFormError(
                error?.response?.data?.message ||
                    error?.message ||
                    t("profile.wechatMp.saveFailed"),
            );
        } finally {
            submitLockRef.current = false;
            setSavingMode("");
        }
    };

    const closeSafe = () => {
        if (!submitLockRef.current) onClose();
    };

    const computedCallbackUrl =
        meta.callbackUrl ||
        (/^wx[0-9a-fA-F]{16}$/.test(form.appId.trim())
            ? `https://api.xiaodongding.dpdns.org/api/wechat-mp/webhook/${form.appId.trim()}`
            : "");

    return (
        <Modal
            isOpen={isOpen}
            onClose={closeSafe}
            title={t("profile.wechatMp.modalTitle")}
            width="max-w-xl"
            height={620}
            footer={
                <>
                    <Button
                        variant="ghost"
                        disabled={Boolean(savingMode)}
                        onClick={closeSafe}
                    >
                        {t("common.cancel")}
                    </Button>
                    <Button
                        variant="outline"
                        loading={savingMode === "save"}
                        disabled={loading || Boolean(savingMode)}
                        onClick={() => handleSubmit(false)}
                    >
                        {t("profile.wechatMp.saveOnly")}
                    </Button>
                    <Button
                        variant="ink"
                        loading={savingMode === "verify"}
                        disabled={loading || Boolean(savingMode)}
                        onClick={() => handleSubmit(true)}
                    >
                        {t("profile.wechatMp.saveAndVerify")}
                    </Button>
                </>
            }
        >
            {loading ? (
                <div className="space-y-3 py-6">
                    <div className="h-10 animate-pulse rounded-control bg-surface-muted" />
                    <div className="h-24 animate-pulse rounded-card bg-surface-muted" />
                    <div className="h-24 animate-pulse rounded-card bg-surface-muted" />
                </div>
            ) : (
                <div className="space-y-4">
                    {/* Aliyun Fixed Outbound IP Whitelist Guide */}
                    <div className="rounded-card border border-border-subtle bg-surface p-3.5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-caption font-semibold text-ink">
                                    <ShieldCheck
                                        className="h-4 w-4 shrink-0 text-success"
                                        aria-hidden="true"
                                    />
                                    <span>
                                        {t("profile.wechatMp.whitelistTitle")}
                                    </span>
                                </div>
                                <div className="mt-1 text-micro text-ink-muted">
                                    {meta.egressIp
                                        ? t("profile.wechatMp.whitelistHint")
                                        : t(
                                              "profile.wechatMp.whitelistUnconfigured",
                                          )}
                                </div>
                            </div>
                            {meta.egressIp ? (
                                <button
                                    type="button"
                                    onClick={() =>
                                        copyValue("ip", meta.egressIp)
                                    }
                                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-canvas px-2.5 py-1.5 font-mono text-caption text-ink transition-colors hover:border-border-strong"
                                >
                                    <span>{meta.egressIp}</span>
                                    {copiedKey === "ip" ? (
                                        <Check className="h-3.5 w-3.5 text-success" />
                                    ) : (
                                        <Copy className="h-3.5 w-3.5 text-ink-muted" />
                                    )}
                                </button>
                            ) : null}
                        </div>
                    </div>

                    {/* Account Subject Type */}
                    <div className="space-y-2">
                        <div className="text-caption font-semibold text-ink">
                            {t("profile.wechatMp.accountTypeLabel")}
                        </div>
                        <SegmentedTabs
                            layoutId="wechat-mp-account-type"
                            size="sm"
                            value={form.accountType}
                            onChange={(val) => updateField("accountType", val)}
                            ariaLabel={t("profile.wechatMp.accountTypeLabel")}
                            items={[
                                {
                                    value: "personal",
                                    label: t("profile.wechatMp.typePersonal"),
                                },
                                {
                                    value: "verified",
                                    label: t("profile.wechatMp.typeVerified"),
                                },
                            ]}
                        />
                        <div className="text-micro text-ink-muted">
                            {form.accountType === "personal"
                                ? t("profile.wechatMp.personalCapabilityNote")
                                : t("profile.wechatMp.verifiedCapabilityNote")}
                        </div>
                    </div>

                    {/* Basic Credentials */}
                    <div className="grid gap-3.5 sm:grid-cols-2">
                        <FormField
                            label={t("profile.wechatMp.nicknameLabel")}
                            htmlFor="wechat-mp-nickname"
                        >
                            <input
                                id="wechat-mp-nickname"
                                type="text"
                                maxLength={100}
                                value={form.accountNickname}
                                onChange={(e) =>
                                    updateField(
                                        "accountNickname",
                                        e.target.value,
                                    )
                                }
                                placeholder={t(
                                    "profile.wechatMp.nicknamePlaceholder",
                                )}
                                className={formInputCls}
                            />
                        </FormField>
                        <FormField
                            label={t("profile.wechatMp.appIdLabel")}
                            htmlFor="wechat-mp-appid"
                        >
                            <input
                                id="wechat-mp-appid"
                                type="text"
                                maxLength={32}
                                value={form.appId}
                                onChange={(e) =>
                                    updateField("appId", e.target.value)
                                }
                                placeholder="wx8fb8580b51eada51"
                                className={formInputCls}
                            />
                        </FormField>
                    </div>

                    <FormField
                        label={t("profile.wechatMp.appSecretLabel")}
                        htmlFor="wechat-mp-secret"
                        hint={
                            meta.secretConfigured
                                ? t("profile.wechatMp.secretKeepHint")
                                : t("profile.wechatMp.secretHint")
                        }
                    >
                        <PasswordInput
                            id="wechat-mp-secret"
                            value={form.appSecret}
                            onChange={(e) =>
                                updateField("appSecret", e.target.value)
                            }
                            placeholder={
                                meta.secretConfigured
                                    ? t("profile.wechatMp.secretSavedPlaceholder")
                                    : t("profile.wechatMp.secretPlaceholder")
                            }
                            maskedHint={meta.secretHint}
                        />
                    </FormField>

                    {form.accountType === "verified" ? (
                        <FormField
                            label={t("profile.wechatMp.publishActionLabel")}
                        >
                            <CustomSelect
                                portal
                                value={form.publishAction}
                                onChange={(val) =>
                                    updateField("publishAction", val)
                                }
                                options={[
                                    {
                                        value: "draft",
                                        label: t(
                                            "profile.wechatMp.actionDraft",
                                        ),
                                    },
                                    {
                                        value: "freepublish",
                                        label: t(
                                            "profile.wechatMp.actionFreePublish",
                                        ),
                                    },
                                ]}
                            />
                        </FormField>
                    ) : null}

                    {/* Integration Mode Choice (Menu vs Server Auto-Reply) */}
                    <div className="space-y-2.5 border-t border-border-subtle pt-3.5">
                        <div className="text-caption font-semibold text-ink">
                            {t("profile.wechatMp.modeLabel")}
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                            {[
                                {
                                    id: "publish_only",
                                    title: t("profile.wechatMp.modePublishOnly"),
                                    desc: t(
                                        "profile.wechatMp.modePublishOnlyDesc",
                                    ),
                                },
                                {
                                    id: "publish_and_reply",
                                    title: t(
                                        "profile.wechatMp.modePublishAndReply",
                                    ),
                                    desc: t(
                                        "profile.wechatMp.modePublishAndReplyDesc",
                                    ),
                                },
                            ].map((option) => {
                                const active =
                                    form.integrationMode === option.id;
                                return (
                                    <button
                                        key={option.id}
                                        type="button"
                                        onClick={() =>
                                            updateField(
                                                "integrationMode",
                                                option.id,
                                            )
                                        }
                                        className={`rounded-card border p-3 text-left transition-colors ${
                                            active
                                                ? "border-border-strong bg-surface-muted text-ink"
                                                : "border-border bg-canvas text-ink-secondary hover:border-border-strong"
                                        }`}
                                    >
                                        <div className="text-caption font-semibold text-ink">
                                            {option.title}
                                        </div>
                                        <div className="mt-1 text-micro leading-relaxed text-ink-muted">
                                            {option.desc}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {form.integrationMode === "publish_and_reply" ? (
                            <div className="space-y-3 rounded-card border border-border-subtle bg-surface p-3.5">
                                <div className="flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2 text-micro text-warning-fg">
                                    <AlertTriangle
                                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                        aria-hidden="true"
                                    />
                                    <span>
                                        {t("profile.wechatMp.menuMutexWarning")}
                                    </span>
                                </div>

                                {computedCallbackUrl ? (
                                    <div className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-canvas px-3 py-2">
                                        <div className="min-w-0">
                                            <div className="text-micro text-ink-muted">
                                                {t(
                                                    "profile.wechatMp.callbackUrlLabel",
                                                )}
                                            </div>
                                            <div className="truncate font-mono text-caption text-ink">
                                                {computedCallbackUrl}
                                            </div>
                                        </div>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                copyValue(
                                                    "url",
                                                    computedCallbackUrl,
                                                )
                                            }
                                        >
                                            {t("profile.wechatMp.copy")}
                                        </Button>
                                    </div>
                                ) : null}

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <FormField
                                        label={t(
                                            "profile.wechatMp.callbackTokenLabel",
                                        )}
                                        htmlFor="wechat-mp-token"
                                    >
                                        <PasswordInput
                                            id="wechat-mp-token"
                                            value={form.callbackToken}
                                            onChange={(e) =>
                                                updateField(
                                                    "callbackToken",
                                                    e.target.value,
                                                )
                                            }
                                            placeholder={
                                                meta.callbackTokenConfigured
                                                    ? t(
                                                          "profile.wechatMp.secretSavedPlaceholder",
                                                      )
                                                    : "3-32 chars"
                                            }
                                            maskedHint={meta.callbackTokenHint}
                                        />
                                    </FormField>
                                    <FormField
                                        label={t(
                                            "profile.wechatMp.encodingAesKeyLabel",
                                        )}
                                        htmlFor="wechat-mp-aes"
                                    >
                                        <PasswordInput
                                            id="wechat-mp-aes"
                                            value={form.encodingAesKey}
                                            onChange={(e) =>
                                                updateField(
                                                    "encodingAesKey",
                                                    e.target.value,
                                                )
                                            }
                                            placeholder={
                                                meta.encodingAesKeyConfigured
                                                    ? t(
                                                          "profile.wechatMp.secretSavedPlaceholder",
                                                      )
                                                    : t(
                                                          "profile.wechatMp.optionalPlaceholder",
                                                      )
                                            }
                                        />
                                    </FormField>
                                </div>

                                <div className="space-y-3 rounded-lg border border-border-subtle bg-canvas p-3">
                                    <label className="flex cursor-pointer items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 text-caption font-semibold text-ink">
                                                <Sparkles
                                                    className="h-3.5 w-3.5 shrink-0 text-brand"
                                                    aria-hidden="true"
                                                />
                                                <span>
                                                    {t(
                                                        "profile.wechatMp.aiReplyLabel",
                                                    )}
                                                </span>
                                            </div>
                                            <div className="mt-0.5 text-micro leading-relaxed text-ink-muted">
                                                {t(
                                                    "profile.wechatMp.aiReplyDesc",
                                                )}
                                            </div>
                                        </div>
                                        <input
                                            type="checkbox"
                                            checked={Boolean(
                                                form.aiReplyEnabled,
                                            )}
                                            onChange={(e) =>
                                                updateField(
                                                    "aiReplyEnabled",
                                                    e.target.checked,
                                                )
                                            }
                                            aria-label={t(
                                                "profile.wechatMp.aiReplyLabel",
                                            )}
                                            className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-ink outline-none"
                                        />
                                    </label>

                                    {form.aiReplyEnabled ? (
                                        <FormField
                                            label={t(
                                                "profile.wechatMp.aiReplyPromptLabel",
                                            )}
                                            htmlFor="wechat-mp-aiprompt"
                                        >
                                            <textarea
                                                id="wechat-mp-aiprompt"
                                                rows={2}
                                                maxLength={1000}
                                                value={form.aiReplyPrompt}
                                                onChange={(e) =>
                                                    updateField(
                                                        "aiReplyPrompt",
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder={t(
                                                    "profile.wechatMp.aiReplyPromptPlaceholder",
                                                )}
                                                className={`${formInputCls} resize-none py-2`}
                                            />
                                        </FormField>
                                    ) : null}
                                </div>

                                <FormField
                                    label={t(
                                        form.aiReplyEnabled
                                            ? "profile.wechatMp.autoReplyFallbackLabel"
                                            : "profile.wechatMp.autoReplyLabel",
                                    )}
                                    htmlFor="wechat-mp-autoreply"
                                >
                                    <textarea
                                        id="wechat-mp-autoreply"
                                        rows={2}
                                        maxLength={600}
                                        value={form.autoReplyText}
                                        onChange={(e) =>
                                            updateField(
                                                "autoReplyText",
                                                e.target.value,
                                            )
                                        }
                                        placeholder={t(
                                            "profile.wechatMp.autoReplyPlaceholder",
                                        )}
                                        className={`${formInputCls} resize-none py-2`}
                                    />
                                </FormField>
                            </div>
                        ) : null}
                    </div>

                    {formError ? (
                        <div
                            role="alert"
                            className="rounded-lg bg-danger-soft px-3 py-2 text-caption text-danger-fg"
                        >
                            {formError}
                        </div>
                    ) : null}
                </div>
            )}
        </Modal>
    );
};

export default WechatMpConfigModal;
