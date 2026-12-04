import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import Modal from "@shared/ui/overlays/Modal";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import { formInputCls } from "@shared/ui/forms/formStyles";
import { domainService } from "../services/domainService";

/** Mounted only while open: closing aborts reads and drops plaintext from local state. */
export default function DomainCredentialsDialog({ provider, onClose }) {
    const { t } = useTranslation();
    const [password, setPassword] = useState("");
    const [pending, setPending] = useState(false);
    const [notice, setNotice] = useState("");
    const lifetime = useRef(null);
    const lock = useRef(false);
    useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        return () => controller.abort();
    }, []);
    async function reveal() {
        if (lock.current) return;
        lock.current = true;
        setPending(true);
        setNotice("");
        const signal = lifetime.current.signal;
        try {
            const result = await domainService.providerPassword(provider.id, { signal });
            if (!signal.aborted) setPassword(result.password);
        } catch {
            if (!signal.aborted) setNotice(t("domains.revealFailed"));
        } finally {
            lock.current = false;
            if (!signal.aborted) setPending(false);
        }
    }
    async function copy(value) {
        try {
            await navigator.clipboard.writeText(value);
            if (!lifetime.current.signal.aborted) setNotice(t("domains.copied"));
        } catch {
            if (!lifetime.current.signal.aborted) setNotice(t("domains.copyFailed"));
        }
    }
    return <Modal isOpen onClose={onClose} title={t("domains.credentials")} width="max-w-lg" height={480} footer={<a href={provider.consoleUrl} target="_blank" rel="noopener noreferrer" className="text-body text-ink underline">{t("domains.open")}</a>}>
        <div className="space-y-4">
            <div className="text-title text-ink">{provider.name}</div>
            <FormField label={t("domains.account")} htmlFor="domain-login-account"><div className="flex gap-2"><input id="domain-login-account" className={formInputCls} value={provider.account} readOnly /><Button variant="outline" onClick={() => copy(provider.account)}>{t("domains.copyAccount")}</Button></div></FormField>
            {password ? <FormField label={t("domains.password")} htmlFor="domain-login-password"><div className="flex gap-2"><PasswordInput id="domain-login-password" value={password} readOnly wrapperClassName="min-w-0 flex-1" autoComplete="off" /><Button variant="outline" onClick={() => copy(password)}>{t("domains.copyPassword")}</Button></div></FormField>
                : provider.hasPassword ? <Button loading={pending} variant="outline" onClick={reveal}>{t("domains.readPassword")}</Button> : <div className="text-body text-ink-muted">{t("domains.passwordNotSaved")}</div>}
            <div className="text-caption text-ink-muted">{t("domains.loginHint")}</div>
            {notice && <div role="status" className="text-body text-ink-secondary">{notice}</div>}
        </div>
    </Modal>;
}
