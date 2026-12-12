import { describe, expect, it } from "vitest";
import { docxBytes } from "./documentPreviewFixture";
import { renderWordHtml } from "./wordHtmlPreview";

describe("Word HTML rendering", () => {
    it("renders actual DOCX bytes with styles and a restrictive content policy", async () => {
        const html = await renderWordHtml(docxBytes());
        const doc = new DOMParser().parseFromString(html, "text/html");
        expect(doc.querySelector("section.docx")).not.toBeNull();
        expect(doc.body.textContent.trim().length).toBeGreaterThan(0);
        expect(doc.querySelector("meta[http-equiv='Content-Security-Policy']").content).toContain("default-src 'none'");
        expect(doc.querySelector("script, iframe, a[href], base")).toBeNull();
    });
    it("rejects invalid Word bytes instead of displaying them as HTML", async () => {
        await expect(renderWordHtml(new ArrayBuffer(4))).rejects.toThrow();
    });
});
