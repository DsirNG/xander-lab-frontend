import { Navigate, useParams, useSearchParams } from "react-router-dom";

const LegacyContentRedirect = ({ view }) => {
    const [searchParams] = useSearchParams();
    const { id } = useParams();
    const next = new URLSearchParams(searchParams);
    if (view) next.set("view", view);
    if (id) next.set("planId", id);
    const query = next.toString();
    return <Navigate to={query ? `/app?${query}` : "/app"} replace />;
};

export default LegacyContentRedirect;
