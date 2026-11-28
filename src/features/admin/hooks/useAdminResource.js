import { useEffect, useRef, useState } from "react";
/** Own each request by parameters and lifetime; cancelled/late responses cannot replace a newer view. */
export function useAdminResource(loader, params) {
    const [state, setState] = useState({
        data: null,
        loading: true,
        error: false,
    });
    const [revision, setRevision] = useState(0);
    const version = useRef(0);
    useEffect(() => {
        const controller = new AbortController();
        const current = ++version.current;
        setState((previous) => ({ ...previous, loading: true, error: false }));
        Promise.resolve()
            .then(() =>
                loader(params, { signal: controller.signal, _silent: true }),
            )
            .then((data) => {
                if (!controller.signal.aborted && current === version.current)
                    setState({
                        data,
                        loading: false,
                        error: false,
                        params,
                        loader,
                    });
            })
            .catch(() => {
                if (!controller.signal.aborted && current === version.current)
                    setState({
                        data: null,
                        loading: false,
                        error: true,
                        params,
                        loader,
                    });
            });
        return () => controller.abort();
    }, [loader, params, revision]);
    const matches = state.params === params && state.loader === loader;
    return {
        data: matches ? state.data : null,
        loading: !matches || state.loading,
        error: matches && state.error,
        reload: () => setRevision((value) => value + 1),
    };
}
