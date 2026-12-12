import { Navigate, useSearchParams } from "react-router-dom";

/** Existing bookmarks enter the consolidated service console. */
export default function AdminRuntimeSettingsPage() {
    const [params] = useSearchParams();
    const owner = params.get("owner") || "core";
    if (owner === "shared") return <Navigate replace to="/admin/services?view=config&owner=shared" />;
    return <Navigate replace to={`/admin/services?view=config&owner=${encodeURIComponent(owner)}`} />;
}
