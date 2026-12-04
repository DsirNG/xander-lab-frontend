import { formInputSmCls } from "@shared/ui/forms/formStyles";
import Button from "@shared/ui/primitives/Button";
import SegmentedTabs from "@shared/ui/navigation/SegmentedTabs";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, ImageIcon, Loader2, Search, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { get, upload } from "@api";
import Modal from "@shared/ui/overlays/Modal";
import { useToast } from "@shared/hooks/useToast";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const PAGE_SIZE = 24;
const SUPPORTED_IMAGE_TYPES = new Set([
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
]);
const scopes = ["recent", "mine", "gif"];

const extractMediaPage = (result) => {
    if (Array.isArray(result)) {
        return { records: result, hasMore: false };
    }
    return {
        records: Array.isArray(result?.records) ? result.records : [],
        hasMore: Boolean(result?.hasMore),
    };
};

const mergeUniqueImages = (current, incoming) => {
    const seen = new Set(current.map((item) => item.id));
    const next = [...current];
    for (const item of incoming) {
        if (!seen.has(item.id)) {
            seen.add(item.id);
            next.push(item);
        }
    }
    return next;
};

const formatBytes = (bytes) => {
    if (!Number.isFinite(bytes) || bytes <= 0) return "—";
    const units = ["B", "KB", "MB", "GB"];
    const index = Math.min(
        Math.floor(Math.log(bytes) / Math.log(1024)),
        units.length - 1,
    );
    return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

const BlogImageLibraryModal = ({ isOpen, onClose, onInsert }) => {
    const { t } = useTranslation();
    const toast = useToast();
    const fileInputRef = useRef(null);
    const listScrollRef = useRef(null);
    const sentinelRef = useRef(null);
    const requestRef = useRef(0);
    const currentPageRef = useRef(1);
    const loadingMoreRef = useRef(false);
    const [scope, setScope] = useState("recent");
    const [keyword, setKeyword] = useState("");
    const [images, setImages] = useState([]);
    const [selected, setSelected] = useState(null);
    const [loading, setLoading] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [loadError, setLoadError] = useState(null);
    const [reloadToken, setReloadToken] = useState(0);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        if (!isOpen) return undefined;

        const controller = new AbortController();
        const timer = window.setTimeout(
            async () => {
                const requestId = ++requestRef.current;
                currentPageRef.current = 1;
                loadingMoreRef.current = false;
                setLoading(true);
                setLoadingMore(false);
                setHasMore(false);
                setLoadError(null);
                try {
                    const result = await get(
                        "/api/blog/media/images",
                        {
                            scope,
                            keyword: keyword.trim() || undefined,
                            page: 1,
                            size: PAGE_SIZE,
                        },
                        { _silent: true, signal: controller.signal },
                    );
                    if (requestId !== requestRef.current) return;
                    const pageData = extractMediaPage(result);
                    setImages(pageData.records);
                    setHasMore(pageData.hasMore);
                    setSelected((current) => {
                        if (
                            current &&
                            pageData.records.some(
                                (image) => image.id === current.id,
                            )
                        )
                            return current;
                        return pageData.records[0] || null;
                    });
                } catch (error) {
                    if (
                        requestId !== requestRef.current ||
                        error?.code === "ERR_CANCELED"
                    ) {
                        return;
                    }
                    setImages([]);
                    setSelected(null);
                    setHasMore(false);
                    setLoadError(
                        error?.message || t("blog.agentImages.loadFailed"),
                    );
                } finally {
                    if (requestId === requestRef.current) setLoading(false);
                }
            },
            keyword ? 250 : 0,
        );

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [isOpen, keyword, reloadToken, scope, t]);

    const handleLoadMore = useCallback(async () => {
        if (loadingMoreRef.current || !hasMore || loading) return;
        loadingMoreRef.current = true;
        setLoadingMore(true);
        setLoadError(null);
        const requestId = ++requestRef.current;
        const nextPage = currentPageRef.current + 1;

        try {
            const result = await get(
                "/api/blog/media/images",
                {
                    scope,
                    keyword: keyword.trim() || undefined,
                    page: nextPage,
                    size: PAGE_SIZE,
                },
                { _silent: true },
            );
            if (requestId !== requestRef.current) return;
            const pageData = extractMediaPage(result);
            setImages((current) =>
                mergeUniqueImages(current, pageData.records),
            );
            currentPageRef.current = nextPage;
            setHasMore(pageData.hasMore);
        } catch (error) {
            if (
                requestId === requestRef.current &&
                error?.code !== "ERR_CANCELED"
            ) {
                setLoadError(
                    error?.message || t("blog.agentImages.loadFailed"),
                );
            }
        } finally {
            loadingMoreRef.current = false;
            if (requestId === requestRef.current) setLoadingMore(false);
        }
    }, [hasMore, keyword, loading, scope, t]);

    useEffect(() => {
        const root = listScrollRef.current;
        const sentinel = sentinelRef.current;
        if (
            !isOpen ||
            !root ||
            !sentinel ||
            !hasMore ||
            loading ||
            loadingMore ||
            loadError ||
            typeof IntersectionObserver === "undefined"
        ) {
            return undefined;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    handleLoadMore();
                }
            },
            { root, rootMargin: "160px 0px" },
        );
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [handleLoadMore, hasMore, isOpen, loadError, loading, loadingMore]);

    const handleUpload = async (file) => {
        if (!file || !SUPPORTED_IMAGE_TYPES.has(file.type)) {
            toast.warning(t("blog.media.invalidImage"));
            return;
        }
        if (file.size > MAX_IMAGE_SIZE) {
            toast.warning(t("blog.media.imageTooLarge"));
            return;
        }

        setUploading(true);
        try {
            const created = await upload("/api/blog/media/images", file);
            setImages((current) => [
                created,
                ...current.filter((image) => image.id !== created.id),
            ]);
            setSelected(created);
            setScope("recent");
            setKeyword("");
            toast.success(t("blog.media.uploadSuccess"));
        } catch {
            // The shared HTTP client displays the server error.
        } finally {
            setUploading(false);
        }
    };

    const footer = (
        <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span className="text-body font-medium text-ink-muted">
                {selected
                    ? t("blog.media.selectedCount", { count: 1 })
                    : t("blog.media.selectedCount", { count: 0 })}
            </span>
            <div className="flex items-center gap-3">
                <Button variant="outline"
                    type="button"
                    onClick={onClose}
                >
                    {t("blog.media.cancel")}
                </Button>
                <Button variant="ink"
                    type="button"
                    disabled={!selected}
                    onClick={() => onInsert(selected)}
                >
                    {t("blog.media.insertAtCursor")}
                </Button>
            </div>
        </div>
    );

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={t("blog.media.libraryTitle")}
            width="max-w-5xl"
            className="h-[min(720px,90vh)]"
            footer={footer}
        >
            <div className="flex h-full min-h-0 flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <SegmentedTabs
                        layoutId="blog-image-library-scopes"
                        value={scope}
                        onChange={setScope}
                        items={scopes.map((item) => ({
                            value: item,
                            label: t(`blog.media.scopes.${item}`),
                        }))}
                    />
                    <div className="flex flex-1 items-center justify-end gap-2 sm:flex-none">
                        <label className="relative min-w-0 flex-1 sm:w-56">
                            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                            <input
                                value={keyword}
                                onChange={(event) =>
                                    setKeyword(event.target.value)
                                }
                                placeholder={t("blog.media.searchPlaceholder")}
                                className={`${formInputSmCls} rounded-full pl-9`}
                            />
                        </label>
                        <Button
                            variant="outline"
                            size="sm"
                            loading={uploading}
                            icon={Upload}
                            onClick={() => fileInputRef.current?.click()}
                            className="rounded-full"
                        >
                            {uploading
                                ? t("blog.media.uploadingImage")
                                : t("blog.media.uploadImage")}
                        </Button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            className="hidden"
                            onChange={(event) => {
                                handleUpload(event.target.files?.[0]);
                                event.target.value = "";
                            }}
                        />
                    </div>
                </div>

                <div className="grid min-h-0 flex-1 gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
                    <div
                        ref={listScrollRef}
                        className="min-h-[280px] overflow-y-auto pr-1"
                    >
                        {loading ? (
                            <div
                                className="grid grid-cols-2 gap-3 sm:grid-cols-3"
                                aria-busy="true"
                                aria-label="loading"
                            >
                                {[0, 1, 2, 3, 4, 5].map((idx) => (
                                    <div
                                        key={idx}
                                        className={`overflow-hidden rounded-card border border-border-subtle bg-surface/40 ${
                                            idx >= 3 ? "opacity-65" : ""
                                        }`}
                                    >
                                        <div className="aspect-[4/3] w-full animate-pulse bg-ink-muted/[0.08]" />
                                        <div className="space-y-1.5 p-2.5">
                                            <div className="h-2.5 w-3/4 animate-pulse rounded-full bg-ink-muted/10" />
                                            <div className="h-2 w-1/2 animate-pulse rounded-full bg-ink-muted/10 opacity-70" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : images.length ? (
                            <>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                    {images.map((image) => {
                                        const active = selected?.id === image.id;
                                        return (
                                            <button
                                                key={image.id}
                                                type="button"
                                                onClick={() => setSelected(image)}
                                                className={`group relative overflow-hidden rounded-card border bg-surface text-left transition ${
                                                    active
                                                        ? "border-brand ring-1 ring-brand"
                                                        : "border-border hover:border-border-strong"
                                                }`}
                                            >
                                                <img
                                                    src={image.url}
                                                    alt={image.originalName}
                                                    loading="lazy"
                                                    className="aspect-[4/3] w-full object-cover"
                                                />
                                                <span className="block truncate px-2.5 py-2 text-caption font-medium text-ink-secondary">
                                                    {image.originalName}
                                                </span>
                                                {active && (
                                                    <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-brand text-brand-contrast shadow-subtle">
                                                        <Check className="h-3.5 w-3.5" />
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                                <div
                                    ref={sentinelRef}
                                    className="flex min-h-12 items-center justify-center pt-3"
                                    aria-live="polite"
                                >
                                    {loadError ? (
                                        <div className="flex items-center gap-3 text-caption text-danger-fg">
                                            <span role="status">{loadError}</span>
                                            <button
                                                type="button"
                                                onClick={handleLoadMore}
                                                className="font-semibold text-ink underline underline-offset-2"
                                            >
                                                {t("blog.agentImages.retry")}
                                            </button>
                                        </div>
                                    ) : loadingMore ? (
                                        <Loader2
                                            className="h-4 w-4 animate-spin text-ink-muted"
                                            aria-label={t(
                                                "blog.agentImages.loadingMore",
                                            )}
                                        />
                                    ) : hasMore ? (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            type="button"
                                            onClick={handleLoadMore}
                                            className="rounded-full"
                                        >
                                            {t("blog.agentImages.loadMore")}
                                        </Button>
                                    ) : null}
                                </div>
                            </>
                        ) : loadError ? (
                            <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 rounded-card border border-dashed border-border bg-surface text-center">
                                <div className="text-body text-danger-fg">
                                    {loadError}
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    type="button"
                                    onClick={() =>
                                        setReloadToken((value) => value + 1)
                                    }
                                    className="rounded-full"
                                >
                                    {t("blog.agentImages.retry")}
                                </Button>
                            </div>
                        ) : (
                            <div className="flex h-full min-h-[280px] flex-col items-center justify-center rounded-card border border-dashed border-border bg-surface text-center">
                                <ImageIcon className="mb-3 h-10 w-10 text-ink-faint" />
                                <div className="font-bold text-ink-secondary">
                                    {t("blog.media.emptyTitle")}
                                </div>
                                <div className="mt-1 text-body text-ink-faint">
                                    {t("blog.media.emptyHint")}
                                </div>
                            </div>
                        )}
                    </div>

                    <aside className="rounded-card border border-border bg-surface p-4">
                        {selected ? (
                            <div className="space-y-4">
                                <img
                                    src={selected.url}
                                    alt={selected.originalName}
                                    className="aspect-[4/3] w-full rounded-xl bg-canvas object-contain"
                                />
                                <div>
                                    <div className="break-all text-body font-semibold text-ink">
                                        {selected.originalName}
                                    </div>
                                    <div className="mt-2 text-caption font-medium text-ink-muted">
                                        {selected.width && selected.height
                                            ? `${selected.width} × ${selected.height}`
                                            : "—"}
                                        <span className="px-2">·</span>
                                        {formatBytes(selected.size)}
                                    </div>
                                    <div className="mt-1 text-caption text-ink-faint">
                                        {selected.contentType}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="flex h-full min-h-[220px] items-center justify-center text-center text-body font-medium text-ink-faint">
                                {t("blog.media.selectHint")}
                            </div>
                        )}
                    </aside>
                </div>
            </div>
        </Modal>
    );
};

export default BlogImageLibraryModal;
