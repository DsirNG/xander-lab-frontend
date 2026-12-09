/**
 * Public capabilities exposed by the blog feature.
 */
export { default as AgentPreviewPanel } from "./components/agent/AgentPreviewPanel";
export { default as BlogMarkdown } from "./components/BlogMarkdown";
export {
    default as WechatMpPreview,
    PreviewStyleSwitch,
} from "./components/WechatMpPreview";
export { NotificationProvider } from "./context/NotificationContext";
import { lazy } from "react";
export const BlogManagePage = lazy(() => import("./pages/BlogManagePage"));
export {
    getBlogAgentTask,
    getArticleDraft,
    listArticleCategories,
    saveArticleDraft,
    listBlogPlans,
    listMyBlogs,
    publishBlogAgentTask,
} from "./capabilities";

export const BlogPlansPage = lazy(() => import("./pages/BlogPlans"));
export const BlogPlanDetailPage = lazy(() => import("./pages/BlogPlanDetail"));
export const BlogPublishPage = lazy(() => import("./pages/BlogPublish"));
