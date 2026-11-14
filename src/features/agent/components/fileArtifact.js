const enc = new TextEncoder();
const documentFormats = new Set(["docx", "pdf"]);
const normalizeFormat = (value) => String(value || "").trim().toLowerCase();

export function artifactFormat(file, format) {
    const explicit = [file.format, format].map(normalizeFormat)
        .find((value) => value && value !== "document");
    return explicit || normalizeFormat(file.path?.split(".").pop());
}

export function artifactFilename(file, format) {
    const name = String(file.path || "").split(/[\\/]/).pop() || "document";
    const extension = artifactFormat(file, format);
    if (!documentFormats.has(extension)) return name;
    return `${name.replace(/\.[^.]+$/, "")}.${extension}`;
}

export function isDocumentArtifact(file, payload = {}) {
    // Mixed cards describe the collection; only file metadata identifies each document.
    const singleFile = !(payload.files?.length > 1);
    return (singleFile && payload.kind === "document" && !/\.[a-z0-9]+$/i.test(file.path || ""))
        || documentFormats.has(artifactFormat(file, singleFile ? payload.format : undefined))
        || /\.(docx|pdf)$/i.test(file.path || "")
        || /^(application\/pdf|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)(;|$)/i.test(file.contentType || "");
}

export function artifactBytes(file) {
    // Binary documents must come from the server; never disguise source text as DOCX/PDF.
    if (isDocumentArtifact(file)) throw new Error("DOCUMENT_URL_REQUIRED");
    return { bytes: enc.encode(file.content), type: file.contentType || "text/plain;charset=utf-8" };
}
