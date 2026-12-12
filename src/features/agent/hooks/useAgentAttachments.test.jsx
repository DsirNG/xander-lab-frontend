import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import useAgentAttachments from "./useAgentAttachments";
import { agentConversationService } from "../services/agentConversationService";

vi.mock("../services/agentConversationService", () => ({
    agentConversationService: {
        uploadAttachment: vi.fn(),
    },
}));

const createDeferred = () => {
    let resolve;
    let reject;
    const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
};

describe("useAgentAttachments", () => {
    const t = (key) => key;
    const toast = {
        warning: vi.fn(),
        error: vi.fn(),
    };

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("creates one uploading placeholder per file and tracks independent progress", async () => {
        const uploads = [];
        agentConversationService.uploadAttachment.mockImplementation(
            (file, onProgress, config) => {
                const deferred = createDeferred();
                uploads.push({ file, onProgress, config, deferred });
                return deferred.promise;
            },
        );

        const { result } = renderHook(() => useAgentAttachments({ t, toast }));
        const file1 = new File(["aaa"], "模板.docx", {
            type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        });
        const file2 = new File(["bbb"], "简历.docx", {
            type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        });

        act(() => {
            result.current.handleFilesSelected([file1, file2]);
        });

        expect(result.current.uploadingAttachments).toBe(true);
        expect(result.current.attachments).toHaveLength(0);
        expect(result.current.attachmentItems).toHaveLength(2);
        expect(result.current.attachmentItems.map((i) => i.name)).toEqual([
            "模板.docx",
            "简历.docx",
        ]);
        expect(result.current.attachmentItems.map((i) => i.status)).toEqual([
            "uploading",
            "uploading",
        ]);

        // Independent progress updates
        act(() => {
            uploads[0].onProgress(35);
            uploads[1].onProgress(70);
        });
        expect(result.current.attachmentItems[0].progress).toBe(35);
        expect(result.current.attachmentItems[1].progress).toBe(70);

        // First finishes, second still uploading
        await act(async () => {
            uploads[0].deferred.resolve({
                id: 130,
                url: "https://oss.example/130.docx",
                name: "模板.docx",
                contentType: file1.type,
                size: file1.size,
            });
            await Promise.resolve();
        });

        expect(result.current.uploadingAttachments).toBe(true);
        expect(result.current.attachments).toHaveLength(1);
        expect(result.current.attachments[0].id).toBe(130);
        expect(result.current.attachmentItems[0].status).toBe("ready");
        expect(result.current.attachmentItems[1].status).toBe("uploading");

        // Second finishes
        await act(async () => {
            uploads[1].deferred.resolve({
                id: 131,
                url: "https://oss.example/131.docx",
                name: "简历.docx",
                contentType: file2.type,
                size: file2.size,
            });
            await Promise.resolve();
        });

        expect(result.current.uploadingAttachments).toBe(false);
        expect(result.current.attachments).toHaveLength(2);
        expect(result.current.attachmentItems.map((i) => i.status)).toEqual([
            "ready",
            "ready",
        ]);
    });

    it("aborts only the canceled upload when removing an uploading placeholder", () => {
        const uploads = [];
        agentConversationService.uploadAttachment.mockImplementation(
            (file, onProgress, config) => {
                const deferred = createDeferred();
                uploads.push({ file, onProgress, config, deferred });
                return deferred.promise;
            },
        );

        const { result } = renderHook(() => useAgentAttachments({ t, toast }));
        const file1 = new File(["a"], "a.docx", { type: "application/octet-stream" });
        const file2 = new File(["b"], "b.docx", { type: "application/octet-stream" });

        act(() => {
            result.current.handleFilesSelected([file1, file2]);
        });

        const firstId = result.current.attachmentItems[0].clientId;
        act(() => {
            result.current.handleRemoveAttachment(firstId);
        });

        expect(uploads[0].config.signal.aborted).toBe(true);
        expect(uploads[1].config.signal.aborted).toBe(false);
        expect(result.current.attachmentItems).toHaveLength(1);
        expect(result.current.attachmentItems[0].name).toBe("b.docx");
    });

    it("marks a failed upload as error and allows retrying in place", async () => {
        let attempt = 0;
        agentConversationService.uploadAttachment.mockImplementation((file) => {
            attempt += 1;
            if (attempt === 1) return Promise.reject(new Error("network"));
            return Promise.resolve({
                id: 200,
                url: "https://oss.example/200.docx",
                name: file.name,
                contentType: file.type,
                size: file.size,
            });
        });

        const { result } = renderHook(() => useAgentAttachments({ t, toast }));
        const file = new File(["x"], "retry.docx", { type: "application/octet-stream" });

        await act(async () => {
            result.current.handleFilesSelected([file]);
            await Promise.resolve();
        });

        expect(result.current.attachmentItems[0].status).toBe("error");
        expect(toast.error).toHaveBeenCalledWith("blog.agentChat.attachmentUploadFailed");

        const clientId = result.current.attachmentItems[0].clientId;
        await act(async () => {
            result.current.handleRetryAttachment(clientId);
            await Promise.resolve();
        });

        expect(result.current.attachmentItems[0].status).toBe("ready");
        expect(result.current.attachments).toHaveLength(1);
        expect(result.current.attachments[0].id).toBe(200);
    });
});

it("preserves the API reason after transfer completes and keeps the file unsent", async () => {
    let rejectUpload;
    let progress;
    agentConversationService.uploadAttachment.mockImplementation((file, onProgress) => {
        progress = onProgress;
        return new Promise((resolve, reject) => { rejectUpload = reject; });
    });
    const toast = { error: vi.fn(), warning: vi.fn() };
    const { result } = renderHook(() => useAgentAttachments({ t: (key) => key, toast }));
    act(() => result.current.handleFilesSelected([new File(["audio"], "瑶族舞曲.m4a")]));
    act(() => progress(100));
    expect(result.current.attachmentItems[0].progress).toBe(100);
    expect(result.current.uploadingAttachments).toBe(true);
    expect(result.current.attachments).toEqual([]);
    await act(async () => rejectUpload(Object.assign(new Error("暂不支持该附件格式"), { name: "HttpError", status: 400 })));
    expect(toast.error).toHaveBeenCalledWith("暂不支持该附件格式");
    expect(result.current.attachmentItems[0].errorMessage).toBe("暂不支持该附件格式");
    expect(result.current.attachments).toEqual([]);
});
