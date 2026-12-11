import { describe, expect, it } from "vitest";
import {
    getActiveImageGeneration,
    hasStreamingAnswer,
} from "./conversationState";

describe("agent conversation presentation state", () => {
    it("keeps estimated image progress monotonic and clears it on terminal errors", () => {
        const steps = [
            { type: "tool", tool: "image_generate", phase: "start" },
            { type: "tool", tool: "image_generate", phase: "progress", progress: 52 },
            { type: "tool", tool: "image_generate", phase: "progress", progress: 20 },
        ];
        expect(getActiveImageGeneration(steps)).toEqual({
            message: "",
            progress: 52,
            requestedCount: 1,
            currentIndex: 1,
            completedCount: 0,
        });
        expect(getActiveImageGeneration([...steps, { type: "error" }])).toBeNull();
        expect(getActiveImageGeneration([...steps, { type: "tool", tool: "image_generate", phase: "end" }])).toBeNull();
    });
    it("detects answer and answer delta steps", () => {
        expect(hasStreamingAnswer([{ type: "thought" }])).toBe(false);
        expect(hasStreamingAnswer([{ type: "answer_delta" }])).toBe(true);
        expect(hasStreamingAnswer([{ type: "answer" }])).toBe(true);
    });

    it("tracks the latest image generation progress message", () => {
        expect(
            getActiveImageGeneration([
                { type: "tool", tool: "image_generate", phase: "start" },
                {
                    type: "tool",
                    tool: "image_generate",
                    phase: "progress",
                    message: "正在生成",
                },
            ]),
        ).toEqual({
            message: "正在生成",
            requestedCount: 1,
            currentIndex: 1,
            completedCount: 0,
        });
        expect(
            getActiveImageGeneration([
                { type: "tool", tool: "image_generate", phase: "end" },
            ]),
        ).toBeNull();
    });

    it("tracks active image_edit progress and clears it on preview or completion", () => {
        const steps = [
            { type: "tool", tool: "image_edit", phase: "start" },
            { type: "tool", tool: "image_edit", phase: "progress", progress: 40 },
        ];
        expect(getActiveImageGeneration(steps)).toEqual({
            message: "",
            progress: 40,
            requestedCount: 1,
            currentIndex: 1,
            completedCount: 0,
        });
        expect(getActiveImageGeneration([...steps, { type: "image_preview" }])).toBeNull();
        expect(getActiveImageGeneration([...steps, { type: "tool", tool: "image_edit", phase: "end" }])).toBeNull();
    });
});
