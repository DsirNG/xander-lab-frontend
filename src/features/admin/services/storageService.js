import { get, put, post, delete as del } from "@api";

const root = "/api/admin/storage";
export const storageService = {
    list: (resource, params, config) => get(root + "/" + resource, params, config),
    save: (resource, id, payload, config) => put(root + "/" + resource + "/" + encodeURIComponent(id), payload, config),
    test: (id, config) => post(root + "/spaces/" + encodeURIComponent(id) + "/test", {}, config),
    download: (id, config) => post(root + "/files/" + encodeURIComponent(id) + "/download", {}, config),
    remove: (id, config) => del(root + "/files/" + encodeURIComponent(id), undefined, config),
    reconcile: (id, config) => post(root + "/files/" + encodeURIComponent(id) + "/reconcile", {}, config),
    createDirectory: (space, prefix, config) => put(root + "/spaces/" + encodeURIComponent(space) + "/directories", { prefix }, config),
    removeDirectory: (space, prefix, config) => del(root + "/spaces/" + encodeURIComponent(space) + "/directories", { prefix }, config),
};
