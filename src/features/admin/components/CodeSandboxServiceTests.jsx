import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@shared/ui/primitives/Button";
import { adminService } from "../services/adminService";

export default function CodeSandboxServiceTests({ disabled }) {
    const { t } = useTranslation();
    const [pending, setPending] = useState(null);
    const [result, setResult] = useState(null);
    const [failed, setFailed] = useState(false);
    const lock = useRef(false);
    const lifetime = useRef(null);
    const urls = useRef([]);

    useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        return () => {
            controller.abort();
            urls.current.forEach((url) => URL.revokeObjectURL(url));
        };
    }, []);

    const probe = async (mode) => {
        if (disabled || lock.current) return;
        lock.current = true;
        setPending(mode);
        setFailed(false);
        setResult(null);
        urls.current.forEach((url) => URL.revokeObjectURL(url));
        urls.current = [];
        const signal = lifetime.current.signal;
        try {
            if (mode === "info") {
                const info = await adminService.codeSandboxInfo({
                    signal,
                    _silent: true,
                });
                if (!signal.aborted) {
                    setResult({ info });
                }
            } else {
                const bytes = await adminService.testCodeSandbox({ signal });
                if (signal.aborted) return;
                const url = URL.createObjectURL(
                    new Blob([bytes], { type: "application/pdf" }),
                );
                urls.current.push(url);
                setResult({ url });
            }
        } catch {
            if (!signal.aborted) setFailed(true);
        } finally {
            lock.current = false;
            if (!signal.aborted) setPending(null);
        }
    };

    const fontsLabel = result?.info
        ? result.info.fonts?.serif && result.info.fonts?.sans
            ? t("admin.codeSandbox.fontsReady")
            : t("admin.codeSandbox.fontsPartial")
        : "";

    return (
        <section className="space-y-3 rounded-card border border-border bg-surface p-4">
            <h2 className="text-title">{t("admin.codeSandbox.title")}</h2>
            <p className="text-caption text-ink-muted">
                {t("admin.codeSandbox.description")}
            </p>
            <div className="flex flex-wrap gap-2">
                {["info", "test"].map((mode) => (
                    <Button
                        type="button"
                        key={mode}
                        variant="outline"
                        loading={pending === mode}
                        disabled={disabled || !!pending}
                        onClick={() => probe(mode)}
                    >
                        {t(`admin.codeSandbox.${mode}`)}
                    </Button>
                ))}
            </div>
            {failed && (
                <p role="alert" className="text-danger-fg">
                    {t("admin.codeSandbox.failed")}
                </p>
            )}
            {result?.info && (
                <p role="status" className="text-caption">
                    {t("admin.codeSandbox.runtimeSummary", {
                        python: result.info.python,
                        isolation: result.info.isolation,
                        fonts: fontsLabel,
                        packages: Array.isArray(result.info.packages)
                            ? result.info.packages.join(", ")
                            : "-",
                    })}
                </p>
            )}
            {result?.url && (
                <a
                    className="text-caption underline"
                    href={result.url}
                    download="code-sandbox-test.pdf"
                >
                    {t("admin.codeSandbox.download")}
                </a>
            )}
        </section>
    );
}
