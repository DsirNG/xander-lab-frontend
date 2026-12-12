import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { afterEach, expect, it, vi } from "vitest";
import en from "@/locales/en";
import { adminService } from "../services/adminService";
import AdminBusinessSettingsPage from "./AdminBusinessSettingsPage";
import AdminRuntimeSettingsPage from "./AdminRuntimeSettingsPage";

const policy = {
    enabled: true,
    encryptionReady: true,
    revision: 4,
    fields: [
        {
            key: "BILLING_GRANT_REGISTER",
            type: "integer",
            value: "7500",
            source: "admin",
            min: 0,
            max: 1000000000,
        },
    ],
};
async function mount(path = "/admin/billing-rules") {
    const i18n = createInstance();
    await i18n
        .use(initReactI18next)
        .init({
            lng: "en",
            resources: { en: { translation: en } },
            interpolation: { escapeValue: false },
        });
    const router = createMemoryRouter(
        [
            {
                path: "/admin/billing-rules",
                element: <AdminBusinessSettingsPage page="billing-rules" />,
            },
            {
                path: "/admin/runtime-settings",
                element: <AdminRuntimeSettingsPage />,
            },
            { path: "/admin/services", element: <div>services target</div> },
            {
                path: "/admin/storage-compatibility",
                element: <div>storage target</div>,
            },
            { path: "/done", element: <div>destination</div> },
        ],
        { initialEntries: [path] },
    );
    render(
        <I18nextProvider i18n={i18n}>
            <RouterProvider router={router} />
        </I18nextProvider>,
    );
    return router;
}
afterEach(() => vi.restoreAllMocks());

it("edits registration awards through the billing domain and preserves drafts on failed saves", async () => {
    const get = vi
        .spyOn(adminService, "getServiceSettings")
        .mockResolvedValue(policy);
    const save = vi
        .spyOn(adminService, "saveServiceSettings")
        .mockRejectedValue({ response: { status: 409 } });
    await mount();
    const input = await screen.findByLabelText(
        en.admin.runtimeFields.BILLING_GRANT_REGISTER,
    );
    expect(input).toHaveValue(7500);
    expect(get.mock.calls[0][0]).toEqual({ owner: "core", section: "billing" });
    fireEvent.change(input, { target: { value: "9000" } });
    fireEvent.click(
        screen.getByRole("button", { name: en.admin.runtime.save }),
    );
    await screen.findByText(en.admin.runtime.conflict);
    expect(input).toHaveValue(9000);
    expect(save.mock.calls[0].slice(0, 3)).toEqual([
        "core",
        "billing",
        { revision: 4, values: { BILLING_GRANT_REGISTER: "9000" }, reset: [] },
    ]);
});

it("blocks route navigation with a dirty draft, allows cancellation, and discards only after confirmation", async () => {
    vi.spyOn(adminService, "getServiceSettings").mockResolvedValue(policy);
    const router = await mount();
    fireEvent.change(
        await screen.findByLabelText(
            en.admin.runtimeFields.BILLING_GRANT_REGISTER,
        ),
        { target: { value: "9000" } },
    );
    await act(() => router.navigate("/done"));
    await screen.findByText(en.admin.settings.leaveTitle);
    fireEvent.click(screen.getByRole("button", { name: en.common.cancel }));
    expect(router.state.location.pathname).toBe("/admin/billing-rules");
    expect(
        screen.getByLabelText(en.admin.runtimeFields.BILLING_GRANT_REGISTER),
    ).toHaveValue(9000);
    await act(() => router.navigate("/done"));
    fireEvent.click(screen.getByRole("button", { name: en.common.confirm }));
    await screen.findByText("destination");
});

it("keeps navigation blocked while a save is pending", async () => {
    vi.spyOn(adminService, "getServiceSettings").mockResolvedValue(policy);
    let finish;
    vi.spyOn(adminService, "saveServiceSettings").mockImplementation(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    const router = await mount();
    fireEvent.change(
        await screen.findByLabelText(
            en.admin.runtimeFields.BILLING_GRANT_REGISTER,
        ),
        { target: { value: "9000" } },
    );
    fireEvent.click(
        screen.getByRole("button", { name: en.admin.runtime.save }),
    );
    await act(() => router.navigate("/done"));
    await screen.findByText(en.admin.settings.savingHint);
    expect(
        screen.getByRole("button", { name: en.common.confirm }),
    ).toBeDisabled();
    expect(router.state.location.pathname).toBe("/admin/billing-rules");
    await act(() => finish(policy));
    await waitFor(() =>
        expect(
            screen.getByRole("button", { name: en.common.confirm }),
        ).toBeEnabled(),
    );
});

it("redirects old service and shared bookmarks to the inline configuration center", async () => {
    const router = await mount("/admin/runtime-settings?owner=agent");
    await screen.findByText("services target");
    expect(router.state.location.search).toBe("?view=config&owner=agent");
    await act(() => router.navigate("/admin/runtime-settings?owner=shared"));
    await screen.findByText("services target");
    expect(router.state.location.pathname).toBe("/admin/services");
    expect(router.state.location.search).toBe("?view=config&owner=shared");
});


it("unconfigured switches offer only explicit enabled or disabled values", async () => {
    vi.spyOn(adminService, "getServiceSettings").mockResolvedValue({ ...policy, fields: [
        { key: "BILLING_ENABLED", type: "boolean", value: "false", source: "unconfigured", configured: false },
    ] });
    await mount();
    const control = await screen.findByRole("combobox");
    expect(control).toHaveTextContent(en.admin.runtime.off);
    fireEvent.click(control);
    expect(screen.getAllByRole("option").map(option => option.textContent)).toEqual([en.admin.runtime.on, en.admin.runtime.off]);
    expect(screen.queryByText("Use application default")).not.toBeInTheDocument();
});
