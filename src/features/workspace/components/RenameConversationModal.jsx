import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "@shared/ui/overlays/Modal";
import Button from "@shared/ui/primitives/Button";
import { formInputCls } from "@shared/ui/forms/formStyles";

export default function RenameConversationModal({ session, onClose, onSave }) {
    const { t } = useTranslation();
    const [title, setTitle] = useState(session.title || "");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const lock = useRef(false);
    const save = async (event) => {
        event.preventDefault();
        if (lock.current || !title.trim() || title.trim().length > 100) return;
        lock.current = true;
        setSaving(true);
        setError("");
        try {
            await onSave(session.id, title.trim());
            onClose();
        } catch (cause) {
            setError(cause?.response?.data?.message || t("webAccount.renameFailed"));
        } finally {
            lock.current = false;
            setSaving(false);
        }
    };
    return (
        <Modal isOpen onClose={() => { if (!lock.current) onClose(); }} title={t("webAccount.rename")} width="max-w-md">
            <form onSubmit={save} className="space-y-4">
                <label className="block space-y-2 text-body text-ink">
                    <span>{t("webAccount.conversationTitle")}</span>
                    <input autoFocus className={formInputCls} maxLength={100} value={title} disabled={saving} onChange={(event) => setTitle(event.target.value)} />
                </label>
                {error ? <div role="alert" className="text-caption text-danger-fg">{error}</div> : null}
                <div className="flex justify-end gap-2">
                    <Button variant="ghost" disabled={saving} onClick={onClose}>{t("common.cancel")}</Button>
                    <Button type="submit" loading={saving} disabled={!title.trim()}>{t("common.save")}</Button>
                </div>
            </form>
        </Modal>
    );
}
