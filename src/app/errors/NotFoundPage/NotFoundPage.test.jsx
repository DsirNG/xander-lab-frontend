import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import NotFoundPage from "./index.jsx";

const LocationProbe = () => {
    const location = useLocation();
    return <div data-testid="location">{location.pathname}</div>;
};

const renderPage = (initialEntries = ["/missing"], initialIndex = 0) =>
    render(
        <MemoryRouter
            initialEntries={initialEntries}
            initialIndex={initialIndex}
        >
            <NotFoundPage />
            <LocationProbe />
        </MemoryRouter>,
    );

const setHistoryState = (value) => {
    Object.defineProperty(window.history, "state", {
        configurable: true,
        writable: true,
        value,
    });
};

describe("NotFoundPage", () => {
    afterEach(() => {
        setHistoryState(undefined);
    });

    it("renders the 404 status, copy, and unknown path", () => {
        renderPage(["/legacy/removed"]);
        expect(screen.getByText("404")).toBeInTheDocument();
        expect(screen.getByText("页面未找到")).toBeInTheDocument();
        expect(
            screen.getByText(/您访问的页面不存在或已被移动/),
        ).toBeInTheDocument();
        expect(
            screen.getByText("/legacy/removed", { selector: "div.font-mono" }),
        ).toBeInTheDocument();
    });

    it("hides the path badge on the explicit /404 route", () => {
        renderPage(["/404"]);
        expect(screen.getByText("404")).toBeInTheDocument();
        expect(
            screen.queryByText("/404", { selector: "div.font-mono" }),
        ).not.toBeInTheDocument();
    });

    it("navigates back to the workspace home (/app)", () => {
        renderPage(["/unknown"]);
        const homeBtn = screen.getByRole("button", { name: "返回首页" });
        fireEvent.click(homeBtn);
        expect(screen.getByTestId("location")).toHaveTextContent("/app");
    });

    it("goes back in history via the back button when there is history", () => {
        setHistoryState({ idx: 2 });
        renderPage(["/app", "/unknown"], 1);
        fireEvent.click(screen.getByRole("button", { name: "返回" }));
        expect(screen.getByTestId("location")).toHaveTextContent("/app");
    });

    it("falls back to /app when there is no history", () => {
        setHistoryState({ idx: 0 });
        renderPage(["/unknown"]);
        fireEvent.click(screen.getByRole("button", { name: "返回" }));
        expect(screen.getByTestId("location")).toHaveTextContent("/app");
    });
});
