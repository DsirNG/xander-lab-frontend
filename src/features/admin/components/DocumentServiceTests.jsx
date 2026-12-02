import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import { adminService } from "../services/adminService";

export default function DocumentServiceTests({ disabled }) {
    const { t } = useTranslation();
    const [pending, setPending] = useState(null);
    const [result, setResult] = useState(null);
    const [failed, setFailed] = useState(false);
    const lock = useRef(false), lifetime = useRef(null), urls = useRef([]);
    useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        return () => { controller.abort(); urls.current.forEach(url => URL.revokeObjectURL(url)); };
    }, []);
    const probe = async (format) => {
        if (disabled || lock.current) return;
        lock.current = true; setPending(format); setFailed(false); setResult(null);
        urls.current.forEach(url => URL.revokeObjectURL(url)); urls.current = [];
        const signal = lifetime.current.signal;
        try {
            if (format === "info") {
                const info = await adminService.documentServiceInfo({ signal, _silent: true });
                if (!signal.aborted) setResult({ version: info.version });
            } else {
                const bytes = await adminService.testDocumentService(format, { signal });
                if (signal.aborted) return;
                const url = URL.createObjectURL(new Blob([bytes], { type: format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
                urls.current.push(url); setResult({ url, format });
            }
        } catch { if (!signal.aborted) setFailed(true); }
        finally { lock.current = false; if (!signal.aborted) setPending(null); }
    };
    return <section className="space-y-3 rounded-card border border-border bg-surface p-4">
        <h2 className="text-title">{t("admin.documentService.title")}</h2>
        <p className="text-caption text-ink-muted">{t("admin.documentService.description")}</p>
        <div className="flex flex-wrap gap-2">{["info", "docx", "pdf"].map(format => <Button type="button" key={format} variant="outline" loading={pending === format} disabled={disabled || !!pending} onClick={() => probe(format)}>{t(`admin.documentService.${format}`)}</Button>)}</div>
        {failed && <p role="alert" className="text-danger-fg">{t("admin.documentService.failed")}</p>}
        {result?.version && <p role="status" className="text-caption">{result.version}</p>}
        {result?.url && <a className="text-caption underline" href={result.url} download={`document-service-test.${result.format}`}>{t("admin.documentService.download")}</a>}
    </section>;
}
