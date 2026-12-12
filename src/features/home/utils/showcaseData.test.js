import test from "node:test";
import assert from "node:assert/strict";
import {
    DEMO_QUIZ_CORRECT_OPTION,
    PLATFORM_LOGOS,
    WORKFLOW_IDS,
    clampSlideIndex,
    evaluateDemoQuiz,
    getAccountEntryPath,
    getWorkspaceEntryPath,
    resolveActiveWorkflow,
    resolveNextTheme,
    splitBalancedHeadlineClauses,
} from "./showcaseData.js";

test("resolveActiveWorkflow returns valid IDs and defaults invalid inputs", () => {
    for (const id of WORKFLOW_IDS) {
        assert.equal(resolveActiveWorkflow(id), id);
    }
    assert.equal(resolveActiveWorkflow("unknown"), "ppt");
    assert.equal(resolveActiveWorkflow(null), "ppt");
});

test("clampSlideIndex bounds out-of-range indices safely", () => {
    assert.equal(clampSlideIndex(-2, 3), 0);
    assert.equal(clampSlideIndex(1, 3), 1);
    assert.equal(clampSlideIndex(9, 3), 2);
    assert.equal(clampSlideIndex(Number.NaN, 3), 0);
});

test("evaluateDemoQuiz distinguishes unanswered, correct, and incorrect selections", () => {
    assert.deepEqual(evaluateDemoQuiz(null), {
        answered: false,
        isCorrect: false,
    });
    assert.deepEqual(evaluateDemoQuiz("a"), {
        answered: true,
        isCorrect: false,
    });
    assert.deepEqual(evaluateDemoQuiz(DEMO_QUIZ_CORRECT_OPTION), {
        answered: true,
        isCorrect: true,
    });
});

test("resolveNextTheme toggles cleanly between light and dark", () => {
    assert.equal(resolveNextTheme("light"), "dark");
    assert.equal(resolveNextTheme("dark"), "light");
});

test("route helpers return workspace and account destinations", () => {
    assert.equal(getWorkspaceEntryPath(true), "/app");
    assert.equal(getWorkspaceEntryPath(false), "/app");
    assert.equal(getAccountEntryPath(true), "/creator");
    assert.equal(getAccountEntryPath(false), "/login");
});

test("platform catalog exposes all 8 configured publishing platforms", () => {
    assert.equal(PLATFORM_LOGOS.length, 8);
    assert.equal(
        PLATFORM_LOGOS.filter((item) => item.mode === "cloud").length,
        3,
    );
});

test("splitBalancedHeadlineClauses breaks CJK punctuation cleanly without splitting English", () => {
    assert.deepEqual(
        splitBalancedHeadlineClauses("不只是回答问题，而是直接交付可用成品"),
        ["不只是回答问题，", "而是直接交付可用成品"],
    );
    assert.deepEqual(
        splitBalancedHeadlineClauses("统一对话入口，收拢多模态交付链路"),
        ["统一对话入口，", "收拢多模态交付链路"],
    );
    assert.deepEqual(
        splitBalancedHeadlineClauses(
            "Move beyond plain chat to finished, inspectable deliverables",
        ),
        ["Move beyond plain chat to finished, inspectable deliverables"],
    );
});
