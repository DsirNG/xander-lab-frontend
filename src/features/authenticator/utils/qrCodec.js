/**
 * QR code image/camera decoder and standard `otpauth://` QR SVG generator.
 * Libraries (`jsqr` and `qrcode`) are dynamically imported so non-authenticator
 * workspace routes incur zero bundle overhead.
 */

const loadImageElement = (blobOrFile) =>
    new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(blobOrFile);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(img);
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error("image_decode_failed"));
        };
        img.src = objectUrl;
    });

const drawScaledImageData = (source, targetMaxSide) => {
    const srcWidth = source.videoWidth || source.naturalWidth || source.width;
    const srcHeight =
        source.videoHeight || source.naturalHeight || source.height;
    if (!srcWidth || !srcHeight) return null;

    const scale = Math.min(1, targetMaxSide / Math.max(srcWidth, srcHeight));
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height);
};

/** Decodes QR text from an HTMLVideoElement or HTMLImageElement frame using BarcodeDetector + jsQR fallback. */
export const decodeQrFromSource = async (source) => {
    if (typeof window !== "undefined" && "BarcodeDetector" in window) {
        try {
            const detector = new window.BarcodeDetector({
                formats: ["qr_code"],
            });
            const barcodes = await detector.detect(source);
            const hit = barcodes?.find((item) => item?.rawValue?.trim());
            if (hit?.rawValue) return hit.rawValue.trim();
        } catch {
            // Fall through to pure-JS jsQR decoder when OS BarcodeDetector is unavailable.
        }
    }

    const { default: jsQR } = await import("jsqr");
    // Try high resolution first (important for dense Google Authenticator migration QR codes),
    // then medium scale in case screenshot has anti-aliasing noise.
    for (const maxSide of [1600, 1000, 640]) {
        const imageData = drawScaledImageData(source, maxSide);
        if (!imageData) continue;
        const result = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "attemptBoth",
        });
        if (result?.data?.trim()) {
            return result.data.trim();
        }
    }
    return null;
};

/** Decodes a QR code string from an uploaded or pasted image File/Blob. */
export const decodeQrFromImageFile = async (file) => {
    const img = await loadImageElement(file);
    return decodeQrFromSource(img);
};

/** Generates a crisp, scannable QR code Data URL for `otpauth://totp/...` backup. */
export const generateQrDataUrl = async (text) => {
    const QRCode = await import("qrcode");
    const api = QRCode.default || QRCode;
    return api.toDataURL(text, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 240,
        color: {
            dark: "#111111",
            light: "#ffffff",
        },
    });
};
