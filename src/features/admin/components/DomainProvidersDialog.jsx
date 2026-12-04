import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import Modal from "@shared/ui/overlays/Modal";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import DataTable from "@shared/ui/data-display/DataTable";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import { formInputCls } from "@shared/ui/forms/formStyles";
import { domainService } from "../services/domainService";

const blank = { name: "", consoleUrl: "", account: "", password: "", defaultRecipient: "", clearPassword: false };

/** Provider passwords are write-only in this editor; blank keeps an existing password. */
export default function DomainProvidersDialog({ resource, onClose, onSaved }) {
    const { t } = useTranslation();
    const [draft, setDraft] = useState(null);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const rows = resource.data?.records || [];
    const currentPage = Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize)));
    const [removing, setRemoving] = useState(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    const lock = useRef(false);
    const lifetime = useRef(null);
    useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        return () => controller.abort();
    }, []);
    async function mutate(remove) {
        if (lock.current) return;
        lock.current = true;
        setPending(true);
        setError("");
        const signal = lifetime.current.signal;
        try {
            const row = await (remove ? domainService.removeProvider(removing, { signal }) : domainService.saveProvider(draft, { signal }));
            if (signal.aborted) return;
            setDraft(null);
            setRemoving(null);
            resource.reload();
            onSaved(remove ? null : row);
        } catch (failure) {
            if (!signal.aborted) setError(failure?.response?.data?.message || t("domains.failed"));
        } finally {
            lock.current = false;
            if (!signal.aborted) setPending(false);
        }
    }
    const columns = [
        { key: "name", title: t("domains.providerName") },
        { key: "account", title: t("domains.account") },
        { key: "password", title: t("domains.password"), render: row => t(row.hasPassword ? "domains.passwordSaved" : "domains.passwordNotSaved") },
        { key: "actions", title: t("domains.actions"), render: row => <div className="flex gap-2 whitespace-nowrap">
            <Button variant="ghost" size="sm" onClick={() => { setError(""); setDraft({ ...row, password: "", clearPassword: false }); }}>{t("domains.editProvider")}</Button>
            <Button variant="ghost" size="sm" onClick={() => { setError(""); setRemoving(row); }}>{t("domains.remove")}</Button>
        </div> },
    ];
    return <>
        <Modal isOpen onClose={() => { if (!lock.current) onClose(); }} title={t("domains.providers")} width="max-w-4xl" height={600} bodyScrollable={false}>
            <div className="flex h-full min-h-0 flex-col gap-3">
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3"><div className="text-caption text-ink-muted">{t("domains.providersHint")}</div><Button onClick={() => { setError(""); setDraft({ ...blank }); }}>{t("domains.addProvider")}</Button></div>
                <DataTable columns={columns} rows={rows.slice((currentPage - 1) * pageSize, currentPage * pageSize)} page={currentPage} pageSize={pageSize} total={rows.length} onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); setPage(1); }} loading={resource.loading} error={resource.error ? t("domains.failed") : ""} emptyTitle={t("domains.noProviders")} onRetry={resource.reload} onRetryLabel={t("domains.refresh")} />
            </div>
        </Modal>
        <Modal isOpen={Boolean(draft)} onClose={() => { if (!lock.current) setDraft(null); }} title={t(draft?.id ? "domains.editProvider" : "domains.addProvider")} width="max-w-xl" height={660} hideCloseButton={pending} closeOnOutsideClick={!pending}
            footer={<><Button variant="ghost" disabled={pending} onClick={() => setDraft(null)}>{t("domains.cancel")}</Button><Button type="submit" form="domain-provider-form" loading={pending}>{t("domains.save")}</Button></>}>
            {draft && <form id="domain-provider-form" className="space-y-4" onSubmit={event => { event.preventDefault(); void mutate(false); }}>
                {[["name", "text", 100], ["consoleUrl", "url", 2048], ["account", "text", 254], ["defaultRecipient", "email", 254]].map(([key, type, maxLength]) => <FormField key={key} label={t(`domains.${key === "name" ? "providerName" : key}`)} htmlFor={`provider-${key}`}>
                    <input id={`provider-${key}`} className={formInputCls} type={type} maxLength={maxLength} required={key !== "defaultRecipient"} autoComplete={key === "account" ? "off" : undefined} value={draft[key]} onChange={event => setDraft(value => ({ ...value, [key]: event.target.value }))} />
                </FormField>)}
                <FormField label={t("domains.optionalPassword")} htmlFor="provider-password" hint={t(draft.hasPassword ? "domains.passwordKeepHint" : "domains.passwordOptionalHint")}>
                    <PasswordInput id="provider-password" autoComplete="new-password" maxLength={1024} disabled={draft.clearPassword} value={draft.password} onChange={event => setDraft(value => ({ ...value, password: event.target.value }))} />
                </FormField>
                {draft.hasPassword && <label className="flex items-center gap-2 text-body"><input type="checkbox" checked={draft.clearPassword} onChange={event => setDraft(value => ({ ...value, clearPassword: event.target.checked, password: "" }))} />{t("domains.clearPassword")}</label>}
                {error && <div role="alert" className="text-body text-danger-fg">{error}</div>}
            </form>}
        </Modal>
        <ConfirmModal isOpen={Boolean(removing)} onClose={() => setRemoving(null)} onConfirm={() => mutate(true)} confirming={pending} title={t("domains.remove")} message={t("domains.removeProviderConfirm", { name: removing?.name })}>{error && <div role="alert" className="text-danger-fg">{error}</div>}</ConfirmModal>
    </>;
}
