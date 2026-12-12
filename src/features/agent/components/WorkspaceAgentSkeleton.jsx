import React from "react";

/**
 * 智能体对话流加载骨架屏
 * 仅占对话消息流区域，不重复渲染假顶栏或假输入框。
 */
const BAR = "animate-pulse rounded-full bg-ink-muted/10";

const WorkspaceAgentSkeleton = ({ fullPage = false }) => {
    return (
        <div
            className={`flex h-full w-full min-w-0 flex-col overflow-hidden bg-canvas ${
                fullPage ? "relative" : ""
            }`}
            aria-busy="true"
            aria-label="loading"
        >
            <div className="skeleton-fade-in mx-auto flex w-full max-w-3xl flex-1 flex-col gap-7 px-4 py-8 sm:px-8">
                {/* Turn 1: User bubble */}
                <div className="flex justify-end">
                    <div className="flex w-52 max-w-[70%] flex-col gap-2 rounded-2xl bg-accent-soft px-4 py-3">
                        <div className={`${BAR} h-3 w-full`} />
                        <div className={`${BAR} h-3 w-2/3`} />
                    </div>
                </div>

                {/* Turn 1: Assistant response */}
                <div className="flex flex-col gap-3 py-1">
                    <div className={`${BAR} h-3 w-[88%]`} />
                    <div className={`${BAR} h-3 w-[74%]`} />
                    <div className={`${BAR} h-3 w-[48%]`} />
                </div>

                {/* Turn 2: Faded continuation */}
                <div className="flex justify-end opacity-60">
                    <div className="flex w-40 max-w-[60%] flex-col gap-2 rounded-2xl bg-accent-soft px-4 py-3">
                        <div className={`${BAR} h-3 w-full`} />
                    </div>
                </div>

                <div className="flex flex-col gap-3 py-1 opacity-55">
                    <div className={`${BAR} h-3 w-[78%]`} />
                    <div className={`${BAR} h-3 w-[56%]`} />
                </div>
            </div>
        </div>
    );
};

export default WorkspaceAgentSkeleton;
