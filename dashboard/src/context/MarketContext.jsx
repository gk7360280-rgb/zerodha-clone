import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from "react";
import api from "../api/client";

/**
 * Central store for live market data: watchlist quotes, indices and market status.
 * Polled every few seconds and shared by the watchlist, top bar and order window.
 */
const MarketContext = createContext(null);
const POLL_MS = 3000;

const initialState = { watchlist: [], indices: [], status: null, loading: true, error: null };

function reducer(state, action) {
  switch (action.type) {
    case "OVERVIEW":
      return { ...state, indices: action.indices, status: action.status };
    case "WATCHLIST":
      return { ...state, watchlist: action.items, loading: false, error: null };
    case "REMOVE":
      return { ...state, watchlist: state.watchlist.filter((q) => q.symbol !== action.symbol) };
    case "ERROR":
      return { ...state, loading: false, error: action.error };
    default:
      return state;
  }
}

export function MarketProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const refresh = useCallback(async () => {
    try {
      const [overview, wl] = await Promise.all([api.get("/market/overview"), api.get("/watchlist")]);
      dispatch({ type: "OVERVIEW", indices: overview.data.indices, status: overview.data.status });
      dispatch({ type: "WATCHLIST", items: wl.data.items });
    } catch (e) {
      dispatch({ type: "ERROR", error: e.message });
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const addToWatchlist = useCallback(async (symbol) => {
    const res = await api.post("/watchlist", { symbol });
    dispatch({ type: "WATCHLIST", items: res.data.items });
  }, []);

  const removeFromWatchlist = useCallback(async (symbol) => {
    dispatch({ type: "REMOVE", symbol });
    await api.delete(`/watchlist/${symbol}`);
  }, []);

  const value = useMemo(
    () => ({ ...state, refresh, addToWatchlist, removeFromWatchlist }),
    [state, refresh, addToWatchlist, removeFromWatchlist]
  );

  return <MarketContext.Provider value={value}>{children}</MarketContext.Provider>;
}

export const useMarket = () => useContext(MarketContext);
