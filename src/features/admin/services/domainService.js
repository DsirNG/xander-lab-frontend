import { get, post, put, delete as del } from "@api";
export const domainService = {
    providers: (_params, config) => get("/api/admin/domain-providers", undefined, config),
    saveProvider: (draft, config) => draft.id
        ? put(`/api/admin/domain-providers/${draft.id}`, draft, config)
        : post("/api/admin/domain-providers", draft, config),
    removeProvider: (draft, config) => del(`/api/admin/domain-providers/${draft.id}`, undefined, { ...config, data: { revision: draft.revision } }),
    providerPassword: (id, config) => post(`/api/admin/domain-providers/${id}/password`, {}, { ...config, _retry: 0 }),
    list: (_params, config) => get("/api/admin/domains", undefined, config),
    save: (draft, config) => draft.id
        ? put(`/api/admin/domains/${draft.id}`, draft, config)
        : post("/api/admin/domains", draft, config),
    saveBatch: (draft, config) => post("/api/admin/domains/batch", draft, config),
    remove: (draft, config) => del(`/api/admin/domains/${draft.id}`, undefined, { ...config, data: { revision: draft.revision } }),
};
