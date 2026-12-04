import React, { useEffect, useRef, useState } from "react";
import { Download, Music } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function AbcSheetMusicPreview({
    code,
    title,
    fullHeight = false,
}) {
    const { t } = useTranslation();
    const containerRef = useRef(null);
    const [status, setStatus] = useState("loading");

    useEffect(() => {
        let cancelled = false;
        const container = containerRef.current;
        if (!container) return undefined;

        const trimmed = String(code || "").trim();
        if (!trimmed) {
            container.innerHTML = "";
            Promise.resolve().then(() => {
                if (!cancelled) setStatus("error");
            });
            return () => {
                cancelled = true;
            };
        }

        Promise.resolve()
            .then(() => {
                if (!cancelled) setStatus("loading");
                return import("abcjs");
            })
            .then((mod) => {
                if (cancelled || !containerRef.current) return;
                const abcjs = mod.default || mod;
                containerRef.current.innerHTML = "";
                const visualObjs = abcjs.renderAbc(containerRef.current, trimmed, {
                    responsive: "resize",
                    add_classes: true,
                    staffwidth: 740,
                    paddingtop: 16,
                    paddingbottom: 16,
                    paddingleft: 16,
                    paddingright: 16,
                });
                const hasSvg = Boolean(containerRef.current.querySelector("svg"));
                setStatus(Array.isArray(visualObjs) && visualObjs.length > 0 && hasSvg ? "ready" : "error");
            })
            .catch(() => {
                if (!cancelled) setStatus("error");
            });

        return () => {
            cancelled = true;
        };
    }, [code]);

    const handleDownloadSvg = () => {
        const svg = containerRef.current?.querySelector("svg");
        if (!svg) return;
        const serialized = new XMLSerializer().serializeToString(svg);
        const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        const safeName = String(title || "score").replace(/[^a-zA-Z0-9_\u4e00-\u9fa5-]+/g, "-").replace(/^-+|-+$/g, "") || "score";
        anchor.href = url;
        anchor.download = `${safeName}.svg`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
    };

    return (
        <div
            className={`flex flex-col bg-surface/40 text-ink ${
                fullHeight ? "min-h-full" : "border-t border-border"
            }`}
        >
            <div className="flex items-center justify-between gap-2 border-b border-border bg-surface/80 px-4 py-2 text-caption text-ink-secondary">
                <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                    <Music className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                    {t("sheetMusic.title")}
                </span>
                {status === "ready" ? (
                    <button
                        type="button"
                        onClick={handleDownloadSvg}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-canvas px-2.5 text-caption font-medium text-ink-secondary transition hover:border-border-strong hover:bg-surface-hover hover:text-ink"
                    >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("sheetMusic.downloadSvg")}
                    </button>
                ) : null}
            </div>
            {status === "loading" ? (
                <div role="status" className="px-4 py-6 text-caption text-ink-muted">
                    {t("sheetMusic.loading")}
                </div>
            ) : null}
            {status === "error" ? (
                <div role="alert" className="px-4 py-6 text-caption text-danger-fg">
                    {t("sheetMusic.renderFailed")}
                </div>
            ) : null}
            <div
                className={`p-3 sm:p-4 ${
                    fullHeight ? "flex-1" : "max-h-[560px] overflow-y-auto"
                } ${status === "error" ? "hidden" : ""}`}
            >
                <div
                    ref={containerRef}
                    data-testid="abc-sheet-music-canvas"
                    className="rounded-xl border border-border bg-[#f8f7f4] px-3 py-3 text-[#171717] shadow-subtle [&_svg]:h-auto [&_svg]:w-full [&_svg]:text-[#171717]"
                />
            </div>
        </div>
    );
}
