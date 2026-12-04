import React from "react";

export const WorkspaceAuthenticatorPage = React.lazy(
    () => import("./pages/WorkspaceAuthenticatorPage"),
);

export { authenticatorService } from "./services/authenticatorService";
