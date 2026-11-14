import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import i18n, { i18nReady } from "@/locales";
import RenameConversationModal from "./RenameConversationModal";

it("keeps the draft after a failed save and prevents duplicate submits and closing during save", async () => {
    await i18nReady;
    await i18n.changeLanguage("zh");
    let reject;
    const save = vi.fn(() => new Promise((_, fail) => { reject = fail; }));
    const close = vi.fn();
    render(<RenameConversationModal session={{ id: 7, title: "Old" }} onSave={save} onClose={close} />);
    const input = screen.getByLabelText("对话标题");
    fireEvent.change(input, { target: { value: "  New title  " } });
    const form = input.closest("form");
    fireEvent.submit(form);
    fireEvent.submit(form);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(7, "New title");
    expect(close).not.toHaveBeenCalled();
    await act(async () => reject(new Error("failed")));
    expect(await screen.findByRole("alert")).toHaveTextContent("重命名失败，请重试");
    expect(input).toHaveValue("  New title  ");
    save.mockResolvedValueOnce({ id: 7, title: "New title" });
    fireEvent.submit(form);
    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
});
