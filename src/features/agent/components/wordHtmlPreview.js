// Render outside the live page; document styles and links stay inside a sandboxed frame.
export async function renderWordHtml(bytes) {
    const { renderAsync } = await import("docx-preview");
    const doc = document.implementation.createHTMLDocument("");
    await renderAsync(bytes, doc.body, doc.head, {
        useBase64URL: true,
        ignoreWidth: true,
        ignoreHeight: true,
        renderAltChunks: false,
    });
    doc.querySelectorAll("script, iframe, object, embed, form, link, meta, base").forEach(node => node.remove());
    doc.querySelectorAll("*").forEach(node => {
        for (const attribute of [...node.attributes]) {
            if (/^on/i.test(attribute.name) || ["href", "xlink:href"].includes(attribute.name)) {
                node.removeAttribute(attribute.name);
            }
        }
    });
    const policy = doc.createElement("meta");
    policy.httpEquiv = "Content-Security-Policy";
    policy.content = "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
    doc.head.prepend(policy);
    const viewport = doc.createElement("meta");
    viewport.name = "viewport";
    viewport.content = "width=device-width, initial-scale=1";
    doc.head.append(viewport);
    const style = doc.createElement("style");
    // White paper preserves document colors in both application themes.
    style.textContent = "html,body{margin:0;background:white;color:black} .docx-wrapper{padding:16px;background:white} .docx-wrapper>section.docx{box-sizing:border-box;max-width:100%;margin-bottom:16px;box-shadow:none} img{max-width:100%} @media(max-width:600px){.docx-wrapper{padding:8px}.docx-wrapper>section.docx{padding:16px!important}}";
    doc.head.append(style);
    return `<!doctype html>${doc.documentElement.outerHTML}`;
}
