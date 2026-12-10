import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import EditorialCover from "./EditorialCover";

describe("EditorialCover", () => {
    it("renders quiet-luxury mineral fallback with monogram and badge for cards without coverImage", () => {
        const { container } = render(
            <EditorialCover
                title="WebSocket 与 SSE 实时通信选型"
                seed={42}
                variant="card"
                badge="前端开发"
            />,
        );

        const surface = container.querySelector(".editorial-cover-surface");
        expect(surface).not.toBeNull();
        expect(surface.getAttribute("data-tone")).toBeTruthy();
        expect(screen.getByText("W")).toBeTruthy();
        expect(screen.getByText("前端开发")).toBeTruthy();
    });

    it("renders compact thumb monogram for CJK and ASCII titles", () => {
        const { rerender } = render(
            <EditorialCover
                title="浏览器文件下载链路设计"
                seed={1}
                variant="thumb"
            />,
        );
        expect(screen.getByText("浏")).toBeTruthy();

        rerender(
            <EditorialCover
                title="React Server Components"
                seed={2}
                variant="thumb"
            />,
        );
        expect(screen.getByText("RS")).toBeTruthy();
    });

    it("renders real coverImage and falls back gracefully on error, then recovers on new coverImage", () => {
        const { rerender } = render(
            <EditorialCover
                coverImage="https://example.com/broken.png"
                title="CSS 盒模型"
                seed={7}
                variant="card"
            />,
        );

        const img = screen.getByRole("img", { name: "CSS 盒模型" });
        expect(img.getAttribute("src")).toBe("https://example.com/broken.png");

        fireEvent.error(img);
        expect(screen.queryByRole("img")).toBeNull();
        expect(screen.getByText("C")).toBeTruthy();

        rerender(
            <EditorialCover
                coverImage="https://example.com/good.png"
                title="CSS 盒模型"
                seed={7}
                variant="card"
            />,
        );
        const recovered = screen.getByRole("img", { name: "CSS 盒模型" });
        expect(recovered.getAttribute("src")).toBe(
            "https://example.com/good.png",
        );
    });
});
