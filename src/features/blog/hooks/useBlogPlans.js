import { useCallback, useEffect, useRef, useState } from "react";
import { blogPlanService } from "../services/blogPlanService";

const INFINITE_PAGE_SIZE = 12;

const useBlogPlans = ({ loadMode = "pagination" } = {}) => {
    const [plans, setPlans] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const requestRef = useRef(null);
    const sequenceRef = useRef(0);

    const effectivePageSize =
        loadMode === "infinite" ? INFINITE_PAGE_SIZE : pageSize;

    const loadPlans = useCallback(async () => {
        requestRef.current?.abort();
        const controller = new AbortController();
        requestRef.current = controller;
        const sequence = ++sequenceRef.current;
        const append = loadMode === "infinite" && page > 1;
        if (append) {
            setLoadingMore(true);
        } else {
            setLoading(true);
        }
        setLoadError(false);
        try {
            const data = await blogPlanService.listPlans(
                { page, size: effectivePageSize },
                { signal: controller.signal },
            );
            if (controller.signal.aborted || sequence !== sequenceRef.current)
                return;
            const incoming = data?.records || [];
            setPlans((prev) => {
                if (!append) return incoming;
                const seen = new Set(prev.map((item) => item.id));
                return [
                    ...prev,
                    ...incoming.filter((item) => !seen.has(item.id)),
                ];
            });
            setTotal(Number(data?.total) || 0);
        } catch {
            if (controller.signal.aborted || sequence !== sequenceRef.current)
                return;
            if (!append) {
                setPlans([]);
                setTotal(0);
            }
            setLoadError(true);
        } finally {
            if (!controller.signal.aborted && sequence === sequenceRef.current) {
                setLoading(false);
                setLoadingMore(false);
            }
        }
    }, [effectivePageSize, loadMode, page]);

    useEffect(() => {
        loadPlans();
        return () => requestRef.current?.abort();
    }, [loadPlans]);

    const hasMore = loadMode === "infinite" && plans.length < total;
    const loadMore = useCallback(() => {
        if (loading || loadingMore || !hasMore) return;
        setPage((current) => current + 1);
    }, [hasMore, loading, loadingMore]);

    const reloadFromStart = useCallback(async () => {
        if (loadMode === "infinite" && page !== 1) {
            setPage(1);
            return;
        }
        await loadPlans();
    }, [loadMode, loadPlans, page]);

    return {
        plans,
        total,
        loading,
        loadingMore,
        hasMore,
        loadError,
        page,
        pageSize,
        setPage,
        setPageSize,
        loadPlans,
        loadMore,
        reloadFromStart,
    };
};

export default useBlogPlans;
