/** Shared route boundaries kept outside router configuration for Fast Refresh. */
import { Suspense } from "react";
import PageSkeleton from "@shared/ui/feedback/PageSkeleton";

export const LazyPage = ({ children, variant = "default" }) => (
    <Suspense fallback={<PageSkeleton variant={variant} />}>
        {children}
    </Suspense>
);
