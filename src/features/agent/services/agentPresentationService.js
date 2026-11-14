import { get, post } from "@api";

const base = "/api/agent/presentations";
export const agentPresentationService = {
    // The chat card and editor own separate polling requests; neither may cancel the other's read.
    get: (id, config) => get(`${base}/${id}`, undefined, { dedupe: false, _silent: true, ...config }),
    action: (id, action, input, config) => post(`${base}/${id}/${action}`, input, { dedupe: false, _silent: true, ...config }),
};
