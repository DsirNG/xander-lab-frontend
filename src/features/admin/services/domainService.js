import { get, post, put, delete as del } from "@api";
export const domainService = {
    list: (_params, config) => get("/api/admin/domains", undefined, config),
    save: (draft, config) => draft.id
        ? put(`/api/admin/domains/${draft.id}`, draft, config)
        : post("/api/admin/domains", draft, config),
    remove: (draft, config) => del(`/api/admin/domains/${draft.id}`, undefined, { ...config, data: { revision: draft.revision } }),
};
