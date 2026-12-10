/**
 * Cloudflare Pages Function for `/blog` and `/blog/*`.
 *
 * Proxies the platform blog subpath to the standalone `dinqorai-blog`
 * Cloudflare Pages deployment while preserving path, query string,
 * status codes, and edge SEO headers.
 */

const DEFAULT_BLOG_ORIGIN = "https://dinqorai-blog.pages.dev";

export async function onRequest(context) {
    const { request, env } = context;
    const url = new URL(request.url);
    const blogOrigin = (env.BLOG_ORIGIN || DEFAULT_BLOG_ORIGIN).replace(
        /\/+$/,
        "",
    );
    const targetUrl = `${blogOrigin}${url.pathname}${url.search}`;

    const headers = new Headers(request.headers);
    headers.delete("host");
    headers.set("x-forwarded-host", url.host);

    const upstream = await fetch(targetUrl, {
        method: request.method,
        headers,
        body:
            request.method === "GET" || request.method === "HEAD"
                ? undefined
                : request.body,
        redirect: "manual",
    });

    const responseHeaders = new Headers(upstream.headers);
    const location = responseHeaders.get("location");
    if (location && location.startsWith(blogOrigin)) {
        responseHeaders.set(
            "location",
            `${url.origin}${location.slice(blogOrigin.length)}`,
        );
    }

    return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: responseHeaders,
    });
}
