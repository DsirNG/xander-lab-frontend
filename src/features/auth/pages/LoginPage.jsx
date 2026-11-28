import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import {
    ArrowRight,
    KeyRound,
    LockKeyhole,
    Mail,
    MessageCircle,
    QrCode,
    RefreshCw,
} from "lucide-react";
import { twMerge } from "tailwind-merge";
import { authService } from "../services/authService";
import LoginTopologyCanvas from "../components/LoginTopologyCanvas";
import OtpCodeInput from "../components/OtpCodeInput";
import { useToast } from "@shared/hooks/useToast";
import Button from "@shared/ui/primitives/Button";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import { formInputCls } from "@shared/ui/forms/formStyles";
import styles from "./LoginPage.module.css";

const GoogleMark = () => (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
        <path
            fill="#4285F4"
            d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15Z"
        />
        <path
            fill="#34A853"
            d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.7-5.1c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.7-3.5-11.3-8.1H5.8v5.2A20 20 0 0 0 24 44Z"
        />
        <path
            fill="#FBBC05"
            d="M12.7 27.9a12 12 0 0 1 0-7.8v-5.2H5.8a20 20 0 0 0 0 18.2l6.9-5.2Z"
        />
        <path
            fill="#EA4335"
            d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.8 14.9l6.9 5.2C14.3 15.5 18.8 12 24 12Z"
        />
    </svg>
);

/**
 * Spatial monochrome authentication gateway:
 * - Left interactive 3D geodesic/wave topology canvas synced with typing, flips, QR, and privacy focus
 * - Right frosted spatial card with corner QR peel, 6-cell tactile OTP input, and Escape navigation
 */
