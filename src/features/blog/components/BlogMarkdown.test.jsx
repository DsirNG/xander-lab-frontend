import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import BlogMarkdown from "./BlogMarkdown";

vi.mock("@shared/ui/data-display/CodeBlock", () => ({
    default: () => <div />,
}));

describe("BlogMarkdown", () => {
    it("renders standard and model-style TeX expressions with KaTeX", () => {
        const content = [
            "特殊角求值 (\\sin30^\\circ=\\frac12)",
            "",
            "[ \\sin30^\\circ+\\cos60^\\circ=1 ]",
            "",
            "\\(\\tan\\alpha=\\frac34\\)",
            "",
            "\\[\\sin^2\\alpha+\\cos^2\\alpha=1\\]",
        ].join("\n");
        const { container } = render(<BlogMarkdown content={content} />);

        expect(container.querySelectorAll(".katex")).toHaveLength(4);
        expect(container.querySelectorAll(".katex-display")).toHaveLength(1);
        expect(container.querySelectorAll(".katex-html")).toHaveLength(4);
    });

    it("hides data-wechat-only blocks and strips WeChat inline styles in web mode", () => {
        const content = [
            '<section data-wechat-only="1"><p style="color:#888;">仅公众号显示的尾标</p></section>',
            "",
            '<section style="color:#303238;"><p style="color:#ea580c;font-style:italic;">网页端保留干净正文</p></section>',
        ].join("\n");

        render(<BlogMarkdown content={content} />);

        expect(screen.queryByText("仅公众号显示的尾标")).not.toBeInTheDocument();
        const lead = screen.getByText("网页端保留干净正文");
        expect(lead).toBeInTheDocument();
        expect(lead.getAttribute("style")).toBeNull();
    });
});
