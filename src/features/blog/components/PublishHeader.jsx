import React from "react";
import {
    Send,
    Save,
    ChevronLeft,
    CloudUpload,
    Columns2,
    Edit3,
    Eye,
    SlidersHorizontal,
} from "lucide-react";
import Button from "@shared/ui/primitives/Button";
import SegmentedTabs from "@shared/ui/navigation/SegmentedTabs";

/**
 * 博客发布页空间顶栏：轻量化无硬框顶栏 + 编辑/分栏/预览胶囊切换 + 抽屉设置与发布
 */
const PublishHeader = ({
    t,
    isEditMode,
    isMobile,
    editorMode = "split",
    onEditorModeChange,
    loading,
    isSettingsOpen,
    draftStatus,
    showDraftStatus,
    onBack,
    onSaveDraft,
    onOpenSync,
    onToggleSettings,
    onPublish,
}) => {
    const modeItems = [
        {
            value: "write",
            icon: Edit3,
            label: t("blog.edit", "编辑"),
        },
        ...(!isMobile
            ? [
                  {
                      value: "split",
                      icon: Columns2,
                      label: "Markdown + " + t("blog.preview", "预览"),
                  },
              ]
            : []),
        {
            value: "preview",
            icon: Eye,
            label: t("blog.preview", "预览"),
        },
    ];

    return (
        <header className="relative z-20 flex h-13 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-canvas px-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
                <Button
                    variant="ghost"
                    size="sm"
                    icon={ChevronLeft}
                    onClick={onBack}
                    aria-label={t("blog.backToManage")}
                    title={t("blog.backToManage")}
                    className="rounded-full"
                >
                    <span className="hidden sm:inline">
                        {isEditMode
                            ? t("blog.editTitle")
                            : t("blog.publishTitle")}
                    </span>
                </Button>
                <span
                    aria-live="polite"
                    className={`hidden max-w-44 truncate text-micro text-ink-faint transition-opacity lg:inline ${
                        showDraftStatus ? "opacity-100" : "opacity-0"
                    }`}
                >
                    ·{" "}
                    {draftStatus === "restored"
                        ? t("blog.draftRestored")
                        : t("blog.draftAutoSaved")}
                </span>
            </div>

            {onEditorModeChange ? (
                <SegmentedTabs
                    size="sm"
                    layoutId="publish-editor-mode-tabs"
                    value={editorMode}
                    onChange={onEditorModeChange}
                    items={modeItems}
                />
            ) : null}

            <div className="flex shrink-0 items-center gap-1.5">
                {onOpenSync ? (
                    <Button
                        variant="ghost"
                        size="sm"
                        icon={CloudUpload}
                        onClick={onOpenSync}
                        disabled={loading}
                        title={t("articleSync.multiPlatformSync")}
                        aria-label={t("articleSync.multiPlatformSync")}
                        className="rounded-full max-md:w-9 max-md:px-0"
                    >
                        <span className="hidden md:inline">
                            {t("articleSync.multiPlatformSync")}
                        </span>
                    </Button>
                ) : null}
                <Button
                    variant="ghost"
                    size="sm"
                    icon={Save}
                    onClick={onSaveDraft}
                    disabled={loading}
                    title={t("contentLibrary.saveToLibrary")}
                    aria-label={t("contentLibrary.saveToLibrary")}
                    className="rounded-full max-md:w-9 max-md:px-0"
                >
                    <span className="hidden md:inline">
                        {t("contentLibrary.saveToLibrary")}
                    </span>
                </Button>
                <Button
                    variant="ghost"
                    size="sm"
                    icon={SlidersHorizontal}
                    onClick={onToggleSettings}
                    className={`rounded-full ${
                        isSettingsOpen ? "bg-surface-muted text-ink" : ""
                    }`}
                    aria-pressed={isSettingsOpen}
                    aria-label={t("blog.publishSettings", "Document Settings")}
                    title={t("blog.publishSettings", "Document Settings")}
                />
                <Button
                    variant="ink"
                    size="sm"
                    icon={Send}
                    loading={loading}
                    onClick={onPublish}
                    className="rounded-full px-4"
                >
                    {loading ? t("blog.publishing") : t("blog.publishNow")}
                </Button>
            </div>
        </header>
    );
};

export default PublishHeader;
