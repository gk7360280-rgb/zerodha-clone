import { useState } from "react";
import api from "../api/client";
import usePolling from "../hooks/usePolling";
import { useTrade } from "../context/TradeContext";
import Loader from "../components/Loader";
import { fmt, fmtSigned, fmtTime, tone } from "../utils/format";

const TABS = [
  { key: "open", label: "Open orders" },
  { key: "executed", label: "Trade history" },
  { key: "all", label: "All orders" },
];

export default function Orders() {
  const [tab, setTab] = useState("open");
  const { dataVersion, bumpData, notify } = useTrade();
  const { data, loading, error, reload } = usePolling(
    () => api.get("/orders", { params: tab === "all" ? {} : { status: tab } }).then((r) => r.data.orders),
    3000,
    [tab, dataVersion]
  );

  const cancel = async (id) => {
    try {
      const res = await api.delete(`/orders/${id}`);
      notify(res.data.message);
      bumpData();
      reload();
    } catch (e) {
      notify(e.message, "error");
    }
  };

  return (
    <div className="page">
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} className={tab === t.key ? "active" : ""} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <Loader />
      ) : error && !data ? (
        <p className="error">{error}</p>
      ) : !data.length ? (
        <div className="empty">
          <p>{tab === "open" ? "You have no open orders." : "No orders yet."}</p>
          <p className="muted">Place an order from the watchlist to get started.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th><th>Type</th><th>Instrument</th><th>Product</th><th>Order</th>
                <th className="num">Qty.</th><th className="num">Limit</th><th className="num">Avg. price</th>
                {tab === "executed" && <th className="num">Realised P&amp;L</th>}
                <th>Status</th>{tab === "open" && <th />}
              </tr>
            </thead>
            <tbody>
              {data.map((o) => (
                <tr key={o._id}>
                  <td className="muted">{fmtTime(o.executedAt || o.createdAt)}</td>
                  <td><span className={`tag ${o.side === "BUY" ? "tag-buy" : "tag-sell"}`}>{o.side}</span></td>
                  <td><strong>{o.symbol}</strong></td>
                  <td>{o.product}</td>
                  <td>{o.orderType}</td>
                  <td className="num">{o.qty}</td>
                  <td className="num">{o.limitPrice ? fmt(o.limitPrice) : "–"}</td>
                  <td className="num">{o.executedPrice ? fmt(o.executedPrice) : "–"}</td>
                  {tab === "executed" && (
                    <td className={`num ${tone(o.realizedPnl)}`}>{o.realizedPnl !== undefined && o.realizedPnl !== null ? fmtSigned(o.realizedPnl) : "–"}</td>
                  )}
                  <td>
                    <span className={`status status-${o.status.toLowerCase()}`} title={o.statusMessage || ""}>{o.status}</span>
                  </td>
                  {tab === "open" && (
                    <td>{o.status === "OPEN" && <button className="btn-link danger" onClick={() => cancel(o._id)}>Cancel</button>}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
