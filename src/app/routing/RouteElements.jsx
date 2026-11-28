/** Shared route boundaries kept outside router configuration for Fast Refresh. */
import { Suspense } from "react";
import LoadingSpinner from "@shared/ui/feedback/LoadingSpinner";

export const LazyPage = ({ children }) => (
    <Suspense fallback={<LoadingSpinner fullScreen />}>{children}</Suspense>
);
