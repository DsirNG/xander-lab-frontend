import test from "node:test";
import assert from "node:assert/strict";
import {
    clampProgress,
    computeCascadingColumnRange,
    computeParallaxOffset,
    computeStickyDeckScale,
    easeOutCubic,
    interpolateMetricCount,
    parseMetricTarget,
    resolveNearestChapterId,
    resolveScrollWorkflowIndex,
} from "./scrollChoreography.js";

test("clampProgress bounds arbitrary numbers and non-finite inputs into [0, 1]", () => {
    assert.equal(clampProgress(-0.4), 0);
    assert.equal(clampProgress(0.45), 0.45);
    assert.equal(clampProgress(1.8), 1);
    assert.equal(clampProgress(Number.NaN), 0);
});

test("resolveScrollWorkflowIndex maps scroll progress evenly across 4 chapters", () => {
    assert.equal(resolveScrollWorkflowIndex(0, 4), 0);
    assert.equal(resolveScrollWorkflowIndex(0.24, 4), 0);
    assert.equal(resolveScrollWorkflowIndex(0.26, 4), 1);
    assert.equal(resolveScrollWorkflowIndex(0.55, 4), 2);
    assert.equal(resolveScrollWorkflowIndex(0.99, 4), 3);
    assert.equal(resolveScrollWorkflowIndex(1, 4), 3);
});

test("resolveNearestChapterId selects the chapter containing or closest to the reading anchor", () => {
    const chapters = [
        { id: "ppt", top: -320, bottom: -40 },
        { id: "documents", top: 20, bottom: 300 },
        { id: "visual", top: 360, bottom: 640 },
        { id: "reasoning", top: 700, bottom: 980 },
    ];

    assert.equal(resolveNearestChapterId(chapters, 260, "ppt"), "documents");
    assert.equal(resolveNearestChapterId(chapters, 340, "ppt"), "visual");
    assert.equal(resolveNearestChapterId(chapters, 850, "ppt"), "reasoning");
    assert.equal(resolveNearestChapterId([], 300, "visual"), "visual");
});

test("parseMetricTarget and interpolateMetricCount preserve suffixes across eased count-up", () => {
    assert.deepEqual(parseMetricTarget("27+"), { target: 27, suffix: "+" });
    assert.deepEqual(parseMetricTarget("8"), { target: 8, suffix: "" });

    assert.equal(interpolateMetricCount("27+", 0), "0+");
    assert.equal(interpolateMetricCount("27+", 1), "27+");
    assert.equal(interpolateMetricCount("8", 1), "8");

    const mid = easeOutCubic(0.5);
    assert.ok(mid > 0.8 && mid < 1);
});

test("computeParallaxOffset interpolates travel bounds cleanly with clamping", () => {
    assert.equal(computeParallaxOffset(0, [80, -60]), 80);
    assert.equal(computeParallaxOffset(0.5, [80, -60]), 10);
    assert.equal(computeParallaxOffset(1, [80, -60]), -60);
    assert.equal(computeParallaxOffset(1.4, [80, -60]), -60);
    assert.equal(computeParallaxOffset(-0.2, [80, -60]), 80);
});

test("computeCascadingColumnRange generates progressive diagonal offsets per column", () => {
    const col0 = computeCascadingColumnRange(0, 3, 28);
    const col1 = computeCascadingColumnRange(1, 3, 28);
    const col2 = computeCascadingColumnRange(2, 3, 28);

    assert.ok(col0[0] < col1[0] && col1[0] < col2[0]);
    assert.ok(col0[1] > col1[1] && col1[1] > col2[1]);
});

test("computeStickyDeckScale recesses underlying cards while keeping top card full scale", () => {
    assert.equal(computeStickyDeckScale(3, 4, 1), 1);
    assert.equal(computeStickyDeckScale(0, 4, 0), 1);
    const firstCardAtEnd = computeStickyDeckScale(0, 4, 1);
    const secondCardAtEnd = computeStickyDeckScale(1, 4, 1);
    assert.ok(firstCardAtEnd < secondCardAtEnd && secondCardAtEnd < 1);
    assert.ok(firstCardAtEnd >= 0.92);
});

