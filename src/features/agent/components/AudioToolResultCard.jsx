import { AlertCircle, AudioLines, Music } from "lucide-react";
import { useTranslation } from "react-i18next";
import { parseAudioToolResult } from "./audioTools";

const TRANSCRIPT_PREVIEW_LIMIT = 180;

/** Compact, structured result card for read_audio and transcribe_music. */
export default function AudioToolResultCard({ tool, result }) {
    const { t } = useTranslation();
    const parsed = parseAudioToolResult(tool, result);
    const isMusic = parsed.kind === "music";
    const HeaderIcon = isMusic ? Music : AudioLines;
    const title = t(`audioTools.${isMusic ? "transcribe_music" : "read_audio"}`);

    if (parsed.failed) {
        return (
            <section
                className="w-full max-w-xl min-w-0 rounded-card border border-danger/30 bg-canvas px-3.5 py-3 text-body text-ink"
                aria-label={title}
            >
                <div className="flex min-w-0 items-center gap-2">
                    <AlertCircle
                        className="h-4 w-4 shrink-0 text-danger"
                        aria-hidden="true"
                    />
                    <span className="truncate font-semibold">{title}</span>
                    {parsed.name ? (
                        <span className="min-w-0 truncate text-caption text-ink-muted">
                            · {parsed.name}
                        </span>
                    ) : null}
                    <span className="ml-auto shrink-0 text-caption text-danger">
                        {t("agentCards.failed")}
                    </span>
                </div>
                <div
                    role="alert"
                    className="mt-1.5 break-words text-caption text-danger"
                >
                    {parsed.error || t("audioTools.failed")}
                </div>
            </section>
        );
    }

    if (isMusic) {
        const instrumentLabel = parsed.instrument
            ? t(`audioTools.instruments.${parsed.instrument}`, {
                  defaultValue: parsed.instrument,
              })
            : "";
        const textureLabel = parsed.texture
            ? t(`audioTools.textures.${parsed.texture}`, {
                  defaultValue: "",
              })
            : "";
        const badges = [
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
        ].filter(Boolean);

        return (
            <section
                className="w-full max-w-xl min-w-0 rounded-card border border-border bg-canvas px-3.5 py-3 text-body text-ink"
                aria-label={title}
            >
                <div className="flex min-w-0 items-center gap-2">
                    <HeaderIcon
                        className="h-4 w-4 shrink-0 text-ink-muted"
                        aria-hidden="true"
                    />
                    <span className="shrink-0 font-semibold">{title}</span>
                    {parsed.name ? (
                        <span className="min-w-0 truncate text-caption text-ink-muted">
                            {parsed.name}
                        </span>
                    ) : null}
                    <span className="ml-auto shrink-0 text-caption text-ink-muted">
                        {textureLabel || t("agentCards.completed")}
                    </span>
                </div>

                {badges.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        {badges.map((badge, index) => (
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
                    <div className="mt-1.5 text-micro text-ink-muted">
                        {t("audioTools.ensembleNotice")}
                    </div>
                ) : null}

                {parsed.chordsByBar.length > 0 ? (
                    <details className="mt-2 text-caption">
                        <summary className="cursor-pointer select-none text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-accent">
                            {t("audioTools.viewChords", {
                                count: parsed.chordsByBar.length,
                            })}
                        </summary>
                        <div className="mt-2 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                            {parsed.chordsByBar.map((chord, index) => (
                                <span
                                    key={`${index}-${chord}`}
                                    className="rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-micro tabular-nums text-ink-secondary"
                                >
                                    {index + 1}: {chord}
                                </span>
                            ))}
                        </div>
                    </details>
                ) : null}
            </section>
        );
    }

    const metaBadges = [
        parsed.durationText
            ? t("audioTools.durationBadge", { duration: parsed.durationText })
            : "",
        parsed.detectedLanguage
            ? t("audioTools.languageBadge", {
                  language: parsed.detectedLanguage.toUpperCase(),
              })
            : "",
    ].filter(Boolean);
    const hasLongTranscript =
        parsed.transcript.length > TRANSCRIPT_PREVIEW_LIMIT;
    const transcriptPreview = hasLongTranscript
        ? `${parsed.transcript.slice(0, TRANSCRIPT_PREVIEW_LIMIT)}…`
        : parsed.transcript;

    return (
        <section
            className="w-full max-w-xl min-w-0 rounded-card border border-border bg-canvas px-3.5 py-3 text-body text-ink"
            aria-label={title}
        >
            <div className="flex min-w-0 items-center gap-2">
                <HeaderIcon
                    className="h-4 w-4 shrink-0 text-ink-muted"
                    aria-hidden="true"
                />
                <span className="shrink-0 font-semibold">{title}</span>
                {parsed.name ? (
                    <span className="min-w-0 truncate text-caption text-ink-muted">
                        {parsed.name}
                    </span>
                ) : null}
                <span className="ml-auto shrink-0 text-caption text-ink-muted">
                    {t("agentCards.completed")}
                </span>
            </div>

            {metaBadges.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                    {metaBadges.map((badge, index) => (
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
                    <details className="mt-2 text-caption">
                        <summary className="cursor-pointer select-none text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-accent">
                            {t("audioTools.viewTranscript")}
                        </summary>
                        <div className="mt-2 max-h-60 overflow-y-auto whitespace-pre-wrap break-words text-caption text-ink-secondary">
                            {parsed.transcript}
                        </div>
                        {parsed.transcriptTruncated ? (
                            <div className="mt-1 text-micro text-ink-muted">
                                {t("audioTools.transcriptTruncated")}
                            </div>
                        ) : null}
                    </details>
                ) : (
                    <div className="mt-2 whitespace-pre-wrap break-words text-caption text-ink-secondary">
                        {transcriptPreview}
                    </div>
                )
            ) : null}

            {parsed.acousticAnalysis ? (
                parsed.transcript ? (
                    <details className="mt-2 text-caption">
                        <summary className="cursor-pointer select-none text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-accent">
                            {t("audioTools.viewAcoustic")}
                        </summary>
                        <div className="mt-2 max-h-60 overflow-y-auto whitespace-pre-wrap break-words text-caption text-ink-secondary">
                            {parsed.acousticAnalysis}
                        </div>
                    </details>
                ) : (
                    <div className="mt-2 max-h-60 overflow-y-auto whitespace-pre-wrap break-words text-caption text-ink-secondary">
                        {parsed.acousticAnalysis}
                    </div>
                )
            ) : null}

            {!parsed.transcript && !parsed.acousticAnalysis ? (
                <div className="mt-2 text-caption text-ink-muted">
                    {t("audioTools.empty")}
                </div>
            ) : null}

            {parsed.note ? (
                <div className="mt-1.5 text-micro text-ink-muted">
                    {parsed.note}
                </div>
            ) : null}
        </section>
    );
}
