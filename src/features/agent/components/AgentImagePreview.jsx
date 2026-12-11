import { createContext, useCallback, useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { Download, X } from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import PresentationPreview from "./PresentationPreview";
import styles from "./AgentPresentationPanel.module.css";

const IMAGE_EXT_BY_MIME = {
    png: "png",
    jpeg: "jpg",
    jpg: "jpg",
    webp: "webp",
    gif: "gif",
    "svg+xml": "svg",
    bmp: "bmp",
    avif: "avif",
};

const inferImageFilename = (image) => {
    const rawTitle = String(image?.title || "")
        .trim()
        .replace(/[\\/:*?"<>|]+/g, "_");
    if (/\.(png|jpe?g|webp|gif|svg|bmp|avif)$/i.test(rawTitle)) {
        return rawTitle;
    }
    const url = String(image?.url || "").trim();
    const dataMatch = url.match(/^data:image\/([a-z0-9+.-]+);/i);
    let ext = dataMatch ? IMAGE_EXT_BY_MIME[dataMatch[1].toLowerCase()] : "";
    if (!ext && url) {
        const pathPart = url.split(/[?#]/)[0];
        const pathMatch = pathPart.match(/\.([a-z0-9]+)$/i);
        if (pathMatch && IMAGE_EXT_BY_MIME[pathMatch[1].toLowerCase()]) {
            ext = IMAGE_EXT_BY_MIME[pathMatch[1].toLowerCase()];
        }
    }
    return `${rawTitle || "image"}.${ext || "png"}`;
};

const ImagePreviewContext = createContext(null);
export const useAgentImagePreview = () => useContext(ImagePreviewContext);

export function AgentImagePreviewProvider({ children }) {
    const [image, setImage] = useState(null);
    const [file, setFile] = useState(null);
    const [artifact, setArtifact] = useState(null);
    const [post, setPost] = useState(null);
    const openImage = useCallback((value) => {
        setFile(null);
        setArtifact(null);
        setPost(null);
        setImage(value);
    }, []);
    const openFile = useCallback((value) => {
        setImage(null);
        setArtifact(null);
        setPost(null);
        setFile(value);
    }, []);
    const openArtifact = useCallback((value) => {
        setImage(null);
        setFile(null);
        setPost(null);
        setArtifact(value);
    }, []);
    const openPost = useCallback((value) => {
        setImage(null);
        setFile(null);
        setArtifact(null);
        setPost(value);
    }, []);
    return (
        <ImagePreviewContext.Provider
            value={{ image, file, artifact, post, openImage, openFile, openArtifact, openPost }}
        >
            {children}
        </ImagePreviewContext.Provider>
    );
}

export function AgentImagePreviewPanel() {
    const { t } = useTranslation();
    const { image, openImage } = useAgentImagePreview();
    if (!image) return null;
    const downloadUrl = typeof image.url === "string" ? image.url.trim() : "";
    const isRemoteUrl = /^https?:\/\//i.test(downloadUrl);
    const filename = inferImageFilename(image);
    return <aside aria-label={t("blog.preview")} className={styles.panel + " bg-canvas text-ink"} onKeyDown={event => {
        if (event.key === "Escape") { event.stopPropagation(); openImage(null); }
    }}>
        <header className="flex min-w-0 shrink-0 items-center gap-2 border-b border-border px-4 py-3">
            <div className="min-w-0 flex-1 truncate text-title">{image.title || t("blog.preview")}</div>
            {downloadUrl ? (
                <a
                    href={downloadUrl}
                    download={filename}
                    target={isRemoteUrl ? "_blank" : undefined}
                    rel={isRemoteUrl ? "noopener noreferrer" : undefined}
                    aria-label={t("blog.agentChat.artifactDownloadFile", { name: filename })}
                    title={t("blog.agentChat.artifactDownload")}
                    className="inline-flex shrink-0 items-center justify-center rounded-control p-2 text-ink-muted transition hover:bg-surface-hover hover:text-ink"
                >
                    <Download size={18} />
                </a>
            ) : null}
            <Button size="sm" variant="ghost" aria-label={t("presentation.close")} onClick={() => openImage(null)} autoFocus><X size={18} /></Button>
        </header>
        <div className="flex min-h-0 min-w-0 flex-1 bg-surface-muted p-4 sm:p-6">
            <PresentationPreview src={image.url} alt={image.title || t("blog.preview")} className="h-full w-full min-h-0 min-w-0" />
        </div>
    </aside>;
}
