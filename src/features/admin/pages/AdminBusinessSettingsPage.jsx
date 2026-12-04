import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import CustomSelect from "@shared/ui/forms/CustomSelect";
import ServiceSettingsForm from "../components/ServiceSettingsForm";
import { OperationsHeader } from "../components/OperationsUI";
import { SETTINGS_PAGES } from "../utils/settingsSections";

/** Each route exposes one business domain, backed by its existing encrypted values. */
export default function AdminBusinessSettingsPage({ page }) {
    const { t } = useTranslation();
    const [params, setParams] = useSearchParams();
    const [dirty, setDirty] = useState(false);
    const { section, owners } = SETTINGS_PAGES[page];
    const candidate = params.get("owner");
    const owner = owners.includes(candidate) ? candidate : owners[0];
    return (
        <div className="flex h-full min-h-0 flex-col overflow-hidden">
            <OperationsHeader
                title={t(`admin.settings.titles.${section}`)}
                description={t(`admin.settings.hints.${section}`)}
            >
                {owners.length > 1 && (
                    <div className="w-52">
                        <CustomSelect
                            value={owner}
                            disabled={dirty}
                            onChange={(next) => setParams({ owner: next })}
                            aria-label={t("admin.runtime.owner")}
                            options={owners.map((value) => ({
                                value,
                                label: t(`admin.runtime.owners.${value}`),
                            }))}
                        />
                    </div>
                )}
            </OperationsHeader>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                <ServiceSettingsForm
                    key={`${section}:${owner}`}
                    section={section}
                    owner={owner}
                    onDirty={setDirty}
                />
            </div>
        </div>
    );
}
