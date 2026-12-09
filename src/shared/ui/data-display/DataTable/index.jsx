import React from "react";
import { AlertCircle, Inbox } from "lucide-react";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";
import Pagination from "@shared/ui/navigation/Pagination";
import Button from "@shared/ui/primitives/Button";

const ALIGN_CLASSES = {
    left: "text-left",
    center: "text-center",
    right: "text-right",
};

/**
 * 通用数据表格：表头 + 分页插件 + 加载/错误/空态
 *
 * 适用于「定时邮箱 / 博客管理 / 定时发文」这类分页列表场景。
 * 表格列通过 columns 声明式配置，行渲染由各列 render(row) 决定，
 * 操作列同样放入 render 中。
 */
const DataTable = ({
    columns,
    rows = [],
    loading = false,
    error = "",
    errorTitle = "",
    onRetry,
    onRetryLabel,
    loadingText,
    emptyTitle,
    emptyHint,
    emptyIcon: EmptyIcon = Inbox,
    minWidth = "720px",
    className = "",
    rowKey = (row) => row.id,
    page,
    pageSize,
    total,
    onPageChange,
    onPageSizeChange,
    paginationDisabled = false,
    header,
    onRowClick,
    scrollContainerRef,
    scrollFooter,
}) => {
    const alignClass = (align) => ALIGN_CLASSES[align] || ALIGN_CLASSES.left;
    const stickyHeaderClass = (sticky) =>
        sticky === "right"
            ? "sticky right-0 z-20 bg-surface shadow-[-8px_0_12px_-10px_rgb(0_0_0/0.14)]"
            : sticky === "left"
              ? "sticky left-0 z-20 bg-surface shadow-[8px_0_12px_-10px_rgb(0_0_0/0.14)]"
              : "";
    const stickyCellClass = (sticky) =>
        sticky === "right"
            ? "sticky right-0 z-[1] bg-surface-elevated transition-colors duration-150 group-hover:bg-surface-hover shadow-[-8px_0_12px_-10px_rgb(0_0_0/0.08)]"
            : sticky === "left"
              ? "sticky left-0 z-[1] bg-surface-elevated transition-colors duration-150 group-hover:bg-surface-hover shadow-[8px_0_12px_-10px_rgb(0_0_0/0.08)]"
              : "";

    return (
        <section
            className={`isolate flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-card border border-border-subtle bg-surface-elevated shadow-subtle ${className}`}
        >
            {header ? <div className="shrink-0">{header}</div> : null}
            <div
                ref={scrollContainerRef}
                className="min-h-[220px] min-w-0 flex-1 overflow-auto"
            >
                {loading ? (
                    <div className="flex min-h-[220px] items-center justify-center">
                        <PageSkeleton variant="table" compact text={loadingText} />
                    </div>
                ) : error ? (
                    <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
                        <AlertCircle className="mb-2 h-7 w-7 text-danger" />
                        <div className="text-xs font-bold text-danger-fg">
                            {errorTitle || error}
                        </div>
                        {error && errorTitle ? (
                            <div className="mt-1 max-w-sm text-caption font-medium text-danger">
                                {error}
                            </div>
                        ) : null}
                        {onRetry ? (
                            <Button
                                onClick={onRetry}
                                variant="danger"
                                size="sm"
                                className="mt-3"
                            >
                                {onRetryLabel || ""}
                            </Button>
                        ) : null}
                    </div>
                ) : rows.length === 0 ? (
                    <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
                        <span className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-surface text-ink-faint">
                            <EmptyIcon className="h-5 w-5" />
                        </span>
                        <div className="text-sm font-semibold text-ink-secondary">
                            {emptyTitle}
                        </div>
                        {emptyHint ? (
                            <div className="mt-1 max-w-xs text-caption font-medium leading-5 text-ink-faint">
                                {emptyHint}
                            </div>
                        ) : null}
                    </div>
                ) : (
                    <>
                        <table
                            className="w-full table-fixed text-left"
                            style={{ minWidth }}
                        >
                        <colgroup>
                            {columns.map((column) => (
                                <col
                                    key={column.key}
                                    style={
                                        column.width
                                            ? { width: column.width }
                                            : undefined
                                    }
                                />
                            ))}
                        </colgroup>
                        <thead className="sticky top-0 z-[var(--z-sticky,10)] bg-surface/95 backdrop-blur-sm">
                            <tr className="text-caption font-medium text-ink-muted">
                                {columns.map((column) => (
                                    <th
                                        key={column.key}
                                        className={`border-b border-border-subtle px-3 py-3 sm:px-4 ${alignClass(column.align)} ${stickyHeaderClass(column.sticky)} ${column.headerClassName || ""}`}
                                    >
                                        {column.title}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => (
                                <tr
                                    key={rowKey(row)}
                                    className={`group border-b border-border-subtle last:border-b-0 transition-colors duration-150 hover:bg-surface-hover ${onRowClick ? "cursor-pointer" : ""}`}
                                    onClick={() =>
                                        onRowClick && onRowClick(row)
                                    }
                                >
                                    {columns.map((column) => (
                                        <td
                                            key={column.key}
                                            className={`px-3 py-3 sm:px-4 ${alignClass(column.align)} ${stickyCellClass(column.sticky)} ${column.className || ""}`}
                                        >
                                            {column.render
                                                ? column.render(row)
                                                : (row[column.key] ?? "—")}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {scrollFooter || null}
                    </>
                )}
            </div>

            {Number.isInteger(page) && page > 0 && Number.isInteger(pageSize) && pageSize > 0 && Number.isFinite(total) && total >= 0 && <Pagination
                page={page}
                pageSize={pageSize}
                total={total}
                disabled={paginationDisabled}
                onPageChange={onPageChange}
                onPageSizeChange={onPageSizeChange}
            />}
        </section>
    );
};

export default DataTable;
