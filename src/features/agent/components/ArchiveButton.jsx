import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { FileArchive, Loader2 } from "lucide-react";
import { useToast } from "@shared/hooks/useToast";

export default function ArchiveButton({ images }) {
    const { t } = useTranslation();
    const toast = useToast();
    const job = useRef(null);
    const [progress, setProgress] = useState(null);
    useEffect(() => () => job.current?.abort(), []);
    async function download() {
        if (job.current || !images.length) return;
        const controller = new AbortController();
        job.current = controller;
        setProgress(0);
        let cancelled = () => controller.signal.aborted;
        try {
            const { imageArchive, isRequestCancelled } =
                await import("../services/imageArchive");
            cancelled = isRequestCancelled;
            const blob = await imageArchive(images, controller.signal, (n) => {
                if (!controller.signal.aborted) setProgress(n);
            });
            if (controller.signal.aborted) return;
            const anchor = document.createElement("a");
            const url = URL.createObjectURL(blob);
            anchor.href = url;
            anchor.download = `images-${images.length}.zip`;
            anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (error) {
            if (!controller.signal.aborted && !cancelled(error))
                toast.error(
                    error instanceof RangeError
                        ? t("gallery.limit")
                        : t("gallery.failed"),
                );
        } finally {
            job.current = null;
            if (!controller.signal.aborted) setProgress(null);
        }
    }
    return (
        <button
            type="button"
            disabled={!images.length || progress !== null}
            onClick={download}
            className="inline-flex shrink-0 items-center gap-1 rounded-full p-2 text-xs hover:bg-surface-hover disabled:opacity-50"
            title={t("gallery.zip")}
            aria-label={t("gallery.zip")}
        >
            {progress === null ? (
                <FileArchive size={17} />
            ) : (
                <Loader2 className="animate-spin" size={17} />
            )}
            {progress === null
                ? t("gallery.zip")
                : `${progress}/${images.length}`}
        </button>
    );
}
