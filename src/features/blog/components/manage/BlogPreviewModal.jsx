import { useEffect, useState } from "react";
import { CloudUpload, FilePenLine } from "lucide-react";
import Drawer from "@shared/ui/overlays/Drawer";
import Button from "@shared/ui/primitives/Button";
import { useTranslation } from "react-i18next";
import { blogService } from "../../services/blogService";
import BlogMarkdown from "../BlogMarkdown";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";

const BlogPreviewModal = ({ postId, onClose, onEdit, onSync }) => {
    const { t } = useTranslation();
    const [post, setPost] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (!postId) return undefined;
        const controller = new AbortController();
        setPost(null);
        setLoading(true);
        setError(false);
        blogService
            .getMyBlogById(postId, { signal: controller.signal })
            .then((data) => {
                if (!controller.signal.aborted) setPost(data);
            })
            .catch(() => {
                if (!controller.signal.aborted) setError(true);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [postId]);

    if (!postId) return null;

    return (
        <Drawer
            isOpen
            onClose={onClose}
            title={post?.title || t("profile.blogManage.preview")}
            description={post?.categoryName || undefined}
            width="max-w-3xl"
            footer={
                <>
                    <Button variant="ghost" size="sm" onClick={onClose}>
                        {t("common.close")}
                    </Button>
                    {onSync ? (
                        <Button
                            variant="outline"
                            size="sm"
                            icon={CloudUpload}
                            onClick={onSync}
                        >
                            {t("articleSync.title")}
                        </Button>
                    ) : null}
                    {onEdit ? (
                        <Button
                            variant="ink"
                            size="sm"
                            icon={FilePenLine}
                            onClick={onEdit}
                        >
                            {t("profile.blogManage.actions.edit")}
                        </Button>
                    ) : null}
                </>
            }
        >
            <div className="min-h-[240px]">
                {loading ? (
                    <div className="py-12">
                        <LoadingSpinner
                            fullScreen={false}
                            text={t("common.loading")}
                        />
                    </div>
                ) : error ? (
                    <div className="py-12 text-center text-body text-danger-fg">
                        {t("profile.blogManage.loadError")}
                    </div>
                ) : post ? (
                    <article className="prose max-w-none">
                        <BlogMarkdown content={post.content || ""} />
                    </article>
                ) : null}
            </div>
        </Drawer>
    );
};

export default BlogPreviewModal;
