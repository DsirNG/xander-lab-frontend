import { get, isRequestCancelled } from "@api";
export { isRequestCancelled };

// Signed storage links and Markdown URLs must never receive a workspace token.
async function readImage(image, signal) {
    for (const url of new Set([image.publicUrl, image.url].filter(Boolean))) {
        try {
            if (url.startsWith("data:image/")) {
                const [header, data] = url.split(",");
                return new Blob(
                    [Uint8Array.from(atob(data), (c) => c.charCodeAt(0))],
                    { type: header.slice(5, -7) },
                );
            }
            const blob = await get(url, undefined, {
                baseURL: "",
                withToken: false,
                withCredentials: false,
                responseType: "blob",
                _skipAuthRecovery: true,
                _silent: true,
                _sensitive: true,
                _skipRetry: true,
                dedupe: false,
                signal,
            });
            if (
                blob.size &&
                (blob.type.startsWith("image/") ||
                    blob.type === "application/octet-stream")
            )
                return blob;
        } catch (error) {
            if (signal.aborted || isRequestCancelled(error)) throw error;
        }
    }
    throw new Error("Image unavailable");
}
export async function imageArchive(images, signal, onProgress) {
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    let size = 0;
    for (const [index, image] of images.entries()) {
        signal.throwIfAborted();
        const blob = await readImage(image, signal);
        size += blob.size;
        if (size > 256 * 1024 * 1024) throw new RangeError("Archive too large");
        const mime = blob.type.split(";")[0].split("/")[1];
        const ext =
            { jpeg: "jpg", "svg+xml": "svg" }[mime] ||
            (/^(png|gif|webp|avif|bmp|jpg)$/.test(mime)
                ? mime
                : image.url.match(
                      /\.(png|jpe?g|gif|webp|avif|bmp)(?:[?#]|$)/i,
                  )?.[1] || "bin");
        const title = (image.title || "image")
            .replace(/\.[a-z0-9]+$/i, "")
            .replace(/[\\/:*?"<>|]/g, "_")
            .slice(0, 64);
        zip.file(
            `${String(index + 1).padStart(3, "0")}-${title}.${ext}`,
            await blob.arrayBuffer(),
        );
        onProgress(index + 1);
    }
    signal.throwIfAborted();
    return zip.generateAsync({ type: "blob", streamFiles: true });
}
