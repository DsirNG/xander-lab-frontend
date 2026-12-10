import {
    agentConversationService,
    normalizeAgentConversationPage,
    parseToolPayload,
} from "./services/agentConversationService";
export { parseToolPayload };
export {
    getCachedAgentConfig,
    prefetchAgentConfig,
    resetAgentConfigCache,
} from "./services/agentConfigCache";

/** Workspace capability: read backend-controlled agent feature flags. */
export const getAgentConfig = (config) =>
    agentConversationService.getConfig(config);

/** Workspace dashboard capability: read the user's recent conversations. */
export const listAgentConversations = async (config) => {
    const response = await agentConversationService.list(config);
    return normalizeAgentConversationPage(response).items;
};
export const uploadAgentAttachment = (file, onProgress, config) =>
    agentConversationService.uploadAttachment(file, onProgress, config);

/** Returns a normalized conversation page, including pagination metadata. */
export const listAgentConversationPage = async (config) =>
    normalizeAgentConversationPage(await agentConversationService.list(config));
