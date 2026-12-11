const MAX_EDGE = 1600;
const RED_MIN = 90;
const RED_GAP = 42;
const RED_MAX_GREEN = 170;
const MIN_REGION_AREA = 30;
const DILATE_RADIUS = 12;

const ROW_LABELS = ["top", "middle", "bottom"];
const COL_LABELS = ["left", "centre", "right"];

function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(reader.error || new Error("read failed"));
        reader.readAsDataURL(file);
    });
}

function loadImage(dataUrl) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("decode failed"));
        image.src = dataUrl;
    });
}

function isRed(r, g, b) {
    return r > RED_MIN && r - g > RED_GAP && r - b > RED_GAP && g < RED_MAX_GREEN;
}

/** Labels red clusters by their position on the page so the edit prompt can name each one. */
function describeRegions(red, width, height) {
    const visited = new Uint8Array(width * height);
    const regions = [];
    const stack = [];
    for (let start = 0; start < red.length; start += 1) {
        if (!red[start] || visited[start]) continue;
        visited[start] = 1;
        stack.length = 0;
        stack.push(start);
        let area = 0;
        let minX = width;
        let minY = height;
        let maxX = 0;
        let maxY = 0;
        let sumX = 0;
        let sumY = 0;
        while (stack.length) {
            const index = stack.pop();
            const x = index % width;
            const y = (index - x) / width;
            area += 1;
            sumX += x;
            sumY += y;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            if (x > 0 && red[index - 1] && !visited[index - 1]) { visited[index - 1] = 1; stack.push(index - 1); }
            if (x + 1 < width && red[index + 1] && !visited[index + 1]) { visited[index + 1] = 1; stack.push(index + 1); }
            if (y > 0 && red[index - width] && !visited[index - width]) { visited[index - width] = 1; stack.push(index - width); }
            if (y + 1 < height && red[index + width] && !visited[index + width]) { visited[index + width] = 1; stack.push(index + width); }
        }
        if (area < MIN_REGION_AREA) continue;
        regions.push({ x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1, area, cx: sumX / area, cy: sumY / area });
    }
    return regions.sort((left, right) => (left.cy - right.cy) || (left.cx - right.cx));
}

function labelRegions(regions, width, height) {
    const seen = new Set();
    const labels = [];
    for (const region of regions) {
        const row = ROW_LABELS[Math.min(2, Math.floor((region.cy / height) * 3))];
        const col = COL_LABELS[Math.min(2, Math.floor((region.cx / width) * 3))];
        const label = `${row} ${col}`;
        if (seen.has(label)) continue;
        seen.add(label);
        labels.push(label);
    }
    return labels;
}

/** Builds the edit instruction from the detected red clusters instead of one generic sentence. */
export function buildEditPrompt(regions, width, height) {
    const labels = labelRegions(regions, width, height);
    const where = labels.length ? ` The red marks sit around the ${labels.join(", ")} of the page.` : "";
    return [
        "This is a scan of a worksheet with red teacher annotations.",
        `Erase every red mark and rebuild the plain paper underneath.${where}`,
        "Remove each one completely so that no red pixel remains.",
        "Keep all black printed text, ruled lines, answer boxes and the overall page layout exactly unchanged.",
    ].join(" ");
}

/**
 * Puts an edited image back on the source pixel grid. The edits endpoint returns its own canvas
 * size, so printing the raw output at the source DPI would come out smaller than the original page.
 */
export async function resizeImageDataUrl(dataUrl, width, height) {
    const image = await loadImage(dataUrl);
    if (image.naturalWidth === width && image.naturalHeight === height) return dataUrl;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    return canvas.toDataURL("image/png");
}

/**
 * Detects red annotations in an image file and produces the inpainting pair the edits endpoint expects:
 * the page itself plus a mask whose transparent pixels mark the red marks.
 */
export async function buildAnnotationEditSource(file) {
    const dataUrl = await readFileAsDataUrl(file);
    const image = await loadImage(dataUrl);
    const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));

    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = width;
    pageCanvas.height = height;
    const pageContext = pageCanvas.getContext("2d");
    pageContext.drawImage(image, 0, 0, width, height);

    const source = pageContext.getImageData(0, 0, width, height);
    const pixels = source.data;
    const red = new Uint8Array(width * height);
    let redPixels = 0;
    for (let index = 0, pixel = 0; index < red.length; index += 1, pixel += 4) {
        if (isRed(pixels[pixel], pixels[pixel + 1], pixels[pixel + 2])) {
            red[index] = 1;
            redPixels += 1;
        }
    }

    const maskSource = new ImageData(width, height);
    const maskPixels = maskSource.data;
    for (let index = 0, pixel = 0; index < red.length; index += 1, pixel += 4) {
        maskPixels[pixel] = 255;
        maskPixels[pixel + 1] = 255;
        maskPixels[pixel + 2] = 255;
        maskPixels[pixel + 3] = red[index] ? 0 : 255;
    }

    const rawMask = document.createElement("canvas");
    rawMask.width = width;
    rawMask.height = height;
    rawMask.getContext("2d").putImageData(maskSource, 0, 0);

    // Blur then re-threshold grows the repaint area by roughly the blur radius, which gives the
    // model room to rebuild the strokes that the red ink was covering.
    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = width;
    maskCanvas.height = height;
    const maskContext = maskCanvas.getContext("2d");
    maskContext.filter = `blur(${DILATE_RADIUS}px)`;
    maskContext.drawImage(rawMask, 0, 0);
    maskContext.filter = "none";
    const grown = maskContext.getImageData(0, 0, width, height);
    const grownPixels = grown.data;
    for (let pixel = 0; pixel < grownPixels.length; pixel += 4) {
        const keep = grownPixels[pixel + 3] >= 128;
        grownPixels[pixel] = 255;
        grownPixels[pixel + 1] = 255;
        grownPixels[pixel + 2] = 255;
        grownPixels[pixel + 3] = keep ? 255 : 0;
    }
    maskContext.putImageData(grown, 0, 0);

    const regions = describeRegions(red, width, height);
    return {
        name: file.name,
        width,
        height,
        redPixels,
        regions,
        prompt: buildEditPrompt(regions, width, height),
        image: pageCanvas.toDataURL("image/png"),
        mask: maskCanvas.toDataURL("image/png"),
    };
}
