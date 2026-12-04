import Button from "@shared/ui/primitives/Button";
import React, { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    AtSign,
    CalendarDays,
    Camera,
    CheckCircle2,
    Loader2,
    Shield,
    UserRound,
} from "lucide-react";
import { upload as uploadFile } from "@api";
import { updateProfile, useAuthSession } from "@features/auth";
import { useToast } from "@shared/hooks/useToast";
import FormField from "@shared/ui/forms/FormField";
import { formInputCls } from "@shared/ui/forms/formStyles";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const AVATAR_CONTENT_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
]);

/**
 * 账户信息面板：空间化头像与昵称编辑卡 + 四宫格只读元数据条。
 */
const AccountInfoPanel = () => {
    const { t, i18n } = useTranslation();
    const toast = useToast();
    const { userInfo } = useAuthSession();
    const [nickname, setNickname] = useState(
        userInfo?.nickname || userInfo?.username || "",
    );
    const [avatar, setAvatar] = useState(userInfo?.avatar || "");
    const [saving, setSaving] = useState(false);
    const [avatarUploading, setAvatarUploading] = useState(false);
    const [avatarError, setAvatarError] = useState(false);
    const avatarInputRef = useRef(null);

    const dateFormatter = useMemo(
        () =>
            new Intl.DateTimeFormat(i18n.language, {
                dateStyle: "medium",
            }),
        [i18n.language],
    );

    const displayName = userInfo?.nickname || userInfo?.username || "";
    const avatarText = (displayName || "XL").slice(0, 2).toUpperCase();

    const handleAvatarError = useCallback(() => setAvatarError(true), []);
    const handleAvatarLoad = useCallback(() => setAvatarError(false), []);

    const avatarPreview =
        avatar.trim() && !avatarError ? (
            <img
                src={avatar.trim()}
                alt={t("profile.account.avatar")}
                onError={handleAvatarError}
                onLoad={handleAvatarLoad}
                className="h-full w-full rounded-full object-cover"
            />
        ) : null;

    const handleAvatarFileChange = async (event) => {
        const input = event.currentTarget;
        const file = input.files?.[0];
        input.value = "";
        if (!file) return;
        if (
            !AVATAR_CONTENT_TYPES.has(file.type) ||
            file.size > MAX_AVATAR_BYTES
        ) {
            toast.error(t("profile.account.avatarInvalid"));
            return;
        }

        setAvatarUploading(true);
        try {
            const uploaded = await uploadFile("/api/upload/oss", file, {
                fieldName: "file",
                extraData: { type: "avatar" },
                config: { _silent: true },
            });
            if (typeof uploaded?.url !== "string" || !uploaded.url.trim())
                throw new Error("Avatar upload response did not include a URL");

            const avatarUrl = new URL(
                uploaded.url,
                window.location.origin,
            ).toString();
            setAvatar(avatarUrl);
            setAvatarError(false);
            toast.info(t("profile.account.avatarUploadReady"));
        } catch {
            toast.error(t("profile.account.avatarUploadFailed"));
        } finally {
            setAvatarUploading(false);
        }
    };

    const handleSave = async () => {
        const trimmedNickname = nickname.trim();
        if (!trimmedNickname) {
            toast.error(t("profile.account.nicknameRequired"));
            return;
        }
        setSaving(true);
        try {
            const updated = await updateProfile({
                nickname: trimmedNickname,
                avatar: avatar.trim(),
            });
            window.dispatchEvent(
                new CustomEvent("auth:user-updated", {
                    detail: { user: updated },
                }),
            );
            toast.success(t("profile.account.saved"));
        } catch {
            // Shared HTTP handling presents the server error.
        } finally {
            setSaving(false);
        }
    };

    const readonlyFields = [
        {
            key: "username",
            label: t("profile.account.username"),
            value: userInfo?.username || "—",
            icon: UserRound,
        },
        {
            key: "email",
            label: t("profile.account.email"),
            value: userInfo?.email || userInfo?.username || "—",
            icon: AtSign,
        },
        {
            key: "role",
            label: t("profile.account.role"),
            value: userInfo?.role || "—",
            icon: Shield,
        },
        {
            key: "createdAt",
            label: t("profile.account.memberSince"),
            value: userInfo?.createdAt
                ? dateFormatter.format(new Date(userInfo.createdAt))
                : "—",
            icon: CalendarDays,
        },
    ];

    return (
        <section className="space-y-6">
            <div>
                <div className="text-title font-semibold tracking-tight text-ink">
                    {t("profile.account.title")}
                </div>
                <div className="mt-1 text-caption leading-5 text-ink-muted">
                    {t("profile.account.description")}
                </div>
            </div>

            {/* Interactive Profile Identity Editor */}
            <div className="flex flex-col gap-5 rounded-card border border-border-subtle bg-surface/50 p-5 sm:flex-row sm:items-center sm:gap-6">
                <div className="flex shrink-0 flex-col items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={avatarUploading || saving}
                        className="group relative h-20 w-20 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-wait"
                        title={t("profile.account.uploadAvatar")}
                        aria-label={t("profile.account.uploadAvatar")}
                    >
                        <span className="relative block h-full w-full overflow-hidden rounded-full bg-surface-muted text-title font-semibold uppercase text-ink ring-1 ring-border transition-all duration-200 group-hover:ring-border-strong">
                            {avatarPreview ? (
                                <span className="block h-full w-full transition-transform duration-200 group-hover:scale-[1.03]">
                                    {avatarPreview}
                                </span>
                            ) : (
                                <span className="grid h-full w-full place-items-center transition-colors duration-200 group-hover:bg-surface-hover">
                                    {avatarText}
                                </span>
                            )}
                            {avatarUploading ? (
                                <span className="absolute inset-0 grid place-items-center bg-canvas/70 text-ink backdrop-blur-[2px]">
                                    <Loader2
                                        className="h-5 w-5 animate-spin"
                                        aria-hidden="true"
                                    />
                                </span>
                            ) : null}
                        </span>
                        <span
                            aria-hidden="true"
                            className="absolute -bottom-0.5 -right-0.5 grid h-7 w-7 place-items-center rounded-full border-2 border-surface-elevated bg-surface-elevated text-ink-secondary shadow-subtle ring-1 ring-border/70 transition-all duration-150 group-hover:scale-105 group-hover:bg-ink group-hover:text-canvas group-hover:ring-ink"
                        >
                            <Camera className="h-3.5 w-3.5" />
                        </span>
                    </button>
                    <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        onChange={handleAvatarFileChange}
                        disabled={avatarUploading || saving}
                        className="sr-only"
                        tabIndex={-1}
                        aria-hidden="true"
                    />
                    <div
                        className={`max-w-40 text-center text-micro ${
                            avatarError ? "text-danger" : "text-ink-faint"
                        }`}
                    >
                        {avatarError
                            ? t("profile.account.avatarInvalid")
                            : t("profile.account.avatarHint")}
                    </div>
                </div>

                <div className="min-w-0 flex-1 space-y-3.5">
                    <FormField
                        label={t("profile.account.nickname")}
                        htmlFor="account-nickname"
                    >
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                            <div className="relative min-w-0 flex-1">
                                <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                                <input
                                    id="account-nickname"
                                    type="text"
                                    maxLength={30}
                                    value={nickname}
                                    onChange={(event) =>
                                        setNickname(event.target.value)
                                    }
                                    placeholder={t(
                                        "profile.account.nicknamePlaceholder",
                                    )}
                                    className={`${formInputCls} rounded-full pl-10`}
                                />
                            </div>
                            <Button
                                onClick={handleSave}
                                variant="ink"
                                icon={CheckCircle2}
                                loading={saving}
                                disabled={avatarUploading}
                                className="shrink-0 rounded-full px-5"
                            >
                                {t("profile.account.save")}
                            </Button>
                        </div>
                    </FormField>
                </div>
            </div>

            {/* 2x2 Hairline Account Metadata Grid */}
            <div className="grid overflow-hidden rounded-card border border-border-subtle bg-surface/40 divide-y divide-border-subtle sm:grid-cols-2 sm:divide-y-0">
                {readonlyFields.map((field, index) => {
                    const Icon = field.icon;
                    return (
                        <div
                            key={field.key}
                            className={`flex items-center gap-3.5 px-4 py-3.5 border-border-subtle transition-colors hover:bg-surface/80 ${
                                index >= 2 ? "sm:border-t" : ""
                            } ${index % 2 === 1 ? "sm:border-l" : ""}`}
                        >
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface-muted text-ink-muted">
                                <Icon className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0">
                                <div className="text-micro font-medium text-ink-faint">
                                    {field.label}
                                </div>
                                <div
                                    className="truncate text-caption font-semibold text-ink"
                                    title={field.value}
                                >
                                    {field.value}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
};

export default AccountInfoPanel;
