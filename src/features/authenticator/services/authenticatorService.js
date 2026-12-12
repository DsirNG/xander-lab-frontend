import { get, post, put, delete as del } from "@api";

export const authenticatorService = {
    list: (config) => get("/api/authenticator/accounts", undefined, config),
    create: (payload, config) =>
        post("/api/authenticator/accounts", payload, config),
    importBatch: (items, config) =>
        post("/api/authenticator/accounts/import", { items }, config),
    update: (id, payload, config) =>
        put(
            `/api/authenticator/accounts/${encodeURIComponent(id)}`,
            payload,
            config,
        ),
    remove: (id, config) =>
        del(
            `/api/authenticator/accounts/${encodeURIComponent(id)}`,
            undefined,
            config,
        ),
    exportSecret: (id, config) =>
        post(
            `/api/authenticator/accounts/${encodeURIComponent(id)}/export`,
            {},
            { ...config, _retry: 0 },
        ),
};
