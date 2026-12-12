import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { toastMock, setSearchParamsMock, routeState } = vi.hoisted(() => ({
    setSearchParamsMock: vi.fn(),
    routeState: { search: "" },
    toastMock: { warning: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

const hookState = { current: {} };

vi.mock("react-router-dom", () => ({
    useNavigate: () => vi.fn(),
    useParams: () => ({ conversationId: "1" }),
    useSearchParams: () => [
        new URLSearchParams(routeState.search),
        setSearchParamsMock,
    ],
    useOutletContext: () => hookState.current,
}));

vi.mock("@shared/hooks/useToast", () => ({ useToast: () => toastMock }));
vi.mock("@shared/hooks/useIsMobile", () => ({ default: () => false }));

vi.mock("@features/auth", () => ({
    useAuthSession: () => ({
        userInfo: { nickname: "tester" },
        sessionStatus: "authenticated",
    }),
}));

// 附件上传是这条用例唯一要打桩的服务调用；parseToolPayload 要保留真实现，
// agentTrace 归并消息时依赖它。
vi.mock("../services/agentConversationService", async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        agentConversationService: {
            uploadAttachment: vi.fn(async (file) => ({
                url: `https://cdn.example.com/${file.name}`,
                name: file.name,
                contentType: file.type || "text/plain",
            })),
        },
    };
});

// ./AgentChat 被整页导入（借它的 QuizMessage / PlanCard 等），顺带拖进这些依赖。
vi.mock("@/features/agent/components/AgentSessionList", () => ({
    default: () => null,
}));
vi.mock("@features/profile", () => ({
    ProfileModal: () => null,
}));
vi.mock("../components/WorkspaceAgentSidebar", () => ({ default: () => null }));

import WorkspaceAgentChat from "./WorkspaceAgentChat";

// jsdom 没实现 scrollIntoView，对话区"滚到底部"的 effect 会踩到它。
Element.prototype.scrollIntoView = vi.fn();

const QUIZ = {
    type: "quiz",
    id: "quiz-1",
    title: "JavaScript",
    questions: [
        {
            id: "q1",
            prompt: "Which value is truthy?",
            options: ["false", "true"],
        },
    ],
};

const quizMessage = {
    id: 11,
    role: "assistant",
    kind: "quiz",
    content: JSON.stringify(QUIZ),
};

const baseState = {
    sessions: [],
    conversation: { id: 1, title: "对话", status: "ready" },
    messages: [],
    loading: false,
    creating: false,
    running: false,
    approvals: [],
    decidingApprovalId: null,
    reconnecting: false,
    errorMessage: "",
    liveSteps: [],
    deepThinking: false,
    setDeepThinking: vi.fn(),
    sendMessage: vi.fn(),
    cancelTurn: vi.fn(),
    decideApproval: vi.fn(),
    createConversation: vi.fn(),
    setConversationPinned: vi.fn(),
    reset: vi.fn(),
};

const makeFiles = (count) =>
    Array.from(
        { length: count },
        (_, index) => new File(["x"], `f${index}.txt`, { type: "text/plain" }),
    );

describe("WorkspaceAgentChat message editing", () => {
    const attachment = { name: "dance.m4a", url: "https://cdn.example.com/dance.m4a", contentType: "audio/mp4" };

    beforeEach(() => {
        vi.clearAllMocks();
        hookState.current = {
            ...baseState,
            messages: [{ id: 21, role: "user", content: "Make a score", attachments: [attachment] }],
            errorMessage: "The agent failed this turn",
            sendMessage: vi.fn().mockResolvedValue(true),
            forkConversation: vi.fn().mockResolvedValue(23),
        };
    });

    it("opens an editor after a failed turn and sends edited text with its audio", async () => {
        render(<WorkspaceAgentChat />);
        fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
        const editor = screen.getByRole("textbox", { name: "Edit message" });
        expect(editor).toHaveValue("Make a score");
        expect(editor).toHaveFocus();
        expect(screen.getByText("dance.m4a")).toBeInTheDocument();
        fireEvent.change(editor, { target: { value: "Make a violin score" } });
        fireEvent.keyDown(editor, { key: "Enter", ctrlKey: true });
        await waitFor(() => expect(hookState.current.forkConversation).toHaveBeenCalledWith(21, "Make a violin score", [attachment]));
        expect(hookState.current.sendMessage).not.toHaveBeenCalled();
        expect(screen.queryByRole("textbox", { name: "Edit message" })).not.toBeInTheDocument();
    });

    it("keeps the edit and source when the branch submission is rejected", async () => {
        hookState.current.forkConversation.mockRejectedValueOnce(new Error("402"));
        render(<WorkspaceAgentChat />);
        fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
        const editor = screen.getByRole("textbox", { name: "Edit message" });
        fireEvent.change(editor, { target: { value: "Edited score" } });
        fireEvent.keyDown(editor, { key: "Enter", ctrlKey: true });
        await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith("402"));
        expect(editor).toHaveValue("Edited score");
        expect(hookState.current.sendMessage).not.toHaveBeenCalled();
    });

    it("cancels editing without sending or changing the original message", () => {
        render(<WorkspaceAgentChat />);
        fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
        const editor = screen.getByRole("textbox", { name: "Edit message" });
        fireEvent.change(editor, { target: { value: "Discard this" } });
        fireEvent.keyDown(editor, { key: "Escape" });
        expect(screen.getByText("Make a score")).toBeInTheDocument();
        expect(hookState.current.sendMessage).not.toHaveBeenCalled();
        expect(screen.queryByRole("textbox", { name: "Edit message" })).not.toBeInTheDocument();
    });
});

describe("WorkspaceAgentChat 答题卡提交", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        hookState.current = {
            ...baseState,
            messages: [quizMessage],
            sendMessage: vi.fn().mockResolvedValue(true),
        };
    });

    it("sends the quiz payload without echoing the raw JSON as a user message", () => {
        // 回归：这条入口（/workspace/ai，主入口）漏了 displayUserMessage:false，
        // 提交后 {"type":"submit_quiz",…} 会当成用户消息显示在对话里。
        render(<WorkspaceAgentChat />);

        fireEvent.click(screen.getByRole("button", { name: /true/ }));
        fireEvent.click(
            screen.getByRole("button", {
                name: /Submit all answers|提交全部答案/,
            }),
        );

        expect(hookState.current.sendMessage).toHaveBeenCalledTimes(1);
        expect(hookState.current.sendMessage).toHaveBeenCalledWith(
            JSON.stringify({
                type: "submit_quiz",
                quiz_id: "quiz-1",
                answers: [{ question_id: "q1", answer: "true" }],
            }),
            { displayUserMessage: false },
        );
    });
});

