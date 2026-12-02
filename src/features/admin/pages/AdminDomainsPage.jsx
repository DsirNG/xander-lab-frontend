import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import FormField from "@shared/ui/forms/FormField";
import { formInputCls } from "@shared/ui/forms/formStyles";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import DataTable from "@shared/ui/data-display/DataTable";
import Modal from "@shared/ui/overlays/Modal";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import { useAdminResource } from "../hooks/useAdminResource";
import { domainService } from "../services/domainService";

const params = {};
const blank = { name: "", registrar: "", expiresOn: "", renewalOn: "", recipient: "", renewalUrl: "", notes: "", enabled: true };
export default function AdminDomainsPage() {
    const { t } = useTranslation();
    const resource = useAdminResource(domainService.list, params);
    const [draft, setDraft] = useState(null);
    const [removing, setRemoving] = useState(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const lock = useRef(false);
    const lifetime = useRef(null);
    useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        return () => controller.abort();
    }, []);
    async function mutate(remove = false) {
        if (lock.current) return;
        lock.current = true;
        setPending(true);
        setError("");
        const signal = lifetime.current.signal;
        try {
            await (remove ? domainService.remove(removing, { signal }) : domainService.save(draft, { signal }));
            if (signal.aborted) return;
            setDraft(null);
            setRemoving(null);
            resource.reload();
        } catch (failure) {
            if (!signal.aborted) setError(failure?.response?.data?.message || t("domains.failed"));
        } finally {
            lock.current = false;
            if (!signal.aborted) setPending(false);
        }
    }
    if (!resource.data && resource.loading) return <LoadingSpinner fullScreen />;
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const state = row => row.expiresOn < today ? "expired" : row.renewalOn <= today ? "available" : "waiting";
    const columns = [
        { key: "name", title: t("domains.name"), render: row => <div><div className="text-body font-semibold">{row.name}</div><div className="text-caption text-ink-muted">{row.registrar}</div></div> },
        { key: "state", title: t("domains.state"), render: row => t(`domains.${state(row)}`) },
        { key: "renewalOn", title: t("domains.renewalOn") },
        { key: "expiresOn", title: t("domains.expiresOn") },
        { key: "recipient", title: t("domains.recipient") },
        { key: "status", title: t("domains.delivery"), render: row => <div><div>{t(`domains.${row.enabled ? row.status : "paused"}`)}</div>{row.sentAt && <div className="text-caption text-ink-muted">{new Date(row.sentAt).toLocaleString()}</div>}</div> },
        { key: "actions", title: t("domains.actions"), render: row => <div className="flex items-center gap-2 whitespace-nowrap">
            {row.renewalUrl && <a href={row.renewalUrl} target="_blank" rel="noopener noreferrer" className="text-ink underline">{t("domains.open")}</a>}
            <Button variant="ghost" size="sm" disabled={row.status === "SENDING"} onClick={() => { setError(""); setDraft({ ...row }); }}>{t("domains.edit")}</Button>
            <Button variant="ghost" size="sm" disabled={row.status === "SENDING"} onClick={() => { setError(""); setRemoving(row); }}>{t("domains.remove")}</Button>
        </div> },
    ];
    return <div className="flex h-full min-h-0 min-w-0 flex-col gap-4 p-4 md:p-6">
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3"><div><div className="text-display text-ink">{t("domains.title")}</div><div className="mt-1 max-w-2xl text-caption text-ink-muted">{t("domains.description")}</div></div><Button onClick={() => { setError(""); setDraft({ ...blank }); }}>{t("domains.add")}</Button></div>
        <FormField label={t("domains.search")}><input className={formInputCls} value={search} onChange={e => setSearch(e.target.value)} /></FormField>
        <DataTable columns={columns} rows={(resource.data?.records || []).filter(row => `${row.name} ${row.registrar}`.toLowerCase().includes(search.toLowerCase()))} loading={resource.loading} error={resource.error ? t("domains.failed") : ""} onRetry={resource.reload} onRetryLabel={t("domains.refresh")} emptyTitle={t("domains.empty")} />
        <Modal isOpen={Boolean(draft)} onClose={() => { if (!lock.current) setDraft(null); }} title={t(draft?.id ? "domains.edit" : "domains.add")} width="max-w-xl" height={680} hideCloseButton={pending} closeOnOutsideClick={!pending}
            footer={<><Button variant="ghost" disabled={pending} onClick={() => setDraft(null)}>{t("domains.cancel")}</Button><Button type="submit" form="domain-form" loading={pending}>{t("domains.save")}</Button></>}>
            {draft && <form id="domain-form" onSubmit={e => { e.preventDefault(); void mutate(); }} className="grid gap-4 sm:grid-cols-2">
                {[['name','text',253],['registrar','text',100],['expiresOn','date'],['renewalOn','date'],['recipient','email',254],['renewalUrl','url',2048]].map(([key,type,maxLength]) => <FormField key={key} label={t(`domains.${key}`)} htmlFor={`domain-${key}`}><input id={`domain-${key}`} className={formInputCls} type={type} maxLength={maxLength} required={!["registrar","renewalUrl"].includes(key)} value={draft[key]} max={key === "renewalOn" ? draft.expiresOn : undefined} onChange={e => setDraft(value => ({ ...value, [key]: e.target.value }))} /></FormField>)}
                <FormField label={t("domains.notes")} htmlFor="domain-notes" className="sm:col-span-2"><textarea id="domain-notes" className={formInputCls} rows={3} maxLength={2000} value={draft.notes} onChange={e => setDraft(value => ({ ...value, notes: e.target.value }))} /></FormField>
                <label className="flex items-center gap-2 text-body sm:col-span-2"><input type="checkbox" checked={draft.enabled} onChange={e => setDraft(value => ({ ...value, enabled: e.target.checked }))} />{t("domains.enabled")}</label>
                <div className="text-caption text-ink-muted sm:col-span-2">{t("domains.scheduleHint")}</div>
                {error && <div role="alert" className="text-body text-danger-fg sm:col-span-2">{error}</div>}
            </form>}
        </Modal>
        <ConfirmModal isOpen={Boolean(removing)} onClose={() => setRemoving(null)} onConfirm={() => mutate(true)} confirming={pending} title={t("domains.remove")} message={t("domains.removeConfirm", { name: removing?.name })}>{error && <div role="alert" className="text-danger-fg">{error}</div>}</ConfirmModal>
    </div>;
}
