import { MemoryRouter } from "react-router-dom";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { afterEach, expect, it, vi } from "vitest";
import en from "@/locales/en";
import zh from "@/locales/zh";
import { cloudCredentialService } from "../services/cloudCredentialService";
import AdminCloudCredentialsPage from "./AdminCloudCredentialsPage";
const toastError = vi.hoisted(() => vi.fn());
vi.mock("@shared/hooks/useToast", () => ({ useToast: () => ({ error: toastError }) }));
const row = { id:"ram",name:"Primary RAM",revision:2,is_default:0,provider:"aliyun",usages:[] };
async function mount(records = [row], phoneBinding = {credential_id:"",revision:0}) {
    vi.spyOn(cloudCredentialService,"list").mockResolvedValue({records,phoneBinding});
    const i18n=createInstance();
    await i18n.use(initReactI18next).init({lng:"en",resources:{en:{translation:en},zh:{translation:zh}},interpolation:{escapeValue:false}});
    const view=render(<I18nextProvider i18n={i18n}><MemoryRouter><AdminCloudCredentialsPage /></MemoryRouter></I18nextProvider>);
    await screen.findByRole("button",{name:"Edit"});return {...view,i18n};
}
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it("preserves write-only keys and locks duplicate saves",async()=>{
    let finish;const save=vi.spyOn(cloudCredentialService,"save").mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
    await mount();fireEvent.click(screen.getByRole("button",{name:"Edit"}));
    expect(screen.getByLabelText("AccessKey Secret").value).toBe("");
    expect(document.body.textContent).not.toContain("NaN");
    fireEvent.change(screen.getByLabelText("Name"),{target:{value:"Changed RAM"}});
    const form=document.getElementById("cloud-credential-form");fireEvent.submit(form);fireEvent.submit(form);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0].slice(0,2)).toEqual(["ram",{name:"Changed RAM",is_default:false,revision:2}]);
    await act(async()=>finish());await waitFor(()=>expect(screen.queryByRole("dialog")).toBeNull());
});
it("retains a failed draft and releases its save lock",async()=>{
    const save=vi.spyOn(cloudCredentialService,"save").mockRejectedValue({response:{status:409}});
    await mount();fireEvent.click(screen.getByRole("button",{name:"Edit"}));
    fireEvent.change(screen.getByLabelText("Name"),{target:{value:"Unsaved"}});
    fireEvent.submit(document.getElementById("cloud-credential-form"));
    await waitFor(()=>expect(screen.getByRole("button",{name:"Save"})).not.toBeDisabled());
    expect(screen.getByLabelText("Name").value).toBe("Unsaved");expect(screen.getAllByRole("alert")[0]).toHaveTextContent("Refresh");
    fireEvent.submit(document.getElementById("cloud-credential-form"));await waitFor(()=>expect(save).toHaveBeenCalledTimes(2));
});
it("prevents deleting referenced credentials and imports secrets without reading them into the browser",async()=>{
    const importer=vi.spyOn(cloudCredentialService,"importPhone").mockResolvedValue({id:"phone-import"});
    await mount([{...row,usages:[{kind:"space",id:"bucket",name:"My bucket"}]}]);
    expect(screen.getByRole("button",{name:"Delete"})).toBeDisabled();
    fireEvent.click(screen.getByRole("button",{name:"Import legacy phone credential"}));
    await waitFor(()=>expect(importer).toHaveBeenCalledTimes(1));
    expect(importer.mock.calls[0]).toHaveLength(1);expect(importer.mock.calls[0][0]).toMatchObject({_silent:true});
});
it("binds phone verification with the current binding revision",async()=>{
    const bind=vi.spyOn(cloudCredentialService,"bindPhone").mockResolvedValue({});
    await mount([row],{credential_id:"ram",revision:3});
    fireEvent.click(screen.getByRole("button",{name:"Select credential"}));
    fireEvent.click(screen.getByRole("button",{name:"Save"}));
    await waitFor(()=>expect(bind).toHaveBeenCalledTimes(1));
    expect(bind.mock.calls[0].slice(0,2)).toEqual(["ram",3]);
});
it("preserves drafts on language changes and cancels requests on unmount",async()=>{
    const view=await mount();fireEvent.click(screen.getByRole("button",{name:"Edit"}));
    fireEvent.change(screen.getByLabelText("Name"),{target:{value:"Draft"}});
    await act(async()=>view.i18n.changeLanguage("zh"));expect(screen.getByLabelText("名称").value).toBe("Draft");
    const signal=cloudCredentialService.list.mock.calls[0][1].signal;view.unmount();expect(signal.aborted).toBe(true);
});

it("shows a configuration link and toast when storage is unconfigured", async () => {
    cloudCredentialService.list.mockRestore?.();
    vi.spyOn(cloudCredentialService, "list").mockRejectedValue({ status: 503, message: "Storage service is not configured" });
    const i18n = createInstance();
    await i18n.use(initReactI18next).init({ lng: "en", resources: { en: { translation: en } } });
    render(<I18nextProvider i18n={i18n}><MemoryRouter><AdminCloudCredentialsPage /></MemoryRouter></I18nextProvider>);
    await screen.findByText(en.storage.connectionMissing);
    expect(screen.getByRole("link", { name: en.storage.configureGlobal })).toHaveAttribute("href", "/admin/services?view=config&owner=shared");
    expect(screen.getByRole("link", { name: en.storage.configureAdmin })).toHaveAttribute("href", "/admin/services?view=config&owner=agent");
    expect(toastError).toHaveBeenCalledWith(en.storage.connectionMissing);
});

it("preserves the API reason in the dialog and toast after failed saves", async () => {
    vi.spyOn(cloudCredentialService, "save").mockRejectedValue({ status: 403, message: "Credential access denied" });
    await mount(); fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.submit(document.getElementById("cloud-credential-form"));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Credential access denied"));
    expect(screen.getByRole("dialog")).toHaveTextContent("Credential access denied");
    expect(screen.getByRole("button", { name: "Save" })).not.toBeDisabled();
});
