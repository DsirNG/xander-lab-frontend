import React, { useState, useCallback, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PublishHeader from "../components/PublishHeader";
import PublishSettings from "../components/PublishSettings";
import PublishEditor from "../components/PublishEditor";
import ArticleSyncModal from "../components/manage/ArticleSyncModal";
import usePublishData from "../hooks/usePublishData";
import usePublishForm from "../hooks/usePublishForm";
import usePublishSubmit from "../hooks/usePublishSubmit";
import { useToast } from "@shared/hooks/useToast";
import useIsMobile from "@shared/hooks/useIsMobile";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";

/**
 * 博客发布 / 编辑页面：空间化沉浸式写作工作室（支持专注编辑 / 双栏对照 / 阅读预览）
 */
const BlogPublish = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const toast = useToast();
    const [searchParams] = useSearchParams();
    const editId = searchParams.get("id");
    const isEditMode = Boolean(editId);

    const isMobile = useIsMobile();
    const [editorMode, setEditorMode] = useState("split");
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
    const [syncModalOpen, setSyncModalOpen] = useState(false);
    const [syncedFlags, setSyncedFlags] = useState({});
    const toggleSettings = () => setIsSettingsOpen((prev) => !prev);
    const editorRef = useRef(null);
    const dirtyRef = useRef(false);

    const {
        formData,
        setField,
        resetFromPost,
        setDefaultCategory,
        draftStatus,
        isDraftStatusVisible,
        consumeDraft,
    } = usePublishForm({ isEditMode });

    const onDataReady = useCallback(
        ({ post, formattedOptions, error }) => {
            if (error) {
                if (isEditMode) {
                    toast.error(error.message || t("blog.articleNotFound"));
                    navigate("/app?view=articles", { replace: true });
                }
                return;
            }
            if (post) {
                resetFromPost(post);
                setDefaultCategory(formattedOptions?.[0]?.value);
            } else if (formattedOptions?.length > 0) {
                setDefaultCategory(formattedOptions[0].value);
            }
        },
        [isEditMode, toast, navigate, t, resetFromPost, setDefaultCategory],
    );

    const { pageLoading, categories, availableTags } = usePublishData({
        editId,
        isEditMode,
        onDataReady,
    });

    const { loading, handlePublish, handleSaveDraft } = usePublishSubmit({
        formData,
        isEditMode,
        editId,
        toast,
        consumeDraft,
    });

    useEffect(() => {
        if (isMobile && editorMode === "split") {
            setEditorMode("write");
        }
    }, [editorMode, isMobile]);

    const markDirty = useCallback(
        (field, value) => {
            if (isEditMode) dirtyRef.current = true;
            setField(field, value);
        },
        [isEditMode, setField],
    );

    useEffect(() => {
        if (!isEditMode) return undefined;
        const warnBeforeUnload = (event) => {
            if (!dirtyRef.current) return;
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", warnBeforeUnload);
        return () =>
            window.removeEventListener("beforeunload", warnBeforeUnload);
    }, [isEditMode]);

    const leavePage = () => {
        navigate("/app?view=articles");
    };

    const handleBack = () => {
        if (isEditMode && dirtyRef.current) {
            setConfirmLeaveOpen(true);
            return;
        }
        leavePage();
    };

    const handleConfirmLeave = () => {
        dirtyRef.current = false;
        setConfirmLeaveOpen(false);
        leavePage();
    };

    if (pageLoading) {
        return <PageSkeleton variant="editor" text={t("blog.loading")} />;
    }

    return (
        <div className="flex h-full min-h-0 flex-col overflow-hidden bg-canvas font-sans">
            <PublishHeader
                t={t}
                isEditMode={isEditMode}
                isMobile={isMobile}
                editorMode={editorMode}
                onEditorModeChange={(nextMode) => {
                    setEditorMode(nextMode);
                    if (nextMode !== "preview") {
                        setTimeout(() => editorRef.current?.focus(), 10);
                    }
                }}
                loading={loading}
                isSettingsOpen={isSettingsOpen}
                draftStatus={draftStatus}
                showDraftStatus={isDraftStatusVisible && !isEditMode}
                onBack={handleBack}
                onSaveDraft={handleSaveDraft}
                onOpenSync={
                    isEditMode && editId
                        ? () => setSyncModalOpen(true)
                        : undefined
                }
                onToggleSettings={toggleSettings}
                onPublish={handlePublish}
            />

            <div className="relative min-h-0 flex-1 overflow-hidden">
                <main className="h-full min-w-0 overflow-hidden">
                    <PublishEditor
                        ref={editorRef}
                        editorMode={
                            isMobile && editorMode === "split"
                                ? "write"
                                : editorMode
                        }
                        title={formData.title}
                        onTitleChange={(title) => markDirty("title", title)}
                        content={formData.content}
                        onContentChange={(content) =>
                            markDirty("content", content)
                        }
                        coverImage={formData.coverImage}
                        disabled={loading}
                    />
                </main>

                <PublishSettings
                    t={t}
                    isSettingsOpen={isSettingsOpen}
                    categories={categories}
                    availableTags={availableTags}
                    values={formData}
                    onChange={markDirty}
                    onToggleSettings={toggleSettings}
                />
            </div>

            <ConfirmModal
                isOpen={confirmLeaveOpen}
                onClose={() => setConfirmLeaveOpen(false)}
                onConfirm={handleConfirmLeave}
                title={t("blog.unsavedLeaveTitle")}
                message={t("blog.unsavedLeaveMessage")}
                confirmText={t("common.confirm")}
                cancelText={t("common.cancel")}
            />

            {syncModalOpen && isEditMode && editId ? (
                <ArticleSyncModal
                    post={{
                        id: Number(editId) || editId,
                        title:
                            formData.title || t("profile.blogManage.untitled"),
                        content: formData.content,
                        summary: formData.summary,
                        ...syncedFlags,
                    }}
                    onClose={() => setSyncModalOpen(false)}
                    onSynced={(platformId) =>
                        setSyncedFlags((prev) => ({
                            ...prev,
                            [`${platformId}Synced`]: true,
                        }))
                    }
                />
            ) : null}
        </div>
    );
};

export default BlogPublish;
