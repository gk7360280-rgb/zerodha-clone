import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

/**
 * UI-level trading state: the order window, toast notifications and a
 * `dataVersion` counter that pages watch to re-fetch after a trade.
 */
const TradeContext = createContext(null);

export function TradeProvider({ children }) {
  const [orderWindow, setOrderWindow] = useState(null); // { symbol, side, product? }
  const [toasts, setToasts] = useState([]);
  const [dataVersion, setDataVersion] = useState(0);
  const nextId = useRef(1);

  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const notify = useCallback(
    (message, type = "success") => {
      const id = nextId.current++;
      setToasts((t) => [...t.slice(-3), { id, message, type }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  const value = useMemo(
    () => ({
      orderWindow,
      openOrderWindow: (symbol, side = "BUY", product = "CNC") => setOrderWindow({ symbol, side, product }),
      closeOrderWindow: () => setOrderWindow(null),
      toasts,
      notify,
      dismissToast,
      dataVersion,
      bumpData: () => setDataVersion((v) => v + 1),
    }),
    [orderWindow, toasts, notify, dismissToast, dataVersion]
  );

  return <TradeContext.Provider value={value}>{children}</TradeContext.Provider>;
}

export const useTrade = () => useContext(TradeContext);
