import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../../functions/assets/[[path]].js";

test("returns 404 with no-store when ASSETS falls back to text/html", async () => {
    const context = {
        request: new Request("https://xiaod.dpdns.org/assets/index-missing.css"),
        env: {
            ASSETS: {
                async fetch() {
                    return new Response("<!doctype html><html></html>", {
                        status: 200,
                        headers: {
                            "Content-Type": "text/html; charset=utf-8",
                        },
                    });
                },
            },
        },
    };

    const res = await onRequest(context);
    assert.equal(res.status, 404);
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.match(res.headers.get("content-type") || "", /text\/plain/i);
});

test("returns 404 with no-store when ASSETS returns 404", async () => {
    const context = {
        request: new Request("https://xiaod.dpdns.org/assets/index-old.js"),
        env: {
            ASSETS: {
                async fetch() {
                    return new Response("Not Found", {
                        status: 404,
                        headers: { "Content-Type": "text/plain" },
                    });
                },
            },
        },
    };

    const res = await onRequest(context);
    assert.equal(res.status, 404);
    assert.equal(res.headers.get("cache-control"), "no-store");
});

test("preserves real CSS/JS assets with immutable caching", async () => {
    const context = {
        request: new Request("https://xiaod.dpdns.org/assets/index-BupQhxET.css"),
        env: {
            ASSETS: {
                async fetch() {
                    return new Response("body{color:red}", {
                        status: 200,
                        headers: {
                            "Content-Type": "text/css; charset=utf-8",
                        },
                    });
                },
            },
        },
    };

    const res = await onRequest(context);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "text/css; charset=utf-8");
    assert.equal(
        res.headers.get("cache-control"),
        "public, max-age=31536000, immutable",
    );
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(await res.text(), "body{color:red}");
});
