import { useState } from "react";
import {
    AlertCircle,
    AudioLines,
    ChevronDown,
    ChevronRight,
    Music,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { parseAudioToolResult } from "./audioTools";

const TRANSCRIPT_PREVIEW_LIMIT = 180;

/** Borderless expandable timeline row for read_audio and transcribe_music. */
export default function AudioToolResultCard({ tool, result }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const parsed = parseAudioToolResult(tool, result);
    const isMusic = parsed.kind === "music";
    const HeaderIcon = parsed.failed ? AlertCircle : isMusic ? Music : AudioLines;
    const title = t(`audioTools.${isMusic ? "transcribe_music" : "read_audio"}`);
    const Chevron = open ? ChevronDown : ChevronRight;

    const instrumentLabel =
        isMusic && parsed.instrument
            ? t(`audioTools.instruments.${parsed.instrument}`, {
                  defaultValue: parsed.instrument,
              })
            : "";
    const textureLabel =
        isMusic && parsed.texture
            ? t(`audioTools.textures.${parsed.texture}`, {
                  defaultValue: "",
              })
            : "";
    const statusSummary = parsed.failed
        ? t("agentCards.failed")
        : isMusic
          ? textureLabel || t("agentCards.completed")
          : parsed.durationText
            ? t("audioTools.durationBadge", { duration: parsed.durationText })
            : t("agentCards.completed");

    const musicBadges = isMusic
        ? [
              instrumentLabel,
              parsed.estimatedKey
                  ? t("audioTools.keyBadge", { key: parsed.estimatedKey })
                  : "",
              parsed.tempoBpm
                  ? t("audioTools.tempoBadge", { bpm: parsed.tempoBpm })
                  : "",
              parsed.timeSignature || "",
              parsed.pitchRange && parsed.noteCount !== 0
                  ? t("audioTools.rangeBadge", { range: parsed.pitchRange })
                  : "",
              parsed.measureCount !== null && parsed.noteCount !== null
                  ? t("audioTools.scoreStats", {
                        measures: parsed.measureCount,
                        notes: parsed.noteCount,
                    })
                  : "",
          ].filter(Boolean)
        : [];

    const audioBadges = !isMusic
        ? [
              parsed.durationText
                  ? t("audioTools.durationBadge", {
                        duration: parsed.durationText,
                    })
                  : "",
              parsed.detectedLanguage
                  ? t("audioTools.languageBadge", {
                        language: parsed.detectedLanguage.toUpperCase(),
                    })
                  : "",
          ].filter(Boolean)
        : [];

    const hasLongTranscript =
        !isMusic && parsed.transcript.length > TRANSCRIPT_PREVIEW_LIMIT;
    const transcriptPreview = hasLongTranscript
        ? `${parsed.transcript.slice(0, TRANSCRIPT_PREVIEW_LIMIT)}…`
        : parsed.transcript;

    return (
        <section
            className="w-full min-w-0 text-caption leading-5 text-ink-muted"
            aria-label={title}
        >
            <button
                type="button"
                onClick={() => setOpen((current) => !current)}
                aria-expanded={open}
                className="group flex min-h-8 w-full min-w-0 items-center gap-2 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-surface-muted/50 hover:text-ink-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
                <HeaderIcon
                    className={`h-3.5 w-3.5 shrink-0 ${parsed.failed ? "text-danger" : "text-ink-muted"}`}
                    aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">
                    <span className="text-ink-secondary">{title}</span>
                    {parsed.name ? (
                        <span className="ml-1.5 text-ink-muted">
                            {parsed.name}
                        </span>
                    ) : null}
                    {parsed.failed ? (
                        <span className="ml-1 text-danger">
                            · {parsed.error || t("audioTools.failed")}
                        </span>
                    ) : null}
                </span>
                <span
                    className={`shrink-0 text-micro ${parsed.failed ? "text-danger" : "text-ink-faint"}`}
                >
                    {statusSummary}
                </span>
                <Chevron
                    className="h-3.5 w-3.5 shrink-0 text-ink-faint transition-colors group-hover:text-ink-secondary"
                    aria-hidden="true"
                />
                <span className="sr-only">
                    {open
                        ? t("blog.agentChat.traceHide")
                        : t("blog.agentChat.traceShow")}
                </span>
            </button>

            {open ? (
                <div
                    className={`ml-2 mt-1 border-l py-1 pl-4 ${
                        parsed.failed ? "border-danger/40" : "border-border"
                    }`}
                >
                    {parsed.failed ? (
                        <div
                            role="alert"
                            className="break-words text-caption text-danger"
                        >
                            {parsed.error || t("audioTools.failed")}
                        </div>
                    ) : isMusic ? (
                        <div className="space-y-2">
                            {musicBadges.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                    {musicBadges.map((badge, index) => (
                                        <span
                                            key={`${index}-${badge}`}
                                            className="rounded-md bg-surface-muted px-2 py-0.5 text-micro font-medium text-ink-secondary"
                                        >
                                            {badge}
                                        </span>
                                    ))}
                                </div>
                            ) : null}
                            {parsed.texture === "dense_ensemble" ? (
                                <div className="text-micro text-ink-muted">
                                    {t("audioTools.ensembleNotice")}
                                </div>
                            ) : null}
                            {parsed.chordsByBar.length > 0 ? (
                                <details className="text-caption">
                                    <summary className="cursor-pointer select-none text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-accent">
                                        {t("audioTools.viewChords", {
                                            count: parsed.chordsByBar.length,
                                        })}
                                    </summary>
                                    <div className="mt-2 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                                        {parsed.chordsByBar.map(
                                            (chord, index) => (
                                                <span
                                                    key={`${index}-${chord}`}
                                                    className="rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-micro tabular-nums text-ink-secondary"
                                                >
                                                    {index + 1}: {chord}
                                                </span>
                                            ),
                                        )}
                                    </div>
                                </details>
                            ) : null}
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {audioBadges.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                    {audioBadges.map((badge, index) => (
                                        <span
                                            key={`${index}-${badge}`}
                                            className="rounded-md bg-surface-muted px-2 py-0.5 text-micro font-medium text-ink-secondary"
                                        >
                                            {badge}
                                        </span>
                                    ))}
                                </div>
                            ) : null}

                            {parsed.transcript ? (
                                hasLongTranscript ? (
                                    <details className="text-caption">
                                        <summary className="cursor-pointer select-none text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-accent">
                                            {t("audioTools.viewTranscript")}
                                        </summary>
                                        <div className="mt-1.5 max-h-60 overflow-y-auto whitespace-pre-wrap break-words text-caption text-ink-secondary">
                                            {parsed.transcript}
                                        </div>
                                        {parsed.transcriptTruncated ? (
                                            <div className="mt-1 text-micro text-ink-muted">
                                                {t(
                                                    "audioTools.transcriptTruncated",
                                                )}
                                            </div>
                                        ) : null}
                                    </details>
                                ) : (
                                    <div className="whitespace-pre-wrap break-words text-caption text-ink-secondary">
                                        {transcriptPreview}
                                    </div>
                                )
                            ) : null}

                            {parsed.acousticAnalysis ? (
                                parsed.transcript ? (
                                    <details className="text-caption">
                                        <summary className="cursor-pointer select-none text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-accent">
                                            {t("audioTools.viewAcoustic")}
                                        </summary>
                                        <div className="mt-1.5 max-h-60 overflow-y-auto whitespace-pre-wrap break-words text-caption text-ink-secondary">
                                            {parsed.acousticAnalysis}
                                        </div>
                                    </details>
                                ) : (
                                    <div className="max-h-60 overflow-y-auto whitespace-pre-wrap break-words text-caption text-ink-secondary">
                                        {parsed.acousticAnalysis}
                                    </div>
                                )
                            ) : null}

                            {!parsed.transcript && !parsed.acousticAnalysis ? (
                                <div className="text-caption text-ink-muted">
                                    {t("audioTools.empty")}
                                </div>
                            ) : null}

                            {parsed.note ? (
                                <div className="text-micro text-ink-muted">
                                    {parsed.note}
                                </div>
                            ) : null}
                        </div>
                    )}
                </div>
            ) : null}
        </section>
    );
}
