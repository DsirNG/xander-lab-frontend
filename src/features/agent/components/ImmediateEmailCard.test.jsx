import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import AgentResultCard from "./AgentResultCard";
import zh from "@/locales/zh";
import en from "@/locales/en";

async function show(language, tool, result) {
    const i18n = createInstance();
    await i18n.use(initReactI18next).init({
        lng: language, resources: { zh: { translation: zh }, en: { translation: en } },
        interpolation: { escapeValue: false },
    });
    render(<I18nextProvider i18n={i18n}><MemoryRouter>
        <AgentResultCard tool={tool} result={result} />
    </MemoryRouter></I18nextProvider>);
}
describe("email status cards", () => {
    it.each(["zh", "en"])("labels old reminders as query results in %s", async language => {
        await show(language, "query_email_reminders", {
            reminders: [{ id: 1, subject: "记得下班", status: "SENT", scheduledAt: "2026-07-24T10:30:00Z" }],
        });
        expect(screen.getByText(language === "zh" ? "查询完成" : "Query completed")).toBeInTheDocument();
        expect(screen.getByText(language === "zh"
            ? "历史提醒查询结果，不代表本次邮件已发送。"
            : "Historical reminder results do not confirm that this email was sent.")).toBeInTheDocument();
        expect(screen.queryByText(language === "zh" ? "已完成" : "Completed")).not.toBeInTheDocument();
    });
    it.each(["zh", "en"])("renders this email as provider-accepted, without claiming inbox delivery in %s", async language => {
        await show(language, "send_email", {
            data: { ok: true, deliveryStatus: "ACCEPTED",
                email: { id: 2, recipientEmail: "owner@example.test", subject: "问候", message: "你在干嘛", status: "SENT" } },
        });
        expect(screen.getByText("你在干嘛")).toBeInTheDocument();
        expect(screen.getAllByText(language === "zh" ? "邮件服务已接受" : "Accepted by mail service")).toHaveLength(2);
        expect(screen.getByText(language === "zh" ? "即时邮件" : "Immediate email")).toBeInTheDocument();
        expect(screen.queryByText("记得下班")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /暂停提醒|Pause reminder|恢复提醒|Resume reminder/ })).not.toBeInTheDocument();
        expect(screen.queryByText(/agentCards\./)).not.toBeInTheDocument();
    });
    it("renders uncertainty without a success badge", async () => {
        await show("en", "send_email", {
            ok: false, deliveryStatus: "UNKNOWN", error: "Provider response unconfirmed",
            email: { id: 2, message: "你在干嘛", status: "FAILED" },
        });
        expect(screen.getByText("Sending outcome unconfirmed")).toBeInTheDocument();
        expect(screen.getByRole("alert")).toHaveTextContent("Provider response unconfirmed");
        expect(screen.queryByText("Completed")).not.toBeInTheDocument();
        expect(screen.queryByText("Accepted by mail service")).not.toBeInTheDocument();
    });
});
