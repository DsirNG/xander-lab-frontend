import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Drawer from "./index.jsx";

describe("Drawer", () => {
    it("renders nothing when closed", () => {
        render(
            <Drawer isOpen={false} onClose={vi.fn()} title="抽屉标题">
                内容
            </Drawer>,
        );
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("renders title, description, body, footer and backdrop when open", () => {
        render(
            <Drawer
                isOpen
                onClose={vi.fn()}
                title="编辑配置"
                description="辅助说明"
                footer={<button type="button">保存</button>}
            >
                <div>表单主体</div>
            </Drawer>,
        );
        expect(screen.getByRole("dialog")).toBeInTheDocument();
        expect(screen.getByText("编辑配置")).toBeInTheDocument();
        expect(screen.getByText("辅助说明")).toBeInTheDocument();
        expect(screen.getByText("表单主体")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "保存" })).toBeInTheDocument();
        expect(document.querySelector("[data-drawer-backdrop]")).not.toBeNull();
    });

    it("closes on Escape and close button click", () => {
        const onClose = vi.fn();
        render(
            <Drawer isOpen onClose={onClose} title="标题" side="left">
                内容
            </Drawer>,
        );
        fireEvent.keyDown(window, { key: "Escape" });
        expect(onClose).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole("button", { name: /close/i }));
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it("locks and restores body scroll", () => {
        const { rerender } = render(
            <Drawer isOpen onClose={vi.fn()} title="标题">
                内容
            </Drawer>,
        );
        expect(document.body.style.overflow).toBe("hidden");
        rerender(
            <Drawer isOpen={false} onClose={vi.fn()} title="标题">
                内容
            </Drawer>,
        );
        expect(document.body.style.overflow).toBe("");
    });
});
