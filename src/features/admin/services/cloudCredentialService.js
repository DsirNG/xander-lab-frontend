import { get, put, post, delete as del } from "@api";
const root = "/api/admin/cloud-credentials";
export const cloudCredentialService = {
    list: (_params, config) => get(root, undefined, config),
    save: (id, payload, config) => put(`${root}/${encodeURIComponent(id)}`, payload, config),
    remove: (row, config) => del(`${root}/${encodeURIComponent(row.id)}`, { revision: row.revision }, config),
    bindPhone: (credential_id, revision, config) => put(`${root}/phone-binding`, { credential_id, revision }, config),
    importSpaces: (config) => post(`${root}/import-spaces`, {}, config),
    importPhone: (config) => post(`${root}/import-phone`, {}, { ...config, _retry: 0 }),
};
