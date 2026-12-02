import { useEffect, useRef, useState } from "react";
import api from "../api/client";
import { useMarket } from "../context/MarketContext";
import { useTrade } from "../context/TradeContext";
import { fmt, fmtPct, tone } from "../utils/format";

function SearchBox({ existing }) {
  const { addToWatchlist } = useMarket();
  const { notify } = useTrade();
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  // Debounced symbol search
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(async () => {
      try {
        const res = await api.get("/market/search", { params: { q } });
        setResults(res.data.results);
      } catch {
        setResults([]);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [q, open]);

  useEffect(() => {
    const close = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const add = async (symbol) => {
    try {
      await addToWatchlist(symbol);
      notify(`${symbol} added to watchlist`);
      setQ("");
      setOpen(false);
    } catch (e) {
      notify(e.message, "error");
    }
  };

  return (
    <div className="search" ref={boxRef}>
      <input
        type="search"
        placeholder="Search eg: infy, bank, tata"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setOpen(true)}
        aria-label="Search stocks"
      />
      <span className="counts">{existing.length} / 50</span>
      {open && results.length > 0 && (
        <ul className="search-results">
          {results.map((r) => {
            const added = existing.includes(r.symbol);
            return (
              <li key={r.symbol}>
                <div>
                  <strong>{r.symbol}</strong>
                  <small>{r.name} · NSE</small>
                </div>
                <button disabled={added} onClick={() => add(r.symbol)} aria-label={`Add ${r.symbol}`}>
                  {added ? "✓" : "+"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function WatchListItem({ stock }) {
  const { openOrderWindow } = useTrade();
  const { removeFromWatchlist } = useMarket();
  const t = tone(stock.change);
  const prev = useRef(stock.price);
  const [flash, setFlash] = useState("");

  // Brief highlight when the price ticks
  useEffect(() => {
    if (stock.price !== prev.current) {
      setFlash(stock.price > prev.current ? "tick-up" : "tick-down");
      prev.current = stock.price;
      const id = setTimeout(() => setFlash(""), 600);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [stock.price]);

  return (
    <li className="wl-item">
      <div className={`wl-symbol ${t}`} title={stock.name}>{stock.symbol}</div>
      <div className="wl-data">
        <span className="wl-pct">{fmtPct(stock.changePercent)}</span>
        <span className={`wl-arrow ${t}`}>{t === "up" ? "▲" : t === "down" ? "▼" : "•"}</span>
        <span className={`wl-price ${t} ${flash}`}>{fmt(stock.price)}</span>
      </div>
      <div className="wl-actions">
        <button className="act buy" onClick={() => openOrderWindow(stock.symbol, "BUY")} title="Buy (B)">B</button>
        <button className="act sell" onClick={() => openOrderWindow(stock.symbol, "SELL")} title="Sell (S)">S</button>
        <button className="act ghost" onClick={() => removeFromWatchlist(stock.symbol)} title="Remove" aria-label={`Remove ${stock.symbol}`}>✕</button>
      </div>
    </li>
  );
}

export default function WatchList() {
  const { watchlist, loading, error } = useMarket();

  return (
    <aside className="watchlist">
      <SearchBox existing={watchlist.map((w) => w.symbol)} />
      {loading && <p className="muted pad">Loading watchlist…</p>}
      {error && !watchlist.length && <p className="error pad">{error}</p>}
      {!loading && !watchlist.length && !error && (
        <p className="muted pad">Your watchlist is empty. Search above to add stocks.</p>
      )}
      <ul className="wl-list">
        {watchlist.map((s) => (
          <WatchListItem key={s.symbol} stock={s} />
        ))}
      </ul>
    </aside>
  );
}