const LoginPage = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const toast = useToast();
    const { t } = useTranslation();
    const reduceMotion = useReducedMotion();
    const fromPath = location.state?.from?.pathname || "/";
    const fromSearch = location.state?.from?.search || "";

    const [loading, setLoading] = useState(false);
    const [authMode, setAuthMode] = useState("login");
    const [loginType, setLoginType] = useState("password");
    const [showWechatQr, setShowWechatQr] = useState(false);
    const [passwordFocused, setPasswordFocused] = useState(false);
    const [pulseSignal, setPulseSignal] = useState(0);
    const [flipSignal, setFlipSignal] = useState(0);
    const [errorSignal, setErrorSignal] = useState(0);
    const [telemetry, setTelemetry] = useState({
        theta: "025.8",
        phi: "018.4",
        vertices: 537,
    });

    const [qrState, setQrState] = useState({
        ticket: "",
        image: "",
        status: "",
    });
    const qrTimerRef = useRef(null);
    const cardRef = useRef(null);
    const [formData, setFormData] = useState({
        account: "",
        password: "",
        code: "",
    });
    const [countdown, setCountdown] = useState(0);
    const [sendingCode, setSendingCode] = useState(false);
    const sendCodeLockRef = useRef(false);
    const [showResetPassword, setShowResetPassword] = useState(false);
    const [resetEmail, setResetEmail] = useState("");
    const [resetCode, setResetCode] = useState("");
    const [resetNewPassword, setResetNewPassword] = useState("");
    const [resetConfirmPassword, setResetConfirmPassword] = useState("");

    const triggerPulse = useCallback(() => {
        setPulseSignal((count) => count + 1);
    }, []);

    const triggerFlip = useCallback(() => {
        setFlipSignal((count) => count + 1);
    }, []);

    const triggerError = useCallback(() => {
        setErrorSignal((count) => count + 1);
    }, []);

    const stopQrPolling = useCallback(() => {
        if (qrTimerRef.current) window.clearInterval(qrTimerRef.current);
        qrTimerRef.current = null;
    }, []);

    const startQrLogin = async () => {
        stopQrPolling();
        setQrState({ ticket: "", image: "", status: "loading" });
        try {
            const result = await authService.qrCreate();
            setQrState({
                ticket: result.ticket,
                image: result.qrCode,
                status: "waiting",
            });
            qrTimerRef.current = window.setInterval(async () => {
                try {
                    const current = await authService.qrStatus(result.ticket);
                    if (!qrTimerRef.current) return;
                    setQrState((previous) => ({
                        ...previous,
                        status: current.status,
                        exchangeCode: current.exchangeCode,
                    }));
                    if (current.status === "EXPIRED") stopQrPolling();
                    if (
                        current.status === "CONFIRMED" &&
                        current.exchangeCode
                    ) {
                        stopQrPolling();
                        const token = await authService.qrExchange(
                            result.ticket,
                            current.exchangeCode,
                        );
                        if (token?.accessToken) {
                            toast.success(t("auth.login.authSuccess"));
                            navigate(`${fromPath}${fromSearch}`, {
                                replace: true,
                            });
                        }
                    }
                } catch {
                    // A transient poll failure is retried on the next tick.
                }
            }, 1500);
        } catch (err) {
            setQrState({ ticket: "", image: "", status: "error" });
            triggerError();
            toast.error(err.message || t("auth.login.qrUnavailable"));
        }
    };

    useEffect(() => () => stopQrPolling(), [stopQrPolling]);

    useEffect(() => {
        if (showWechatQr && !qrState.ticket && qrState.status !== "error") {
            startQrLogin();
        }
        if (!showWechatQr) stopQrPolling();
        // QR polling follows the view visibility, not each polling response.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [showWechatQr]);

    useEffect(() => {
        if (countdown <= 0) return undefined;
        const timer = window.setTimeout(
            () => setCountdown(countdown - 1),
            1000,
        );
        return () => window.clearTimeout(timer);
    }, [countdown]);

    const closeWechatQr = useCallback(() => {
        stopQrPolling();
        setQrState({ ticket: "", image: "", status: "" });
        setShowWechatQr(false);
        triggerFlip();
    }, [stopQrPolling, triggerFlip]);

    const closePasswordReset = useCallback(() => {
        if (resetEmail.trim()) {
            setFormData((current) => ({
                ...current,
                account: resetEmail.trim(),
            }));
        }
        setShowResetPassword(false);
        setResetCode("");
        setResetNewPassword("");
        setResetConfirmPassword("");
        setCountdown(0);
        setPasswordFocused(false);
        triggerFlip();
    }, [resetEmail, triggerFlip]);

    useEffect(() => {
        if (!showResetPassword && !showWechatQr) return undefined;
        const handleKeyDown = (event) => {
            if (event.key !== "Escape") return;
            if (showResetPassword) {
                closePasswordReset();
            } else if (showWechatQr) {
                closeWechatQr();
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [showResetPassword, showWechatQr, closePasswordReset, closeWechatQr]);

    const handleCardPointerMove = (event) => {
        const card = cardRef.current;
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
        card.style.setProperty("--my", `${event.clientY - rect.top}px`);
    };

    const handleChange = (event) => {
        const { name, value } = event.target;
        setFormData((current) => ({ ...current, [name]: value }));
        triggerPulse();
    };

    const handleOtpChange = (code) => {
        setFormData((current) => ({ ...current, code }));
        triggerPulse();
    };

    const sendVerificationCode = async (email) => {
        if (sendingCode || sendCodeLockRef.current || countdown > 0) return;
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            triggerError();
            toast.warning(t("auth.login.invalidEmail"));
            return;
        }
        sendCodeLockRef.current = true;
        setSendingCode(true);
        try {
            await authService.sendCode(email.trim());
            setCountdown(60);
            triggerPulse();
            toast.success(t("auth.login.codeSent"));
        } catch (err) {
            triggerError();
            toast.error(err.message || t("auth.login.codeSendFailed"));
        } finally {
            sendCodeLockRef.current = false;
            setSendingCode(false);
        }
    };

    const handleSendCode = () => sendVerificationCode(formData.account);
    const handleSendResetCode = () => sendVerificationCode(resetEmail);

    const openPasswordReset = () => {
        setResetEmail(formData.account.includes("@") ? formData.account : "");
        setResetCode("");
        setResetNewPassword("");
        setResetConfirmPassword("");
        setCountdown(0);
        setShowWechatQr(false);
        setPasswordFocused(false);
        setShowResetPassword(true);
        triggerFlip();
    };

    const handleResetPassword = async (event) => {
        event.preventDefault();
        if (resetNewPassword.length < 6 || resetNewPassword.length > 72) {
            triggerError();
            toast.warning(t("auth.login.passwordLength"));
            return;
        }
        if (resetNewPassword !== resetConfirmPassword) {
            triggerError();
            toast.warning(t("auth.login.passwordMismatch"));
            return;
        }

        setLoading(true);
        try {
            await authService.resetPassword({
                email: resetEmail.trim(),
                code: resetCode,
                newPassword: resetNewPassword,
            });
            setFormData((current) => ({
                ...current,
                account: resetEmail.trim(),
                password: "",
                code: "",
            }));
            setLoginType("password");
            closePasswordReset();
            toast.success(t("auth.login.passwordResetSuccess"));
        } catch (err) {
            triggerError();
            toast.error(err.message || t("auth.login.passwordResetFailed"));
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setLoading(true);
        try {
            await authService.login({
                ...formData,
                type: authMode === "register" ? "code" : loginType,
            });
            toast.success(t("auth.login.authSuccess"));
            navigate(`${fromPath}${fromSearch}`, { replace: true });
        } catch (err) {
            triggerError();
            toast.error(err.message || t("auth.login.authFailed"));
        } finally {
            setLoading(false);
        }
    };

    const selectAuthMode = (mode) => {
        setShowResetPassword(false);
        setAuthMode(mode);
        setLoginType(mode === "register" ? "code" : "password");
        setShowWechatQr(false);
        setPasswordFocused(false);
        triggerFlip();
    };

    const toggleLoginType = () => {
        setLoginType((current) => (current === "password" ? "code" : "password"));
        setPasswordFocused(false);
        triggerPulse();
    };

    const openWechatQr = () => {
        setShowResetPassword(false);
        setPasswordFocused(false);
        setQrState({ ticket: "", image: "", status: "" });
        setShowWechatQr(true);
        triggerFlip();
    };

    const isCodeFlow = authMode === "register" || loginType === "code";
    const visualState = loading
        ? "loading"
        : showWechatQr
          ? "qr"
          : passwordFocused
            ? "privacy"
            : "idle";

    const inputClassName = twMerge(
        formInputCls,
        "h-11 rounded-xl border border-border bg-surface px-3.5 text-body text-ink shadow-none placeholder:text-ink-faint transition-colors hover:border-border-strong",
    );

    const headingText = showWechatQr
        ? t("auth.login.wechatQrTitle")
        : showResetPassword
          ? t("auth.login.resetPasswordTitle")
          : authMode === "login"
            ? t("auth.login.welcomeBack")
            : t("auth.login.registerTitle");

    const subtitleText = showWechatQr
        ? t("auth.login.loginSubtitle")
        : showResetPassword
          ? t("auth.login.resetPasswordDescription")
          : authMode === "login"
            ? t("auth.login.loginSubtitle")
            : t("auth.login.registerSubtitle");

    return (
        <main className={styles.page}>
            <section className={styles.artwork}>
                <div className={styles.artworkCanvasLayer}>
                    <LoginTopologyCanvas
                        pulseSignal={pulseSignal}
                        flipSignal={flipSignal}
                        errorSignal={errorSignal}
                        visualState={visualState}
                        onTelemetry={setTelemetry}
                    />
                </div>
                <div className={styles.artworkVignette} aria-hidden="true" />
                <div className={styles.hudTop} aria-hidden="true">
                    <span>{`θ ${telemetry.theta}° · φ ${telemetry.phi}°`}</span>
                    <span>
                        {`${t("auth.login.systemStatus")} ${t("auth.login.systemSecure")} · N=${telemetry.vertices}`}
                    </span>
                </div>
                <div className={styles.artworkCopy}>
                    <div className={styles.artworkEyebrow}>
                        <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 rounded-full bg-ink/70"
                        />
                        <span>{t("auth.login.identityGateway")}</span>
                    </div>
                    <div className={styles.artworkTitle}>
                        {t("auth.login.brandTagline")}
                    </div>
                </div>
            </section>

            <section className={styles.formSection}>
                <div className={styles.formSectionMask} aria-hidden="true" />
                <div className={styles.cardPerspective}>
                    <motion.div
                        ref={cardRef}
                        onPointerMove={handleCardPointerMove}
                        animate={
                            reduceMotion
                                ? undefined
                                : { opacity: 1, y: 0, scale: 1 }
                        }
                        initial={
                            reduceMotion
                                ? false
                                : { opacity: 0, y: 12, scale: 0.99 }
                        }
                        transition={{
                            duration: 0.28,
                            ease: [0.22, 1, 0.36, 1],
                        }}
                        className={styles.formCard}
                    >
                        <div
                            className={styles.formSpotlight}
                            aria-hidden="true"
                        />

                        {!showResetPassword && (
                            <button
                                type="button"
                                onClick={
                                    showWechatQr ? closeWechatQr : openWechatQr
                                }
                                aria-label={t(
                                    showWechatQr
                                        ? "auth.login.passwordAuth"
                                        : "auth.login.qrAuth",
                                )}
                                title={t(
                                    showWechatQr
                                        ? "auth.login.passwordAuth"
                                        : "auth.login.qrAuth",
                                )}
                                className={styles.cornerPeel}
                            >
                                {showWechatQr ? (
                                    <KeyRound
                                        aria-hidden="true"
                                        className="h-[18px] w-[18px]"
                                    />
                                ) : (
                                    <QrCode
                                        aria-hidden="true"
                                        className="h-[18px] w-[18px]"
                                    />
                                )}
                                <span
                                    className={styles.cornerPeelFold}
                                    aria-hidden="true"
                                />
                            </button>
                        )}

                        <div className={styles.formContainer}>
                            <Link
                                to="/"
                                aria-label="DinQorAI"
                                className={styles.brand}
                            >
                                <img
                                    src="/assets/workspace/workspace-logo.png"
                                    alt=""
                                    className="h-9 w-9 rounded-xl object-contain"
                                />
                                <span className="text-heading font-semibold tracking-tight text-ink">
                                    DinQor
                                </span>
                            </Link>

                            <div
                                role="heading"
                                aria-level={1}
                                className="pr-10 text-display font-bold tracking-tight text-ink"
                            >
                                {headingText}
                            </div>
                            <div className="mt-2 text-body leading-relaxed text-ink-muted">
                                {subtitleText}
                            </div>

                            {showWechatQr ? (
                                <div className="mt-6 flex min-w-0 flex-col items-center text-center">
                                    <div className={styles.qrFrame}>
                                        <span
                                            aria-hidden="true"
                                            className={twMerge(
                                                styles.qrCorner,
                                                styles.qrCornerTl,
                                            )}
                                        />
                                        <span
                                            aria-hidden="true"
                                            className={twMerge(
                                                styles.qrCorner,
                                                styles.qrCornerTr,
                                            )}
                                        />
                                        <span
                                            aria-hidden="true"
                                            className={twMerge(
                                                styles.qrCorner,
                                                styles.qrCornerBl,
                                            )}
                                        />
                                        <span
                                            aria-hidden="true"
                                            className={twMerge(
                                                styles.qrCorner,
                                                styles.qrCornerBr,
                                            )}
                                        />
                                        {qrState.status !== "EXPIRED" &&
                                            qrState.status !== "error" && (
                                                <span
                                                    aria-hidden="true"
                                                    className={
                                                        styles.qrScanLine
                                                    }
                                                />
                                            )}
                                        {qrState.image ? (
                                            <img
                                                src={qrState.image}
                                                alt={t("auth.login.qrAlt")}
                                                className="aspect-square w-52 max-w-full rounded-xl bg-white p-2"
                                            />
                                        ) : (
                                            <div
                                                role="status"
                                                className="h-52 w-52 animate-pulse rounded-xl bg-surface-muted"
                                            />
                                        )}
                                    </div>
                                    <div
                                        role="status"
                                        className="mt-4 text-caption text-ink-muted"
                                    >
                                        {qrState.status === "CONFIRMED"
                                            ? t("auth.login.qrConfirmed")
                                            : qrState.status === "EXPIRED"
                                              ? t("auth.login.qrExpired")
                                              : qrState.status === "error"
                                                ? t("auth.login.qrUnavailable")
                                                : t("auth.login.qrHint")}
                                    </div>
                                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                                        {(qrState.status === "EXPIRED" ||
                                            qrState.status === "error") && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                icon={RefreshCw}
                                                onClick={startQrLogin}
                                                variant="outline"
                                                className="rounded-full"
                                            >
                                                {t("auth.login.qrRefresh")}
                                            </Button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={closeWechatQr}
                                            className="rounded-full px-3.5 py-1.5 text-caption font-medium text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-none"
                                        >
                                            {t("auth.login.qrBack")}
                                        </button>
                                    </div>
                                </div>
                            ) : showResetPassword ? (
                                <form
                                    onSubmit={handleResetPassword}
                                    className="mt-6 space-y-5"
                                >
                                    <div className="space-y-4">
                                        <FormField
                                            label={t("auth.login.emailLabel")}
                                            htmlFor="reset-email"
                                        >
                                            <div className="relative">
                                                <input
                                                    id="reset-email"
                                                    type="email"
                                                    autoComplete="email"
                                                    required
                                                    value={resetEmail}
                                                    onChange={(event) => {
                                                        setResetEmail(
                                                            event.target.value,
                                                        );
                                                        triggerPulse();
                                                    }}
                                                    className={twMerge(
                                                        inputClassName,
                                                        "pr-32",
                                                    )}
                                                    placeholder={t(
                                                        "auth.login.emailPlaceholder",
                                                    )}
                                                />
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    disabled={
                                                        countdown > 0 ||
                                                        sendingCode
                                                    }
                                                    loading={sendingCode}
                                                    onClick={
                                                        handleSendResetCode
                                                    }
                                                    className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full px-2.5 text-ink hover:bg-surface-muted hover:text-ink-secondary"
                                                >
                                                    {countdown > 0
                                                        ? `${countdown}s`
                                                        : t(
                                                              "auth.login.sendCode",
                                                          )}
                                                </Button>
                                            </div>
                                        </FormField>
                                        <FormField
                                            label={t("auth.login.codeLabel")}
                                            htmlFor="reset-code"
                                        >
                                            <OtpCodeInput
                                                id="reset-code"
                                                name="resetCode"
                                                value={resetCode}
                                                onChange={(value) => {
                                                    setResetCode(value);
                                                    triggerPulse();
                                                }}
                                                ariaLabel={t(
                                                    "auth.login.codeLabel",
                                                )}
                                                disabled={loading}
                                            />
                                        </FormField>
                                        <FormField
                                            label={t(
                                                "auth.login.newPasswordLabel",
                                            )}
                                            htmlFor="reset-new-password"
                                            hint={t(
                                                "auth.login.passwordLength",
                                            )}
                                        >
                                            <div
                                                onFocus={() =>
                                                    setPasswordFocused(true)
                                                }
                                                onBlur={() =>
                                                    setPasswordFocused(false)
                                                }
                                            >
                                                <PasswordInput
                                                    id="reset-new-password"
                                                    autoComplete="new-password"
                                                    required
                                                    minLength={6}
                                                    maxLength={72}
                                                    value={resetNewPassword}
                                                    onChange={(event) => {
                                                        setResetNewPassword(
                                                            event.target.value,
                                                        );
                                                        triggerPulse();
                                                    }}
                                                    className={inputClassName}
                                                    placeholder={t(
                                                        "auth.login.newPasswordPlaceholder",
                                                    )}
                                                />
                                            </div>
                                        </FormField>
                                        <FormField
                                            label={t(
                                                "auth.login.confirmPasswordLabel",
                                            )}
                                            htmlFor="reset-confirm-password"
                                        >
                                            <div
                                                onFocus={() =>
                                                    setPasswordFocused(true)
                                                }
                                                onBlur={() =>
                                                    setPasswordFocused(false)
                                                }
                                            >
                                                <PasswordInput
                                                    id="reset-confirm-password"
                                                    autoComplete="new-password"
                                                    required
                                                    minLength={6}
                                                    maxLength={72}
                                                    value={resetConfirmPassword}
                                                    onChange={(event) => {
                                                        setResetConfirmPassword(
                                                            event.target.value,
                                                        );
                                                        triggerPulse();
                                                    }}
                                                    className={inputClassName}
                                                    placeholder={t(
                                                        "auth.login.confirmPasswordPlaceholder",
                                                    )}
                                                />
                                            </div>
                                        </FormField>
                                    </div>
                                    <Button
                                        type="submit"
                                        loading={loading}
                                        variant="ink"
                                        size="lg"
                                        block
                                        className={twMerge(
                                            "min-h-11 rounded-full",
                                            styles.submitSheen,
                                        )}
                                    >
                                        {t("auth.login.resetPasswordSubmit")}
                                    </Button>
                                    <button
                                        type="button"
                                        onClick={closePasswordReset}
                                        className="w-full text-center text-caption font-medium text-ink-muted transition-colors hover:text-ink focus-visible:outline-none"
                                    >
                                        {t("auth.login.backToLogin")}
                                    </button>
                                </form>
                            ) : (
                                <form
                                    onSubmit={handleSubmit}
                                    className="mt-6 space-y-5"
                                >
                                    <div className="space-y-4">
                                        <FormField
                                            label={
                                                isCodeFlow
                                                    ? t("auth.login.emailLabel")
                                                    : t(
                                                          "auth.login.accountLabel",
                                                      )
                                            }
                                            htmlFor="account"
                                        >
                                            <div className="relative">
                                                <Mail
                                                    aria-hidden="true"
                                                    className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
                                                />
                                                <input
                                                    type={
                                                        isCodeFlow
                                                            ? "email"
                                                            : "text"
                                                    }
                                                    id="account"
                                                    name="account"
                                                    autoComplete={
                                                        isCodeFlow
                                                            ? "email"
                                                            : "username"
                                                    }
                                                    required
                                                    value={formData.account}
                                                    onChange={handleChange}
                                                    className={twMerge(
                                                        inputClassName,
                                                        isCodeFlow
                                                            ? "pl-11 pr-32"
                                                            : "pl-11",
                                                    )}
                                                    placeholder={
                                                        isCodeFlow
                                                            ? t(
                                                                  "auth.login.emailPlaceholder",
                                                              )
                                                            : t(
                                                                  "auth.login.accountPlaceholder",
                                                              )
                                                    }
                                                />
                                                {isCodeFlow && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        disabled={countdown > 0}
                                                        loading={sendingCode}
                                                        onClick={handleSendCode}
                                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full px-2.5 text-ink hover:bg-surface-muted hover:text-ink-secondary"
                                                    >
                                                        {countdown > 0
                                                            ? `${countdown}s`
                                                            : t(
                                                                  "auth.login.sendCode",
                                                              )}
                                                    </Button>
                                                )}
                                            </div>
                                        </FormField>

                                        {isCodeFlow ? (
                                            <FormField
                                                label={t(
                                                    "auth.login.codeLabel",
                                                )}
                                                htmlFor="code"
                                            >
                                                <OtpCodeInput
                                                    id="code"
                                                    name="code"
                                                    value={formData.code}
                                                    onChange={handleOtpChange}
                                                    ariaLabel={t(
                                                        "auth.login.codeLabel",
                                                    )}
                                                    disabled={loading}
                                                />
                                            </FormField>
                                        ) : (
                                            <FormField
                                                label={t(
                                                    "auth.login.passwordLabel",
                                                )}
                                                htmlFor="password"
                                            >
                                                <div
                                                    onFocus={() =>
                                                        setPasswordFocused(true)
                                                    }
                                                    onBlur={() =>
                                                        setPasswordFocused(
                                                            false,
                                                        )
                                                    }
                                                >
                                                    <PasswordInput
                                                        id="password"
                                                        name="password"
                                                        autoComplete="current-password"
                                                        required
                                                        value={
                                                            formData.password
                                                        }
                                                        onChange={handleChange}
                                                        leading={
                                                            <LockKeyhole
                                                                aria-hidden="true"
                                                                className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
                                                            />
                                                        }
                                                        className={twMerge(
                                                            inputClassName,
                                                            "pl-11",
                                                        )}
                                                        placeholder={t(
                                                            "auth.login.passwordPlaceholder",
                                                        )}
                                                    />
                                                </div>
                                            </FormField>
                                        )}

                                        {authMode === "login" && (
                                            <div className="flex items-center justify-between gap-3">
                                                <button
                                                    type="button"
                                                    onClick={toggleLoginType}
                                                    className="text-caption font-medium text-ink-secondary transition-colors hover:text-ink focus-visible:outline-none"
                                                >
                                                    {t(
                                                        loginType === "password"
                                                            ? "auth.login.switchToCode"
                                                            : "auth.login.switchToPassword",
                                                    )}
                                                </button>
                                                {!isCodeFlow && (
                                                    <button
                                                        type="button"
                                                        onClick={
                                                            openPasswordReset
                                                        }
                                                        className="text-caption font-medium text-ink-muted transition-colors hover:text-ink focus-visible:outline-none"
                                                    >
                                                        {t(
                                                            "auth.login.forgotPassword",
                                                        )}
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <Button
                                        type="submit"
                                        loading={loading}
                                        variant="ink"
                                        size="lg"
                                        block
                                        icon={ArrowRight}
                                        iconPosition="right"
                                        className={twMerge(
                                            "min-h-11 rounded-full",
                                            styles.submitSheen,
                                        )}
                                    >
                                        {authMode === "register"
                                            ? t("auth.login.registerSubmit")
                                            : t("auth.login.login")}
                                    </Button>

                                    {isCodeFlow && (
                                        <div className="text-center text-caption leading-relaxed text-ink-faint">
                                            {authMode === "register"
                                                ? t(
                                                      "auth.login.autoRegisterHint",
                                                  )
                                                : t("auth.login.codeLoginHint")}
                                        </div>
                                    )}
                                </form>
                            )}

                            {!showWechatQr && !showResetPassword && (
                                <>
                                    <div className="my-5 flex items-center gap-3">
                                        <span className="h-px flex-1 bg-border-subtle" />
                                        <span className="text-caption text-ink-faint">
                                            {t("auth.login.socialDivider")}
                                        </span>
                                        <span className="h-px flex-1 bg-border-subtle" />
                                    </div>

                                    <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
                                        <button
                                            type="button"
                                            onClick={openWechatQr}
                                            className="flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-body font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-hover focus-visible:outline-none"
                                        >
                                            <MessageCircle
                                                aria-hidden="true"
                                                className="h-4 w-4 text-[#07c160]"
                                            />
                                            {t("auth.login.wechat")}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                toast.warning(
                                                    t(
                                                        "auth.login.googleUnavailable",
                                                    ),
                                                )
                                            }
                                            className="flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-body font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-hover focus-visible:outline-none"
                                            aria-label={t("auth.login.google")}
                                        >
                                            <GoogleMark />
                                            {t("auth.login.google")}
                                        </button>
                                    </div>

                                    <div className="mt-5 border-t border-border-subtle pt-4 text-center">
                                        {authMode === "login" ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    selectAuthMode("register")
                                                }
                                                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-caption font-semibold text-ink transition-colors hover:bg-surface-hover focus-visible:outline-none"
                                            >
                                                <span>
                                                    {t("auth.login.register")}
                                                </span>
                                                <ArrowRight
                                                    aria-hidden="true"
                                                    className="h-3.5 w-3.5"
                                                />
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    selectAuthMode("login")
                                                }
                                                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-caption font-semibold text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-none"
                                            >
                                                {t("auth.login.backToLogin")}
                                            </button>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </motion.div>
                </div>
            </section>
        </main>
    );
};

export default LoginPage;