describe("WorkspaceAgentChat 附件数量", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        hookState.current = {
            ...baseState,
            sendMessage: vi.fn().mockResolvedValue(true),
        };
    });

    it("warns when the picked files exceed the remaining slots", async () => {
        // 回归：AgentChat 早有这条提示，这份漏了 —— 一次拖 6 个附件会被静默截成 5 个，
        // 用户以为第 6 个也传上去了。
        const { container } = render(<WorkspaceAgentChat />);

        fireEvent.change(container.querySelector('input[type="file"]'), {
            target: { files: makeFiles(6) },
        });

        await waitFor(() =>
            expect(toastMock.warning).toHaveBeenCalledWith(
                expect.stringMatching(/最多上传 5 个附件|up to 5 attachments/),
            ),
        );
    });

    it("stays quiet when everything fits", async () => {
        const { container } = render(<WorkspaceAgentChat />);

        fireEvent.change(container.querySelector('input[type="file"]'), {
            target: { files: makeFiles(3) },
        });

        await waitFor(() =>
            expect(
                container.querySelectorAll("img, div").length,
            ).toBeGreaterThan(0),
        );
        expect(toastMock.warning).not.toHaveBeenCalled();
    });
});

describe("WorkspaceAgentChat actual workspace outputs", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        routeState.search = "";
        hookState.current = { ...baseState, workspaceResults: [] };
    });

    it("opens the persisted generated task in the conversation route", async () => {
        hookState.current.workspaceResults = [
            {
                id: 91,
                dataContent: JSON.stringify({
                    tool: "blog_generate",
                    result: { ok: true, taskId: 71 },
                }),
            },
        ];
        render(<WorkspaceAgentChat />);
        await waitFor(() => expect(setSearchParamsMock).toHaveBeenCalled());
        expect(setSearchParamsMock.mock.calls[0][0].get("blogTaskId")).toBe(
            "71",
        );
    });

    it("respects an explicitly closed article across refresh", () => {
        routeState.search = "closedTaskId=71&draftPostId=91";
        hookState.current.workspaceResults = [
            {
                id: 91,
                dataContent: JSON.stringify({
                    tool: "blog_generate",
                    result: { ok: true, taskId: 71 },
                }),
            },
        ];
        render(<WorkspaceAgentChat />);
        expect(setSearchParamsMock).not.toHaveBeenCalled();
    });

    it("does not create a work panel from an assistant claim without a service outcome", () => {
        hookState.current.messages = [
            {
                id: 1,
                role: "assistant",
                kind: "answer",
                content: "I created task 71",
            },
        ];
        render(<WorkspaceAgentChat />);
        expect(setSearchParamsMock).not.toHaveBeenCalled();
    });

    it("renders a draggable split divider when a side preview panel is open and resets on double-click", () => {
        window.localStorage.removeItem("dinqor.agent.sidePanelWidthPct");
        hookState.current.messages = [
            {
                id: 31,
                role: "user",
                content: "Check image",
                attachments: [
                    {
                        id: 178,
                        name: "clean.png",
                        url: "https://cdn.example.com/clean.png",
                        contentType: "image/png",
                    },
                ],
            },
        ];
        const { container } = render(<WorkspaceAgentChat />);
        expect(screen.queryByRole("separator")).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "clean.png" }));
        const separator = screen.getByRole("separator");
        expect(separator).toBeInTheDocument();

        const splitRoot = container.firstElementChild;
        vi.spyOn(splitRoot, "getBoundingClientRect").mockReturnValue({
            left: 0,
            right: 1200,
            top: 0,
            bottom: 800,
            width: 1200,
            height: 800,
            x: 0,
            y: 0,
            toJSON: () => {},
        });

        fireEvent.pointerDown(separator, { button: 0, clientX: 600 });
        fireEvent.pointerMove(window, { clientX: 480 });
        fireEvent.pointerUp(window);
        expect(splitRoot.style.getPropertyValue("--agent-side-panel-width")).toBe(
            "60%",
        );

        fireEvent.pointerDown(separator, { button: 0, clientX: 600 });
        fireEvent.pointerMove(window, { clientX: 660 });
        fireEvent.pointerUp(window);
        expect(splitRoot.style.getPropertyValue("--agent-side-panel-width")).toBe(
            "45%",
        );

        fireEvent.doubleClick(separator);
        expect(splitRoot.style.getPropertyValue("--agent-side-panel-width")).toBe(
            "",
        );
    });
});
