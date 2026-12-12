import React, { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import ProviderModelsEditor from "./ProviderModelsEditor";
import { adminService } from "../services/adminService";

vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock("../services/adminService", () => ({ adminService: { testProvider: vi.fn() } }));

function Harness({ initial = [] }) {
    const [models, setModels] = useState(initial);
    return (
        <div>
            <ProviderModelsEditor
                payload={{ baseUrl: "https://apilio.dsircity.top/v1", apiKey: "k" }}
                models={models}
                onChange={setModels}
            />
            <output data-testid="selected">{models.join(",")}</output>
        </div>
    );
}

beforeEach(() => vi.clearAllMocks());

it("selects and deselects filtered discovered models without dropping unrelated selections", async () => {
    adminService.testProvider.mockResolvedValue({
        ok: true,
        reason: "success",
        latencyMs: 10,
        models: ["gpt-5.6-sol", "gpt-5.6-luna", "claude-sonnet-4"],
    });
    render(<Harness initial={["custom-model"]} />);
    fireEvent.click(screen.getByRole("button", { name: "admin.providers.fetchModels" }));
    await waitFor(() => expect(screen.getByLabelText("admin.providers.selectAllModels")).toBeInTheDocument());

    // Filter to gpt-5.6 only and select all matching
    fireEvent.change(screen.getByLabelText("admin.providers.searchModels"), { target: { value: "gpt-5.6" } });
    fireEvent.click(screen.getByLabelText("admin.providers.selectAllModels"));
    expect(screen.getByTestId("selected")).toHaveTextContent("custom-model,gpt-5.6-sol,gpt-5.6-luna");
    expect(screen.getByLabelText("admin.providers.selectAllModels")).toBeChecked();

    // Unchecking removes only the filtered models and preserves custom-model
    fireEvent.click(screen.getByLabelText("admin.providers.selectAllModels"));
    expect(screen.getByTestId("selected")).toHaveTextContent("custom-model");
    expect(screen.getByLabelText("admin.providers.selectAllModels")).not.toBeChecked();
});

it("caps select-all at 200 models and still allows deselecting when capped", async () => {
    const many = Array.from({ length: 210 }, (_, index) => `model-${index + 1}`);
    adminService.testProvider.mockResolvedValue({
        ok: true,
        reason: "success",
        latencyMs: 10,
        models: many,
    });
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "admin.providers.fetchModels" }));
    await waitFor(() => expect(screen.getByLabelText("admin.providers.selectAllModels")).toBeInTheDocument());

    fireEvent.click(screen.getByLabelText("admin.providers.selectAllModels"));
    expect(screen.getByTestId("selected").textContent.split(",")).toHaveLength(200);

    // Clicking again while capped clears the filtered models instead of getting stuck
    fireEvent.click(screen.getByLabelText("admin.providers.selectAllModels"));
    expect(screen.getByTestId("selected").textContent).toBe("");
});
