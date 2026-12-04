import { MemoryRouter } from "react-router-dom";
import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { afterEach, expect, it, vi } from "vitest";
import en from "@/locales/en";
import zh from "@/locales/zh";
import { adminService } from "../services/adminService";
import ServiceRegistryPanel from "./ServiceRegistryPanel";

const row = {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Converter",
    environment: "production",
    owner: "Ops",
    description: "Documents",
    healthUrl: "https://health.example.com/healthz",
    intervalSeconds: 60,
    failureThreshold: 3,
    lifecycle: "active",
    revision: 1,
    status: "ready",
    lastCheckedAt: "2026-12-02T00:00:00Z",
    lastSuccessAt: "2026-12-02T00:00:00Z",
    latencyMs: 12,
    httpStatus: 200,
    reason: "ok",
};

async function mount(props = {}) {
    const i18n = createInstance();
    await i18n
        .use(initReactI18next)
        .init({
            lng: "en",
            resources: { en: { translation: en }, zh: { translation: zh } },
            interpolation: { escapeValue: false },
        });
    render(
        <I18nextProvider i18n={i18n}>
            <MemoryRouter><ServiceRegistryPanel {...props} /></MemoryRouter>
        </I18nextProvider>,
    );
    await screen.findByText(en.admin.serviceRegistry.title);
    return i18n;
}
afterEach(() => vi.restoreAllMocks());

it("registers a service once during duplicate submits and keeps the drawer locked while saving", async () => {
    vi.spyOn(adminService, "getServiceRegistry").mockResolvedValue({
        services: [],
        allowedHosts: ["health.example.com"],
    });
    let resolve;
    const create = vi.spyOn(adminService, "registerService").mockImplementation(
        () =>
            new Promise((done) => {
                resolve = done;
            }),
    );
    const changed = vi.fn();
    await mount({ onChanged: changed });
    fireEvent.click(
        screen.getByRole("button", { name: en.admin.serviceRegistry.register }),
    );
    for (const field of [
        "name",
        "environment",
        "owner",
        "healthUrl",
        "description",
    ])
        fireEvent.change(
            screen.getByRole("textbox", {
                name: en.admin.serviceRegistry[field],
            }),
            { target: { value: row[field] } },
        );
    const form = screen
        .getByLabelText(en.admin.serviceRegistry.name)
        .closest("form");
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0]).toMatchObject({
        name: "Converter",
        environment: "production",
        intervalSeconds: 60,
        failureThreshold: 3,
    });
    expect(
        screen.getByRole("button", { name: en.common.cancel }),
    ).toBeDisabled();
    resolve(row);
    await waitFor(() =>
        expect(
            screen.queryByLabelText(en.admin.serviceRegistry.name),
        ).not.toBeInTheDocument(),
    );
    expect(changed).toHaveBeenCalledTimes(1);
});

it("preserves an edit after failure, shows probe history and unregisters with the captured revision", async () => {
    vi.spyOn(adminService, "getServiceRegistry").mockResolvedValue({
        services: [row],
        allowedHosts: ["health.example.com"],
    });
    const update = vi
        .spyOn(adminService, "updateRegisteredService")
        .mockRejectedValue({
            response: { data: { message: "Revision conflict" } },
        });
    const remove = vi
        .spyOn(adminService, "removeRegisteredService")
        .mockResolvedValue("removed");
    const history = vi
        .spyOn(adminService, "getServiceProbeHistory")
        .mockResolvedValue({
            records: [
                {
                    checkedAt: row.lastCheckedAt,
                    success: false,
                    httpStatus: 503,
                    latencyMs: 10,
                    reason: "http_error",
                },
            ],
        });
    await mount();
    expect(screen.getByText("Converter")).toBeInTheDocument();
    fireEvent.click(
        screen.getByRole("button", { name: en.admin.serviceRegistry.edit }),
    );
    fireEvent.change(screen.getByLabelText(en.admin.serviceRegistry.owner), {
        target: { value: "New owner" },
    });
    fireEvent.submit(
        screen.getByLabelText(en.admin.serviceRegistry.name).closest("form"),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
        "Revision conflict",
    );
    expect(screen.getByLabelText(en.admin.serviceRegistry.owner)).toHaveValue(
        "New owner",
    );
    expect(update.mock.calls[0][1].revision).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: en.common.cancel }));
    fireEvent.click(
        screen.getByRole("button", { name: en.admin.serviceRegistry.history }),
    );
    expect(
        await screen.findByText(en.admin.serviceRegistry.reasons.http_error),
    ).toBeInTheDocument();
    expect(history.mock.calls[0][0]).toBe(row.id);
    fireEvent.click(screen.getByRole("button", { name: en.common.close }));
    fireEvent.click(
        screen.getByRole("button", { name: en.admin.serviceRegistry.remove }),
    );
    fireEvent.click(screen.getByRole("button", { name: en.common.confirm }));
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
    expect(remove.mock.calls[0].slice(0, 2)).toEqual([row.id, row.revision]);
});

it("filters by environment and health and translates states without remounting", async () => {
    vi.spyOn(adminService, "getServiceRegistry").mockResolvedValue({
        services: [
            row,
            {
                ...row,
                id: "two",
                name: "Preview",
                environment: "staging",
                status: "offline",
            },
        ],
        allowedHosts: ["health.example.com"],
    });
    const i18n = await mount();
    fireEvent.click(
        screen.getByRole("combobox", {
            name: en.admin.serviceRegistry.environment,
        }),
    );
    fireEvent.click(screen.getByRole("option", { name: "staging" }));
    expect(screen.queryByText("Converter")).not.toBeInTheDocument();
    expect(screen.getByText("Preview")).toBeInTheDocument();
    fireEvent.click(
        screen.getByRole("combobox", { name: en.admin.serviceRegistry.status }),
    );
    fireEvent.click(
        screen.getByRole("option", {
            name: en.admin.serviceRegistry.statuses.ready,
        }),
    );
    expect(
        screen.getByText(en.admin.serviceRegistry.empty),
    ).toBeInTheDocument();
    await i18n.changeLanguage("zh");
    expect(
        await screen.findByText(zh.admin.serviceRegistry.empty),
    ).toBeInTheDocument();
});

it("disables registration until allowed hosts are configured and recovers a failed load", async () => {
    const get = vi
        .spyOn(adminService, "getServiceRegistry")
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValue({ services: [], allowedHosts: [] });
    await mount();
    expect(
        screen.getByRole("button", { name: en.admin.serviceRegistry.register }),
    ).toBeDisabled();
    const error = screen.getByText(en.admin.serviceRegistry.loadFailed);
    fireEvent.click(
        within(error.parentElement).getByRole("button", {
            name: en.admin.serviceRegistry.refresh,
        }),
    );
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(
        await screen.findByText(en.admin.serviceRegistry.notConfigured),
    ).toBeInTheDocument();
});

it("links to Core configuration and omits pagination for an empty registry", async () => {
    vi.spyOn(adminService, "getServiceRegistry").mockResolvedValue({ services: [], allowedHosts: [] });
    await mount();
    expect(await screen.findByRole("link", { name: en.admin.serviceRegistry.configureHosts })).toHaveAttribute("href", "/admin/services?view=config&owner=core");
    expect(document.body.textContent).not.toContain("NaN");
    expect(screen.getAllByRole("combobox")).toHaveLength(2);
});
