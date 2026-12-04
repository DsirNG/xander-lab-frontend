import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { appRoutes } from "./index";

const renderRoute = (path) => {
    const router = createMemoryRouter(appRoutes, {
        initialEntries: [path],
    });
    return render(
        <HelmetProvider>
            <RouterProvider router={router} />
        </HelmetProvider>,
    );
};

describe("App 404 routes", () => {
    it("renders NotFoundPage on explicit /404 route", async () => {
        renderRoute("/404");
        expect(await screen.findByText("404")).toBeInTheDocument();
        expect(
            screen.getByText(/Page Not Found|页面未找到/),
        ).toBeInTheDocument();
    });

    it("renders NotFoundPage on unknown legacy paths", async () => {
        renderRoute("/studio/legacy-page");
        expect(await screen.findByText("404")).toBeInTheDocument();
        expect(
            screen.getByText("/studio/legacy-page", {
                selector: "div.font-mono",
            }),
        ).toBeInTheDocument();
    });
});

describe("Public legal routes", () => {
    it("renders Privacy Policy on /legal/privacy", async () => {
        renderRoute("/legal/privacy");
        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: /Privacy Policy|隐私政策/,
            }),
        ).toBeInTheDocument();
    });

    it("renders Terms of Service on /legal/terms", async () => {
        renderRoute("/legal/terms");
        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: /Terms of Service|用户协议/,
            }),
        ).toBeInTheDocument();
    });
});
