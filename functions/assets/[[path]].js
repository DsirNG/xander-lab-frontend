/**
 * Cloudflare Pages Function for `/assets/*`.
 *
 * Prevents Cloudflare Pages SPA fallback (`/* -> /index.html 200`) from serving
 * `text/html` under `/assets/*` and getting cached as `immutable` by Cloudflare
 * CDN or browsers when an asset is missing or still propagating.
 */

const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";

export async function onRequest(context) {
    const response = await context.env.ASSETS.fetch(context.request);
    const contentType = (response.headers.get("content-type") || "").toLowerCase();

    if (response.status === 404 || contentType.includes("text/html")) {
        return new Response("Not Found", {
            status: 404,
            headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
            },
        });
    }

    const headers = new Headers(response.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    if (response.status === 200) {
        headers.set("Cache-Control", IMMUTABLE_CACHE_CONTROL);
    }

    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}
