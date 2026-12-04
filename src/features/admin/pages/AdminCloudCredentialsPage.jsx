import { Link } from "react-router-dom";
import { useToast } from "@shared/hooks/useToast";
import { storageErrorMessage } from "../utils/storageError";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import DataTable from "@shared/ui/data-display/DataTable";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";
import Modal from "@shared/ui/overlays/Modal";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";
import FormField from "@shared/ui/forms/FormField";
import PasswordInput from "@shared/ui/forms/PasswordInput";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import { formInputCls } from "@shared/ui/forms/formStyles";
import { useAdminResource } from "../hooks/useAdminResource";
import { cloudCredentialService } from "../services/cloudCredentialService";

/** Cloud keys are write-only; names, usages and revisions are the only readable metadata. */
export default function AdminCloudCredentialsPage() {
    const { t } = useTranslation();
    const toast = useToast();
    const [actionError, setActionError] = useState("");
    const resource = useAdminResource(cloudCredentialService.list);
    const feedback = useRef({ t, toast });
    useEffect(() => { feedback.current = { t, toast }; }, [t, toast]);
    useEffect(() => {
        if (resource.errorDetail) feedback.current.toast.error(storageErrorMessage(resource.errorDetail, feedback.current.t));
    }, [resource.errorDetail]);
    const [editor, setEditor] = useState(null);
    const [remove, setRemove] = useState(null);
    const [phone, setPhone] = useState(null);
    const [pending, setPending] = useState("");
    const [notice, setNotice] = useState("");
    const lock = useRef(false), lifetime = useRef(null);
    useEffect(() => {
        const controller = new AbortController(); lifetime.current = controller;
        return () => controller.abort();
    }, []);
    async function action(key, work) {
        if (lock.current || resource.loading) return;
        lock.current = true; setPending(key); setNotice(""); setActionError("");
        const signal = lifetime.current.signal;
        try {
            await work({ signal, _silent: true });
            if (!signal.aborted) { setEditor(null); setRemove(null); setPhone(null); setNotice("saved"); resource.reload(); }
        } catch (error) {
            if (!signal.aborted) {
                const message = storageErrorMessage(error, t);
                setNotice("failed"); setActionError(message); toast.error(message);
            }
        } finally { lock.current = false; if (!signal.aborted) setPending(""); }
    }
    const edit = (row) => { setNotice(""); setEditor({ id: row?.id || "", name: row?.name || "", is_default: !!row?.is_default,
        revision: row?.revision || 0, accessKeyId: "", accessKeySecret: "", existing: !!row }); };
    const field = (key, secret = false) => <FormField label={t(`cloudCredentials.${key}`)} htmlFor={`cloud-${key}`} key={key}>
        {secret ? <PasswordInput id={`cloud-${key}`} value={editor[key]} required={!editor.existing} maxLength={256} autoComplete="new-password" disabled={!!pending}
            onChange={event => setEditor(current => ({ ...current, [key]: event.target.value }))} />
            : <input id={`cloud-${key}`} className={formInputCls} value={editor[key]} required maxLength={key === "id" ? 48 : 100}
                pattern={key === "id" ? "[a-z0-9-]{1,48}" : undefined} disabled={!!pending || (key === "id" && editor.existing)}
                onChange={event => setEditor(current => ({ ...current, [key]: event.target.value }))} />}
    </FormField>;
    if (!resource.data && resource.loading) return <LoadingSpinner fullScreen />;
    if (!resource.data) return <div className="space-y-4 p-4 sm:p-6">
        <p role="alert" className="text-danger-fg">{storageErrorMessage(resource.errorDetail, t)}</p>
        <div className="flex flex-wrap gap-4 text-caption">
                <Link to="/admin/services?view=config&owner=shared" className="underline underline-offset-4">{t("storage.configureGlobal")}</Link>
                <Link to="/admin/services?view=config&owner=agent" className="underline underline-offset-4">{t("storage.configureAdmin")}</Link>
            </div>
        <Button onClick={resource.reload}>{t("storage.refresh")}</Button>
    </div>;
    const { records, phoneBinding } = resource.data;
    const disabled = !!pending || resource.loading;
    const columns = [
        { key: "name", title: t("cloudCredentials.name"), render: row => <div className="break-words"><div className="font-medium text-ink">{row.name}</div><div className="text-caption text-ink-muted">{row.id}</div></div> },
        { key: "provider", title: t("cloudCredentials.provider"), render: () => t("cloudCredentials.aliyun") },
        { key: "usages", title: t("cloudCredentials.usages"), render: row => <div className="space-y-1 break-words">
            {row.is_default ? <div>{t("cloudCredentials.storageDefault")}</div> : null}
            {row.usages.map(usage => <div key={`${usage.kind}:${usage.id}`}>{usage.kind === "phone-login" ? t("cloudCredentials.phone") : t("cloudCredentials.space", { name: usage.name })}</div>)}
            {!row.is_default && !row.usages.length ? t("cloudCredentials.unused") : null}</div> },
        { key: "actions", title: t("storage.actions"), render: row => <div className="flex gap-2">
            <Button size="sm" variant="ghost" disabled={disabled} onClick={() => edit(row)}>{t("storage.edit")}</Button>
            <Button size="sm" variant="danger" disabled={disabled || !!row.is_default || row.usages.length > 0} onClick={() => { setNotice(""); setRemove(row); }}>{t("cloudCredentials.delete")}</Button>
        </div> },
    ];
    return <div className="flex h-full min-h-0 min-w-0 flex-col p-4 sm:p-6">
        <div className="shrink-0 space-y-4 pb-4">
            <div><h1 className="text-title font-semibold text-ink">{t("cloudCredentials.title")}</h1><p className="mt-2 text-body text-ink-secondary">{t("cloudCredentials.description")}</p></div>
            <div className="flex flex-wrap gap-4 text-caption">
                <Link to="/admin/services?view=config&owner=shared" className="underline underline-offset-4">{t("storage.configureGlobal")}</Link>
                <Link to="/admin/services?view=config&owner=agent" className="underline underline-offset-4">{t("storage.configureAdmin")}</Link>
            </div>
            <div className="flex flex-wrap gap-2">
                <Button disabled={disabled} onClick={() => edit()}>{t("cloudCredentials.add")}</Button>
                <Button variant="outline" disabled={disabled} loading={pending === "importSpaces"} onClick={() => action("importSpaces", config => cloudCredentialService.importSpaces(config))}>{t("cloudCredentials.importSpaces")}</Button>
                <Button variant="outline" disabled={disabled || !!phoneBinding.credential_id} loading={pending === "importPhone"} onClick={() => action("importPhone", config => cloudCredentialService.importPhone(config))}>{t("cloudCredentials.importPhone")}</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface p-4">
                <div className="min-w-0 flex-1"><div className="text-body font-medium text-ink">{t("cloudCredentials.phone")}</div>
                    <div className="mt-1 text-caption text-ink-muted">{phoneBinding.credential_id ? records.find(row => row.id === phoneBinding.credential_id)?.name || phoneBinding.credential_id : t("cloudCredentials.legacyPhone")}</div></div>
                <Button size="sm" variant="outline" disabled={disabled || !records.length} onClick={() => { setNotice(""); setPhone(phoneBinding.credential_id || records[0]?.id || ""); }}>{t("cloudCredentials.select")}</Button>
            </div>
            {notice && <p role={notice === "saved" ? "status" : "alert"} className={notice === "saved" ? "text-caption text-ink-secondary" : "text-caption text-danger-fg"}>{notice === "failed" ? actionError : t(`cloudCredentials.${notice}`)}</p>}
        </div>
        <div className="min-h-0 flex-1"><DataTable columns={columns} rows={records} rowKey={row => row.id} loading={resource.loading} page={1} pageSize={Math.max(records.length, 1)} total={records.length} paginationDisabled emptyTitle={t("cloudCredentials.empty")} minWidth="680px" /></div>
        <Modal isOpen={!!editor} onClose={() => { if (!lock.current) { setEditor(null); setNotice(""); } }} title={t("cloudCredentials.editor")} width="max-w-xl" height={600} closeOnOutsideClick={!pending} hideCloseButton={!!pending}
            footer={<Button type="submit" form="cloud-credential-form" loading={pending === "save"} disabled={disabled}>{t("storage.save")}</Button>}>
            {editor && <form id="cloud-credential-form" className="space-y-4" onSubmit={event => { event.preventDefault();
                const {id,name,is_default,revision,accessKeyId,accessKeySecret} = editor;
                action("save", config => cloudCredentialService.save(id,{name,is_default,revision,...(accessKeyId || accessKeySecret ? {credentials:{accessKeyId,accessKeySecret}} : {})},config));
            }}>
                <p className="text-caption text-ink-muted">{t("cloudCredentials.secretHint")}</p>
                {field("id")}{field("name")}{field("accessKeyId", true)}{field("accessKeySecret", true)}
                <FormField label={t("cloudCredentials.storageDefault")}><CustomSelect value={editor.is_default ? "yes" : "no"} disabled={disabled}
                    options={[{value:"no",label:t("storage.no")},{value:"yes",label:t("storage.yes")}]}
                    onChange={value => setEditor(current => ({...current,is_default:value === "yes"}))} /></FormField>
                {notice && notice !== "saved" && <p role="alert" className="text-caption text-danger-fg">{notice === "failed" ? actionError : t(`cloudCredentials.${notice}`)}</p>}
            </form>}
        </Modal>
        <Modal isOpen={phone !== null} onClose={() => { if (!lock.current) setPhone(null); }} title={t("cloudCredentials.phone")} width="max-w-lg" height={360} closeOnOutsideClick={!pending} hideCloseButton={!!pending}
            footer={<Button loading={pending === "bind"} disabled={disabled || !phone} onClick={() => action("bind", config => cloudCredentialService.bindPhone(phone,phoneBinding.revision,config))}>{t("storage.save")}</Button>}>
            <p className="mb-4 text-caption text-ink-muted">{t("cloudCredentials.bindingHint")}</p>
            <FormField label={t("cloudCredentials.select")}><CustomSelect value={phone || ""} disabled={disabled} options={records.map(row => ({value:row.id,label:row.name}))} onChange={setPhone} /></FormField>
            {notice && notice !== "saved" && <p role="alert" className="mt-3 text-caption text-danger-fg">{notice === "failed" ? actionError : t(`cloudCredentials.${notice}`)}</p>}
        </Modal>
        <ConfirmModal isOpen={!!remove} onClose={() => { if (!lock.current) setRemove(null); }} title={t("cloudCredentials.delete")} message={t("cloudCredentials.deleteHint",{name:remove?.name})}
            confirming={pending === "delete"} onConfirm={() => action("delete",config => cloudCredentialService.remove(remove,config))} />
    </div>;
}
