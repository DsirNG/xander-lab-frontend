import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ShieldCheck } from "lucide-react";
import { useToast } from "@shared/hooks/useToast";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import Button from "@shared/ui/primitives/Button";
import { changePassword } from "@features/auth";

const PasswordSettingsPanel = () => {
    const { t } = useTranslation();
    const toast = useToast();
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (newPassword !== confirmPassword) {
            toast.warning(t("profile.security.passwordMismatch"));
            return;
        }

        setSaving(true);
        try {
            await changePassword({ currentPassword, newPassword });
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            toast.success(t("profile.security.passwordUpdated"));
        } catch {
            // Shared HTTP handling presents the server error.
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="max-w-xl space-y-6">
            <div>
                <div className="text-title font-semibold tracking-tight text-ink">
                    {t("profile.security.title")}
                </div>
                <div className="mt-1 text-caption leading-5 text-ink-muted">
                    {t("profile.security.description")}
                </div>
            </div>
            <form
                onSubmit={handleSubmit}
                className="space-y-4 rounded-card border border-border-subtle bg-surface/40 p-5"
            >
                <FormField
                    label={t("profile.security.currentPassword")}
                    htmlFor="security-current-password"
                >
                    <PasswordInput
                        id="security-current-password"
                        autoComplete="current-password"
                        required
                        maxLength={256}
                        value={currentPassword}
                        onChange={(event) =>
                            setCurrentPassword(event.target.value)
                        }
                        className="rounded-xl"
                    />
                </FormField>
                <FormField
                    label={t("profile.security.newPassword")}
                    htmlFor="security-new-password"
                    hint={t("profile.security.passwordLength")}
                >
                    <PasswordInput
                        id="security-new-password"
                        autoComplete="new-password"
                        required
                        minLength={6}
                        maxLength={72}
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        className="rounded-xl"
                    />
                </FormField>
                <FormField
                    label={t("profile.security.confirmPassword")}
                    htmlFor="security-confirm-password"
                >
                    <PasswordInput
                        id="security-confirm-password"
                        autoComplete="new-password"
                        required
                        minLength={6}
                        maxLength={72}
                        value={confirmPassword}
                        onChange={(event) =>
                            setConfirmPassword(event.target.value)
                        }
                        className="rounded-xl"
                    />
                </FormField>
                <div className="pt-1">
                    <Button
                        type="submit"
                        variant="ink"
                        icon={ShieldCheck}
                        loading={saving}
                        disabled={saving}
                        className="rounded-full px-6"
                    >
                        {t("profile.security.submit")}
                    </Button>
                </div>
            </form>
        </section>
    );
};

export default PasswordSettingsPanel;
