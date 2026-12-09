import { createContext, useCallback, useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import PresentationPreview from "./PresentationPreview";
import styles from "./AgentPresentationPanel.module.css";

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
    return <aside aria-label={t("blog.preview")} className={styles.panel + " bg-canvas text-ink"} onKeyDown={event => {
        if (event.key === "Escape") { event.stopPropagation(); openImage(null); }
    }}>
        <header className="flex min-w-0 shrink-0 items-center gap-2 border-b border-border px-4 py-3">
            <div className="min-w-0 flex-1 truncate text-title">{image.title || t("blog.preview")}</div>
            <Button size="sm" variant="ghost" aria-label={t("presentation.close")} onClick={() => openImage(null)} autoFocus><X size={18} /></Button>
        </header>
        <div className="flex min-h-0 min-w-0 flex-1 bg-surface-muted p-4 sm:p-6">
            <PresentationPreview src={image.url} alt={image.title || t("blog.preview")} className="h-full w-full min-h-0 min-w-0" />
        </div>
    </aside>;
}
