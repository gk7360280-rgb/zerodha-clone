import { useEffect, useMemo, useState } from "react";
import api from "../api/client";
import { useTrade } from "../context/TradeContext";
import { useMarket } from "../context/MarketContext";
import { fmt, fmtPct, tone } from "../utils/format";

export default function OrderWindow() {
  const { orderWindow, closeOrderWindow, notify, bumpData } = useTrade();
  const { watchlist } = useMarket();
  if (!orderWindow) return null;
  return (
    <OrderForm
      key={`${orderWindow.symbol}-${orderWindow.side}`}
      initial={orderWindow}
      watchQuote={watchlist.find((w) => w.symbol === orderWindow.symbol)}
      onClose={closeOrderWindow}
      notify={notify}
      onDone={bumpData}
    />
  );
}

function OrderForm({ initial, watchQuote, onClose, notify, onDone }) {
  const { symbol } = initial;
  const [side, setSide] = useState(initial.side);
  const [product, setProduct] = useState(initial.product || "CNC");
  const [orderType, setOrderType] = useState("MARKET");
  const [qty, setQty] = useState(1);
  const [price, setPrice] = useState("");
  const [quote, setQuote] = useState(watchQuote || null);
  const [funds, setFunds] = useState(null);
  const [owned, setOwned] = useState({ CNC: 0, MIS: 0 });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Live quote (prefer the shared watchlist feed, otherwise poll)
  useEffect(() => {
    if (watchQuote) {
      setQuote(watchQuote);
      return undefined;
    }
    let alive = true;
    const load = () => api.get(`/market/quote/${symbol}`).then((r) => alive && setQuote(r.data.quote)).catch(() => {});
    load();
    const id = setInterval(load, 3000);
    return () => { alive = false; clearInterval(id); };
  }, [symbol, watchQuote]);

  // Funds + quantities owned, loaded once per window
  useEffect(() => {
    Promise.all([api.get("/funds"), api.get("/holdings"), api.get("/positions")])
      .then(([f, h, p]) => {
        setFunds(f.data);
        setOwned({
          CNC: h.data.holdings.find((x) => x.symbol === symbol)?.qty || 0,
          MIS: p.data.positions.find((x) => x.symbol === symbol)?.qty || 0,
        });
      })
      .catch(() => {});
  }, [symbol]);

  useEffect(() => {
    if (quote && price === "") setPrice(String(quote.price));
  }, [quote, price]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const effPrice = orderType === "LIMIT" ? Number(price) || 0 : quote?.price || 0;
  const required = useMemo(() => Math.round(effPrice * (Number(qty) || 0) * 100) / 100, [effPrice, qty]);
  const isBuy = side === "BUY";

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const q = Number(qty);
    if (!Number.isInteger(q) || q < 1) return setError("Quantity must be a whole number ≥ 1.");
    if (orderType === "LIMIT" && !(Number(price) > 0)) return setError("Enter a valid limit price.");
    if (!isBuy && q > owned[product]) return setError(`You only have ${owned[product]} shares available (${product}).`);
    if (isBuy && funds && required > funds.availableCash) return setError("Insufficient funds for this order.");

    setSubmitting(true);
    try {
      const body = { symbol, side, product, orderType, qty: q };
      if (orderType === "LIMIT") body.limitPrice = Number(price);
      const res = await api.post("/orders", body);
      notify(res.data.message, "success");
      onDone();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className={`order-window ${isBuy ? "is-buy" : "is-sell"}`} onSubmit={submit} role="dialog" aria-modal="true" aria-label={`${side} ${symbol}`}>
        <header className="ow-head">
          <div>
            <h3>{side === "BUY" ? "Buy" : "Sell"} {symbol} <small>NSE</small></h3>
            {quote && (
              <p>
                ₹{fmt(quote.price)} <span className={tone(quote.change)}>{fmtPct(quote.changePercent)}</span>
              </p>
            )}
          </div>
          <label className="side-switch" title="Switch Buy / Sell">
            <input type="checkbox" checked={!isBuy} onChange={() => setSide(isBuy ? "SELL" : "BUY")} />
            <span />
          </label>
        </header>

        <div className="ow-body">
          <div className="radio-row">
            {[["CNC", "Longterm CNC"], ["MIS", "Intraday MIS"]].map(([v, label]) => (
              <label key={v}>
                <input type="radio" name="product" checked={product === v} onChange={() => setProduct(v)} /> {label}
              </label>
            ))}
          </div>

          <div className="inputs">
            <label>
              Qty.
              <input type="number" min="1" step="1" value={qty} onChange={(e) => setQty(e.target.value)} required autoFocus />
            </label>
            <label>
              Price
              <input
                type="number"
                step="0.01"
                min="0"
                value={orderType === "MARKET" ? quote?.price ?? "" : price}
                onChange={(e) => setPrice(e.target.value)}
                disabled={orderType === "MARKET"}
              />
            </label>
          </div>

          <div className="radio-row">
            {["MARKET", "LIMIT"].map((v) => (
              <label key={v}>
                <input type="radio" name="otype" checked={orderType === v} onChange={() => setOrderType(v)} /> {v === "MARKET" ? "Market" : "Limit"}
              </label>
            ))}
          </div>

          {!isBuy && <p className="muted small">Available to sell ({product}): <strong>{owned[product]}</strong></p>}
          {error && <p className="error small" role="alert">{error}</p>}
        </div>

        <footer className="ow-foot">
          <div className="margin">
            <span>{isBuy ? "Required" : "Value"} <strong>₹{fmt(required)}</strong></span>
            {funds && <span>Available <strong>₹{fmt(funds.availableCash)}</strong></span>}
          </div>
          <div className="buttons">
            <button type="submit" className={`btn ${isBuy ? "btn-blue" : "btn-orange"}`} disabled={submitting || !quote}>
              {submitting ? "Placing…" : isBuy ? "Buy" : "Sell"}
            </button>
            <button type="button" className="btn btn-grey" onClick={onClose}>Cancel</button>
          </div>
        </footer>
      </form>
    </div>
  );
}
