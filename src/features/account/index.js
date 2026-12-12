import { lazy } from "react";
export const MiniSubscriptionPanel = lazy(() => import("./components/MiniSubscriptionPanel"));
export const MiniOrdersPanel = lazy(() => import("./components/MiniOrdersPanel"));
/** Public capabilities exposed by the account feature. */
export { formatPoints, getPointsOverview } from "./capabilities";
export { default as AlipaySubscriptionPanel } from "./components/AlipaySubscriptionPanel";
