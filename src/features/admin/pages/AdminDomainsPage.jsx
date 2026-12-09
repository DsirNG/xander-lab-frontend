import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import FormField from "@shared/ui/forms/FormField";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import { formInputCls } from "@shared/ui/forms/formStyles";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import DataTable from "@shared/ui/data-display/DataTable";
import Modal from "@shared/ui/overlays/Modal";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import { useAdminResource } from "../hooks/useAdminResource";
import { domainService } from "../services/domainService";
import DomainProvidersDialog from "../components/DomainProvidersDialog";
import DomainCredentialsDialog from "../components/DomainCredentialsDialog";

const params = {};
const blank = { name: "", providerId: "", registrar: "", expiresOn: "", renewalOn: "", recipient: "", renewalUrl: "", notes: "", enabled: true };
const blankBatch = { namesText: "", providerId: "", registrar: "", expiresOn: "", renewalOn: "", recipient: "", renewalUrl: "", notes: "", enabled: true };
const parseBatchNames = text => [...new Set(String(text || "").split(/[\s,，;；]+/).map(item => item.trim().toLowerCase()).filter(Boolean))];
export default function AdminDomainsPage() {
    const { t } = useTranslation();
    const resource = useAdminResource(domainService.list, params);
    const providers = useAdminResource(domainService.providers, params);
    const [providersOpen, setProvidersOpen] = useState(false);
    const [credentials, setCredentials] = useState(null);
    const [draft, setDraft] = useState(null);
    const [batchDraft, setBatchDraft] = useState(null);
    const [removing, setRemoving] = useState(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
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
            if (!remove && !draft.providerId && !draft.id) {
                setError(t("domains.chooseProvider"));
                return;
            }
            await (remove ? domainService.remove(removing, { signal }) : domainService.save(draft, { signal }));
            if (signal.aborted) return;
            setDraft(null);
            setRemoving(null);
            setNotice("");
            resource.reload();
        } catch (failure) {
            if (!signal.aborted) setError(failure?.response?.data?.message || t("domains.failed"));
        } finally {
            lock.current = false;
            if (!signal.aborted) setPending(false);
        }
    }
    async function mutateBatch() {
        if (lock.current) return;
        const names = parseBatchNames(batchDraft?.namesText);
        if (!batchDraft?.providerId) {
            setError(t("domains.chooseProvider"));
            return;
        }
        if (names.length === 0) {
            setError(t("domains.batchNamesRequired"));
            return;
        }
        lock.current = true;
        setPending(true);
        setError("");
        const signal = lifetime.current.signal;
        try {
            const { namesText: _namesText, ...rest } = batchDraft;
            const result = await domainService.saveBatch({ ...rest, names }, { signal });
            if (signal.aborted) return;
            setBatchDraft(null);
            setNotice(t("domains.batchResult", { created: result?.createdCount ?? 0, skipped: result?.skippedCount ?? 0 }));
            resource.reload();
        } catch (failure) {
            if (!signal.aborted) setError(failure?.response?.data?.message || t("domains.failed"));
        } finally {
            lock.current = false;
            if (!signal.aborted) setPending(false);
        }
    }
    if ((!resource.data && resource.loading) || (!providers.data && providers.loading)) return <LoadingSpinner fullScreen />;
    const providerRows = providers.data?.records || [];
    const filteredRows = (resource.data?.records || []).filter(row => `${row.name} ${row.registrar}`.toLowerCase().includes(search.toLowerCase()));
    const currentPage = Math.min(page, Math.max(1, Math.ceil(filteredRows.length / pageSize)));
    const selectProvider = id => {
        const provider = providerRows.find(row => row.id === id);
        setDraft(value => ({ ...value, providerId: id, ...(provider ? { registrar: provider.name, renewalUrl: provider.consoleUrl, recipient: value.recipient || provider.defaultRecipient } : {}) }));
    };
    const selectBatchProvider = id => {
        const provider = providerRows.find(row => row.id === id);
        setBatchDraft(value => ({ ...value, providerId: id, ...(provider ? { registrar: provider.name, renewalUrl: provider.consoleUrl, recipient: value.recipient || provider.defaultRecipient } : {}) }));
    };
    const batchCount = batchDraft ? parseBatchNames(batchDraft.namesText).length : 0;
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
            {providerRows.some(provider => provider.id === row.providerId) && <Button variant="ghost" size="sm" onClick={() => setCredentials(providerRows.find(provider => provider.id === row.providerId))}>{t("domains.credentials")}</Button>}
            <Button variant="ghost" size="sm" disabled={row.status === "SENDING"} onClick={() => { setError(""); setDraft({ ...row }); }}>{t("domains.edit")}</Button>
            <Button variant="ghost" size="sm" disabled={row.status === "SENDING"} onClick={() => { setError(""); setRemoving(row); }}>{t("domains.remove")}</Button>
        </div> },
    ];
    return <div className="flex h-full min-h-0 min-w-0 flex-col gap-4 p-4 md:p-6">
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3"><div><div className="text-display text-ink">{t("domains.title")}</div><div className="mt-1 max-w-2xl text-caption text-ink-muted">{t("domains.description")}</div></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setProvidersOpen(true)}>{t("domains.providers")}</Button><Button variant="outline" onClick={() => { setError(""); setBatchDraft({ ...blankBatch }); }}>{t("domains.batchAdd")}</Button><Button onClick={() => { setError(""); setDraft({ ...blank }); }}>{t("domains.add")}</Button></div></div>
        {providers.error && <div role="alert" className="flex shrink-0 items-center gap-2 text-body text-danger-fg">{t("domains.failed")}<Button variant="ghost" onClick={providers.reload}>{t("domains.refresh")}</Button></div>}
        {notice && <div role="status" className="shrink-0 text-body text-ink">{notice}</div>}
        <FormField label={t("domains.search")}><input className={formInputCls} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /></FormField>
        <DataTable columns={columns} rows={filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize)} page={currentPage} pageSize={pageSize} total={filteredRows.length} onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); setPage(1); }} loading={resource.loading} error={resource.error ? t("domains.failed") : ""} onRetry={resource.reload} onRetryLabel={t("domains.refresh")} emptyTitle={t("domains.empty")} />
        <Modal isOpen={Boolean(draft)} onClose={() => { if (!lock.current) setDraft(null); }} title={t(draft?.id ? "domains.edit" : "domains.add")} width="max-w-xl" height={680} hideCloseButton={pending} closeOnOutsideClick={!pending}
            footer={<><Button variant="ghost" disabled={pending} onClick={() => setDraft(null)}>{t("domains.cancel")}</Button><Button type="submit" form="domain-form" loading={pending}>{t("domains.save")}</Button></>}>
            {draft && <form id="domain-form" onSubmit={e => { e.preventDefault(); void mutate(); }} className="grid gap-4 sm:grid-cols-2">
                <FormField label={t("domains.provider")} htmlFor="domain-provider" className="sm:col-span-2" hint={t("domains.providerHint")}><div className="flex flex-wrap gap-2"><CustomSelect id="domain-provider" placeholder={t("domains.chooseProvider")} value={draft.providerId || ""} options={[{ value: "", label: t("domains.chooseProvider") }, ...providerRows.map(row => ({ value: row.id, label: `${row.name} · ${row.account}` }))]} onChange={selectProvider} className="min-w-0 flex-1" /><Button variant="outline" onClick={() => setProvidersOpen(true)}>{t("domains.addProvider")}</Button></div></FormField>
                {[['name','text',253],['expiresOn','date'],['renewalOn','date'],['recipient','email',254],...(draft.id && !draft.providerId ? [['registrar','text',100],['renewalUrl','url',2048]] : [])].map(([key,type,maxLength]) => <FormField key={key} label={t(`domains.${key}`)} htmlFor={`domain-${key}`} hint={key === "recipient" ? t("domains.recipientHint") : undefined}><input id={`domain-${key}`} className={formInputCls} type={type} maxLength={maxLength} required={!["registrar","renewalUrl"].includes(key)} value={draft[key]} max={key === "renewalOn" ? draft.expiresOn : undefined} onChange={e => setDraft(value => ({ ...value, [key]: e.target.value }))} /></FormField>)}
                <FormField label={t("domains.notes")} htmlFor="domain-notes" className="sm:col-span-2"><textarea id="domain-notes" className={formInputCls} rows={3} maxLength={2000} value={draft.notes} onChange={e => setDraft(value => ({ ...value, notes: e.target.value }))} /></FormField>
                <label className="flex items-center gap-2 text-body sm:col-span-2"><input type="checkbox" checked={draft.enabled} onChange={e => setDraft(value => ({ ...value, enabled: e.target.checked }))} />{t("domains.enabled")}</label>
                <div className="text-caption text-ink-muted sm:col-span-2">{t("domains.scheduleHint")}</div>
                {error && <div role="alert" className="text-body text-danger-fg sm:col-span-2">{error}</div>}
            </form>}
        </Modal>
        <Modal isOpen={Boolean(batchDraft)} onClose={() => { if (!lock.current) setBatchDraft(null); }} title={t("domains.batchTitle")} width="max-w-xl" height={720} hideCloseButton={pending} closeOnOutsideClick={!pending}
            footer={<><Button variant="ghost" disabled={pending} onClick={() => setBatchDraft(null)}>{t("domains.cancel")}</Button><Button type="submit" form="domain-batch-form" loading={pending}>{t("domains.save")}</Button></>}>
            {batchDraft && <form id="domain-batch-form" onSubmit={e => { e.preventDefault(); void mutateBatch(); }} className="grid gap-4 sm:grid-cols-2">
                <FormField label={t("domains.provider")} htmlFor="batch-domain-provider" className="sm:col-span-2" hint={t("domains.providerHint")}><div className="flex flex-wrap gap-2"><CustomSelect id="batch-domain-provider" placeholder={t("domains.chooseProvider")} value={batchDraft.providerId || ""} options={[{ value: "", label: t("domains.chooseProvider") }, ...providerRows.map(row => ({ value: row.id, label: `${row.name} · ${row.account}` }))]} onChange={selectBatchProvider} className="min-w-0 flex-1" /><Button variant="outline" onClick={() => setProvidersOpen(true)}>{t("domains.addProvider")}</Button></div></FormField>
                <FormField label={t("domains.batchNames")} htmlFor="batch-domain-names" className="sm:col-span-2" hint={t("domains.batchNamesHint", { count: batchCount })}><textarea id="batch-domain-names" className={formInputCls} rows={5} required placeholder={t("domains.batchNamesPlaceholder")} value={batchDraft.namesText} onChange={e => setBatchDraft(value => ({ ...value, namesText: e.target.value }))} /></FormField>
                {[['expiresOn','date'],['renewalOn','date'],['recipient','email',254]].map(([key,type,maxLength]) => <FormField key={key} label={t(`domains.${key}`)} htmlFor={`batch-domain-${key}`} className={key === "recipient" ? "sm:col-span-2" : undefined} hint={key === "recipient" ? t("domains.recipientHint") : undefined}><input id={`batch-domain-${key}`} className={formInputCls} type={type} maxLength={maxLength} required value={batchDraft[key]} max={key === "renewalOn" ? batchDraft.expiresOn : undefined} onChange={e => setBatchDraft(value => ({ ...value, [key]: e.target.value }))} /></FormField>)}
                <FormField label={t("domains.notes")} htmlFor="batch-domain-notes" className="sm:col-span-2"><textarea id="batch-domain-notes" className={formInputCls} rows={2} maxLength={2000} value={batchDraft.notes} onChange={e => setBatchDraft(value => ({ ...value, notes: e.target.value }))} /></FormField>
                <label className="flex items-center gap-2 text-body sm:col-span-2"><input type="checkbox" checked={batchDraft.enabled} onChange={e => setBatchDraft(value => ({ ...value, enabled: e.target.checked }))} />{t("domains.enabled")}</label>
                <div className="text-caption text-ink-muted sm:col-span-2">{t("domains.scheduleHint")}</div>
                {error && <div role="alert" className="text-body text-danger-fg sm:col-span-2">{error}</div>}
            </form>}
        </Modal>
        <ConfirmModal isOpen={Boolean(removing)} onClose={() => setRemoving(null)} onConfirm={() => mutate(true)} confirming={pending} title={t("domains.remove")} message={t("domains.removeConfirm", { name: removing?.name })}>{error && <div role="alert" className="text-danger-fg">{error}</div>}</ConfirmModal>
        {providersOpen && <DomainProvidersDialog resource={providers} onClose={() => setProvidersOpen(false)} onSaved={row => {
            resource.reload();
            if (draft && row) setDraft(value => ({ ...value, providerId: row.id, registrar: row.name, renewalUrl: row.consoleUrl, recipient: value.recipient || row.defaultRecipient }));
            if (batchDraft && row) setBatchDraft(value => ({ ...value, providerId: row.id, registrar: row.name, renewalUrl: row.consoleUrl, recipient: value.recipient || row.defaultRecipient }));
        }} />}
        {credentials && <DomainCredentialsDialog key={credentials.id} provider={credentials} onClose={() => setCredentials(null)} />}
    </div>;
}
