import { useCallback, useContext } from "react";
import {
    UNSAFE_DataRouterContext,
    useBeforeUnload,
    useBlocker,
} from "react-router-dom";
import { useTranslation } from "react-i18next";
import ConfirmModal from "@shared/ui/overlays/ConfirmModal";

function RouteGuard({ dirty, pending }) {
    const { t } = useTranslation();
    const blocker = useBlocker(dirty || pending);
    return (
        <ConfirmModal
            isOpen={blocker.state === "blocked"}
            title={t("admin.settings.leaveTitle")}
            message={t(
                pending
                    ? "admin.settings.savingHint"
                    : "admin.settings.leaveHint",
            )}
            confirming={pending}
            onClose={() => blocker.reset?.()}
            onConfirm={() => {
                if (!pending) blocker.proceed?.();
            }}
        />
    );
}

export default function SettingsNavigationGuard({ dirty, pending }) {
    const dataRouter = useContext(UNSAFE_DataRouterContext);
    useBeforeUnload(
        useCallback(
            (event) => {
                if (dirty || pending) {
                    event.preventDefault();
                    event.returnValue = "";
                }
            },
            [dirty, pending],
        ),
    );
    return dataRouter ? <RouteGuard dirty={dirty} pending={pending} /> : null;
}
