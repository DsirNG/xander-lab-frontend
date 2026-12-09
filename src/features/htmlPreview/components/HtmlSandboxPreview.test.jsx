import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import http from "@api";
import HtmlSandboxPreview from "./HtmlSandboxPreview";

vi.mock("@api", () => ({
    default: {
        post: vi.fn(),
    },
}));

describe("HtmlSandboxPreview", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        http.post.mockReset();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("falls back to sandboxed srcDoc when hosted iframe fails or never completes handshake", async () => {
        http.post.mockResolvedValue({
            pageUrl: "https://abcd1234.bloghtml.dinqor.cn/raw",
        });

        render(
            <HtmlSandboxPreview
                code="<!doctype html><html><body><h1>SVG Preview</h1></body></html>"
                language="html"
                title="article.html"
            />,
        );

        await act(async () => {
            await vi.advanceTimersByTimeAsync(350);
        });

        const hostedFrame = screen.getByTitle("article.html");
        expect(hostedFrame).toHaveAttribute(
            "src",
            "https://abcd1234.bloghtml.dinqor.cn/raw",
        );

        // Hosted iframe never sends __sandboxHeight (e.g. blocked by frame-ancestors / 503).
        await act(async () => {
            await vi.advanceTimersByTimeAsync(2600);
        });

        const fallbackFrame = screen.getByTitle("article.html");
        expect(fallbackFrame).not.toHaveAttribute("src");
        expect(fallbackFrame).toHaveAttribute("sandbox", "allow-scripts");
        expect(fallbackFrame.getAttribute("srcdoc")).toContain("SVG Preview");
    });

    it("immediately falls back to srcDoc on iframe error event", async () => {
        http.post.mockResolvedValue({
            pageUrl: "https://deadbeef.bloghtml.dinqor.cn/raw",
        });

        render(
            <HtmlSandboxPreview
                code="<div>Hello</div>"
                language="html"
                title="snippet.html"
            />,
        );

        await act(async () => {
            await vi.advanceTimersByTimeAsync(350);
        });

        fireEvent.error(screen.getByTitle("snippet.html"));

        const fallbackFrame = screen.getByTitle("snippet.html");
        expect(fallbackFrame).not.toHaveAttribute("src");
        expect(fallbackFrame).toHaveAttribute("sandbox", "allow-scripts");
        expect(fallbackFrame.getAttribute("srcdoc")).toContain("Hello");
    });
});
