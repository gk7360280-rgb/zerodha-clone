import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Fetches data immediately and then every `interval` ms while the tab is visible.
 * Re-fetches whenever any value in `deps` changes (e.g. after an order is placed).
 */
export default function usePolling(fetcher, interval = 5000, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const load = useCallback(async () => {
    try {
      const result = await fetcherRef.current();
      setData(result);
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    if (!interval) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, interval);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, interval, ...deps]);

  return { data, error, loading, reload: load };
}
