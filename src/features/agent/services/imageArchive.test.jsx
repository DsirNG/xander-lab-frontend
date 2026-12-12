import { expect, it, vi } from "vitest";
import JSZip from "jszip";
import { get } from "@api";
import { imageArchive } from "./imageArchive";
vi.mock("@api", () => ({ get: vi.fn(), isRequestCancelled: () => false }));
it("archives the requested originals in order without sending credentials to media hosts", async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    get.mockResolvedValue({
        size: 3,
        type: "image/png",
        arrayBuffer: async () => bytes.buffer,
    });
    const progress = vi.fn();
    const blob = await imageArchive(
        [1, 4].map((n) => ({
            title: "Folder/Page " + n,
            url: `https://cdn.example/${n}.png`,
        })),
        new AbortController().signal,
        progress,
    );
    const zip = await JSZip.loadAsync(blob);
    expect(Object.keys(zip.files)).toEqual([
        "001-Folder_Page 1.png",
        "002-Folder_Page 4.png",
    ]);
    expect(await zip.file("002-Folder_Page 4.png").async("uint8array")).toEqual(
        bytes,
    );
    expect(progress).toHaveBeenLastCalledWith(2);
    expect(get).toHaveBeenCalledWith(
        "https://cdn.example/4.png",
        undefined,
        expect.objectContaining({
            withToken: false,
            withCredentials: false,
            _skipAuthRecovery: true,
        }),
    );
});
it("rejects unreadable images rather than delivering an incomplete ZIP", async () => {
    get.mockResolvedValueOnce({ size: 10, type: "text/html" });
    await expect(
        imageArchive(
            [{ url: "https://cdn.example/expired.png" }],
            new AbortController().signal,
            vi.fn(),
        ),
    ).rejects.toThrow("Image unavailable");
});
