import PropTypes from "prop-types";
import {
    CloudUpload,
    Eye,
    FilePenLine,
    FileText,
    Send,
    Trash2,
    Undo,
} from "lucide-react";
import DataTable from "@shared/ui/data-display/DataTable";
import RowActionsMenu from "@shared/ui/overlays/RowActionsMenu";
import { getLocalSyncedPlatforms } from "@features/platformIntegrations";
import { BLOG_STATUS } from "../services/blogService";

const BlogManageTable = ({
    t,
    posts,
    loading,
    loadError,
    loadPosts,
    page,
    pageSize,
    total,
    onPageChange,
    onPageSizeChange,
    onPreview,
    onEdit,
    onStatusChange,
    onSync,
    busy = false,
    onDelete,
}) => (
    <DataTable
        onRowClick={onPreview}
        columns={[
            {
                key: "article",
                title: t("profile.blogManage.articleColumn", "文章信息"),
                width: "34%",
                render: (post) => (
                    <div className="flex min-w-0 items-start gap-3 py-0.5">
                        <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-muted text-ink-muted">
                            <FileText className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="truncate text-body font-medium text-ink">
                                {post.title ||
                                    t("profile.blogManage.untitled", "未命名")}
                            </div>
                            <div className="mt-0.5 line-clamp-1 text-micro text-ink-faint">
                                {post.summary || post.categoryName || "—"}
                            </div>
                        </div>
                    </div>
                ),
            },
            {
                key: "tags",
                title: t("profile.blogManage.category", "标签"),
                width: "15%",
                render: (post) => (
                    <div className="flex flex-wrap gap-1.5">
                        {(post.categoryName
                            ? [post.categoryName]
                            : [t("contentLibrary.uncategorized")]
                        ).map((tag, index) => (
                            <span
                                key={index}
                                className="rounded-full bg-surface-muted px-2.5 py-0.5 text-micro font-medium text-ink-secondary"
                            >
                                {tag}
                            </span>
                        ))}
                    </div>
                ),
            },
            {
                key: "status",
                title: t("profile.blogManage.statusLabel", "状态"),
                width: "11%",
                render: (post) =>
                    Number(post.status) === BLOG_STATUS.PUBLISHED ? (
                        <span className="inline-flex rounded-full bg-success-soft px-2 py-0.5 text-micro font-medium text-success-fg">
                            {t("profile.blogManage.status.published", "已发布")}
                        </span>
                    ) : (
                        <span className="inline-flex rounded-full bg-warning-soft px-2 py-0.5 text-micro font-medium text-warning-fg">
                            {t("profile.blogManage.status.draft", "待发布")}
                        </span>
                    ),
            },
            {
                key: "platform",
                title: t("profile.blogManage.platform", "平台"),
                width: "15%",
                render: (post) => {
                    const localSynced = getLocalSyncedPlatforms(post.id);
                    const wechatSynced = Boolean(
                        post.wechatMpSynced || post.wechat_mpSynced,
                    );
                    const hasAny =
                        post.csdnSynced ||
                        post.juejinSynced ||
                        wechatSynced ||
                        localSynced.length > 0;
                    return (
                        <div className="flex flex-wrap gap-1.5">
                            {post.csdnSynced ? (
                                <span className="rounded-md border border-border-subtle bg-surface px-1.5 py-0.5 text-micro font-medium text-ink-secondary">
                                    CSDN
                                </span>
                            ) : null}
                            {post.juejinSynced ? (
                                <span className="rounded-md border border-border-subtle bg-surface px-1.5 py-0.5 text-micro font-medium text-ink-secondary">
                                    {t("profile.blogManage.platformJuejin", "掘金")}
                                </span>
                            ) : null}
                            {wechatSynced ? (
                                <span className="rounded-md border border-border-subtle bg-surface px-1.5 py-0.5 text-micro font-medium text-ink-secondary">
                                    {t(
                                        "profile.platformConnections.platforms.wechat_mp",
                                    )}
                                </span>
                            ) : null}
                            {localSynced.slice(0, 2).map((platformId) => (
                                <span
                                    key={platformId}
                                    className="rounded-md border border-border-subtle bg-surface-muted px-1.5 py-0.5 text-micro font-medium text-ink-secondary"
                                >
                                    {t(
                                        `profile.platformConnections.platforms.${platformId}`,
                                    )}
                                </span>
                            ))}
                            {localSynced.length > 2 ? (
                                <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-micro font-medium text-ink-muted">
                                    +{localSynced.length - 2}
                                </span>
                            ) : null}
                            {!hasAny ? (
                                <span className="text-micro text-ink-faint">
                                    {t("contentLibrary.notSynced")}
                                </span>
                            ) : null}
                        </div>
                    );
                },
            },
            {
                key: "time",
                title: t("profile.blogManage.updatedAt", "更新时间"),
                width: "16%",
                render: (post) => (
                    <span className="text-caption tabular-nums text-ink-muted">
                        {post.updatedAt || post.createdAt
                            ? new Date(
                                  post.updatedAt || post.createdAt,
                              ).toLocaleString(undefined, {
                                  hour12: false,
                                  year: "numeric",
                                  month: "numeric",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                              })
                            : "—"}
                    </span>
                ),
            },
            {
                key: "actions",
                title: t("profile.blogManage.actionsColumn", "操作"),
                width: "76px",
                sticky: "right",
                render: (post) => {
                    const status = Number(post.status);
                    const menuItems = [
                        {
                            key: "view",
                            label: t("profile.blogManage.actions.view", "查看"),
                            icon: Eye,
                            onClick: () => {
                                onPreview(post);
                            },
                        },
                        {
                            key: "edit",
                            label: t("profile.blogManage.actions.edit", "编辑"),
                            icon: FilePenLine,
                            onClick: () => {
                                onEdit(post);
                            },
                        },
                    ];
                    if (status === BLOG_STATUS.DRAFT) {
                        menuItems.push({
                            key: "publish",
                            label: t(
                                "profile.blogManage.actions.publish",
                                "发布",
                            ),
                            icon: Send,
                            onClick: () => {
                                onStatusChange(
                                    post,
                                    BLOG_STATUS.PUBLISHED,
                                    "profile.blogManage.published",
                                );
                            },
                        });
                    }
                    if (status === BLOG_STATUS.PUBLISHED) {
                        menuItems.push({
                            key: "unpublish",
                            label: t(
                                "profile.blogManage.actions.unpublish",
                                "取消发布",
                            ),
                            icon: Undo,
                            onClick: () => {
                                onStatusChange(
                                    post,
                                    BLOG_STATUS.DRAFT,
                                    "profile.blogManage.unpublished",
                                );
                            },
                        });
                    }
                    menuItems.push(
                        {
                            key: "sync",
                            label: t("articleSync.title"),
                            icon: CloudUpload,
                            onClick: () => {
                                onSync(post);
                            },
                        },
                        {
                            key: "trash",
                            label: t(
                                "profile.blogManage.actions.trash",
                                "删除",
                            ),
                            icon: Trash2,
                            danger: true,
                            onClick: () => {
                                onDelete(post);
                            },
                        },
                    );
                    return (
                        <div
                            className="flex items-center justify-end"
                            onClick={(event) => event.stopPropagation()}
                        >
                            <RowActionsMenu
                                align="right"
                                actions={menuItems.map((item) => ({
                                    ...item,
                                    disabled: busy,
                                }))}
                                ariaLabel={t("profile.blogManage.actionsColumn")}
                                size="sm"
                            />
                        </div>
                    );
                },
            },
        ]}
        emptyTitle={t("contentLibrary.emptyArticles")}
        emptyHint={t("contentLibrary.emptyArticleHint")}
        emptyIcon={FileText}
        rows={posts}
        loading={loading}
        loadingText={t("profile.blogManage.loading")}
        error={loadError ? t("profile.blogManage.loadError") : ""}
        onRetry={loadPosts}
        onRetryLabel={t("profile.blogManage.retry")}
        minWidth="820px"
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        paginationDisabled={loading}
        className="bg-surface-elevated"
    />
);

BlogManageTable.propTypes = {
    t: PropTypes.func.isRequired,
    posts: PropTypes.array.isRequired,
    loading: PropTypes.bool.isRequired,
    loadError: PropTypes.bool.isRequired,
    loadPosts: PropTypes.func.isRequired,
    page: PropTypes.number.isRequired,
    pageSize: PropTypes.number.isRequired,
    total: PropTypes.number.isRequired,
    onPageChange: PropTypes.func.isRequired,
    onPageSizeChange: PropTypes.func.isRequired,
    onPreview: PropTypes.func.isRequired,
    onEdit: PropTypes.func.isRequired,
    onStatusChange: PropTypes.func.isRequired,
    onSync: PropTypes.func.isRequired,
    busy: PropTypes.bool,
    onDelete: PropTypes.func.isRequired,
};

export default BlogManageTable;
