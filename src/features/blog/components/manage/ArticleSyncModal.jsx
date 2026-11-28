import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2 } from "lucide-react";
import Modal from "@shared/ui/overlays/Modal";
import Button from "@shared/ui/primitives/Button";
import { blogService } from "../../services/blogService";

const PLATFORMS = [
    { id: "csdn", name: "CSDN", sync: blogService.syncToCsdn },
    {
        id: "juejin",
        labelKey: "blogPlans.juejin",
        sync: blogService.syncToJuejin,
    },
];

const ArticleSyncModal = ({ post, onClose, onSynced, onCompleted }) => {
    const { t } = useTranslation();
    const [selected, setSelected] = useState([]);
    const [completed, setCompleted] = useState({});
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const syncingRef = useRef(false);
    const isSynced = (id) => Boolean(post[`${id}Synced`] || completed[id]);
    const pending = selected.filter((id) => !isSynced(id));
    const close = () => {
        if (!syncingRef.current) onClose();
    };
    const confirm = async () => {
        if (syncingRef.current || !pending.length) return;
        syncingRef.current = true;
        setBusy(true);
        let changed = false;
        try {
            for (const id of pending) {
                const platform = PLATFORMS.find((item) => item.id === id);
                setErrors((current) => ({ ...current, [id]: "" }));
                try {
                    await platform.sync(post.id, { _silent: true });
                    setCompleted((current) => ({ ...current, [id]: true }));
                    changed = true;
                    onSynced?.(id);
                } catch (error) {
                    setErrors((current) => ({
                        ...current,
                        [id]:
                            error?.response?.data?.message ||
                            error?.message ||
                            t("articleSync.failed"),
                    }));
                }
            }
            if (changed) await onCompleted?.();
        } finally {
            syncingRef.current = false;
            setBusy(false);
        }
    };

    return (
        <Modal
            isOpen
            onClose={close}
            title={t("articleSync.title")}
            width="max-w-md"
            height={380}
            footer={
                <>
                    <Button variant="ghost" disabled={busy} onClick={close}>
                        {t("common.close")}
                    </Button>
                    <Button
                        variant="ink"
                        loading={busy}
                        disabled={!pending.length}
                        onClick={confirm}
                    >
                        {t("articleSync.confirm")}
                    </Button>
                </>
            }
        >
            <div className="truncate text-body font-semibold text-ink" title={post.title}>
                {post.title}
            </div>
            <div className="mt-1.5 text-caption text-ink-muted">
                {t("articleSync.hint")}
            </div>
            <div className="mt-5 space-y-2.5">
                {PLATFORMS.map(({ id, name, labelKey }) => {
                    const synced = isSynced(id);
                    const checked = synced || selected.includes(id);
                    return (
                        <div key={id}>
                            <label
                                className={`flex cursor-pointer items-center gap-3 rounded-card border px-4 py-3.5 transition-colors ${
                                    synced
                                        ? "cursor-default border-border-subtle bg-surface-muted/70 text-ink-muted"
                                        : checked
                                          ? "border-border-strong bg-surface text-ink shadow-subtle"
                                          : "border-border bg-canvas text-ink hover:border-border-strong hover:bg-surface/60"
                                }`}
                            >
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={synced || busy}
                                    onChange={(event) =>
                                        setSelected((current) =>
                                            event.target.checked
                                                ? [...current, id]
                                                : current.filter(
                                                      (value) => value !== id,
                                                  ),
                                        )
                                    }
                                    className="h-4 w-4 rounded border-border accent-ink"
                                />
                                <span className="flex-1 text-body font-medium">
                                    {name || t(labelKey)}
                                </span>
                                {synced ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-micro font-medium text-success-fg">
                                        <CheckCircle2
                                            className="h-3 w-3"
                                            aria-hidden="true"
                                        />
                                        {t("articleSync.synced")}
                                    </span>
                                ) : null}
                            </label>
                            {errors[id] ? (
                                <div
                                    role="alert"
                                    className="mt-1.5 text-caption text-danger-fg"
                                >
                                    {errors[id]}
                                </div>
                            ) : null}
                        </div>
                    );
                })}
            </div>
        </Modal>
    );
};

export default ArticleSyncModal;
