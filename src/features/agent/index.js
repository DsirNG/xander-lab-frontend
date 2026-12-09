import { lazy } from "react";
/**
 * Public capabilities exposed by the agent feature.
 *
 * Message renderers, parsing helpers, internal hooks and the composer are
 * feature-internal. Cross-feature consumers should depend only on these
 * explicitly supported capabilities.
 */
export { default as AdminMcpServersPanel } from "./components/AdminMcpServersPanel";
export { getAgentConfig, listAgentConversations } from "./capabilities";
export { useAgentConversation } from "./hooks/useAgentConversation";
export { agentConversationService } from "./services/agentConversationService";
export { agentPluginService } from "./services/agentPluginService";

export { listAgentConversationPage } from "./capabilities";
export const AgentImagesPage = lazy(() => import("./pages/AgentImagesPage"));
