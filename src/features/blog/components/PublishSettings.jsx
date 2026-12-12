import React from "react";
import { Layout, Tag as TagIcon, AlignLeft } from "lucide-react";
import Drawer from "@shared/ui/overlays/Drawer";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import { formInputCls } from "@shared/ui/forms/formStyles";
import CreatableMultiSelect from "@shared/ui/forms/CreatableMultiSelect";

/**
 * 博客发布页右侧设置抽屉：分类、标签、摘要
 */
const PublishSettings = ({
    t,
    isSettingsOpen,
    categories,
    availableTags,
    values,
    onChange,
    onToggleSettings,
}) => {
    return (
        <Drawer
            isOpen={isSettingsOpen}
            onClose={onToggleSettings}
            title={t("blog.publishSettings", "Document settings")}
            side="right"
            width="max-w-sm"
        >
            <div className="space-y-6">
                <section className="space-y-3">
                    <div className="flex items-center gap-2 text-ink-muted">
                        <Layout className="h-4 w-4" aria-hidden="true" />
                        <span className="text-micro font-semibold uppercase tracking-widest">
                            {t("blog.categoryLabel")}
                        </span>
                    </div>
                    <CustomSelect
                        options={categories}
                        value={values.categoryId}
                        onChange={(val) => onChange("categoryId", val)}
                        placeholder={t("blog.categoryPlaceholder")}
                        className="w-full"
                    />
                </section>

                <section className="relative space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-ink-muted">
                            <TagIcon className="h-4 w-4" aria-hidden="true" />
                            <span className="text-micro font-semibold uppercase tracking-widest">
                                {t("blog.tagLabel")}
                            </span>
                        </div>
                        <span className="text-micro font-medium text-ink-faint">
                            Press Enter ↵
                        </span>
                    </div>
                    <CreatableMultiSelect
                        value={values.tags}
                        onChange={(newTags) => onChange("tags", newTags)}
                        options={availableTags}
                    />
                </section>

                <section className="space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-ink-muted">
                            <AlignLeft className="h-4 w-4" aria-hidden="true" />
                            <span className="text-micro font-semibold uppercase tracking-widest">
                                {t("blog.summaryLabel")}
                            </span>
                        </div>
                        <span
                            className={`text-micro font-medium tabular-nums ${values.summary.length > 100 ? "text-danger-fg" : "text-ink-faint"}`}
                        >
                            {values.summary.length} / 100
                        </span>
                    </div>
                    <textarea
                        value={values.summary}
                        onChange={(e) => onChange("summary", e.target.value)}
                        placeholder={t("blog.summaryPlaceholder")}
                        className={`${formInputCls} h-40 resize-none leading-relaxed custom-scrollbar`}
                    />
                    <div className="text-micro text-ink-faint">
                        {t("blog.summaryHint")}
                    </div>
                </section>
            </div>
        </Drawer>
    );
};

export default PublishSettings;
