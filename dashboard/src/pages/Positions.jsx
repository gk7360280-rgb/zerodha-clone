import api from "../api/client";
import usePolling from "../hooks/usePolling";
import { useTrade } from "../context/TradeContext";
import Loader from "../components/Loader";
import { fmt, fmtPct, fmtSigned, tone } from "../utils/format";

export default function Positions() {
  const { dataVersion, openOrderWindow } = useTrade();
  const { data, loading, error } = usePolling(() => api.get("/positions").then((r) => r.data), 4000, [dataVersion]);

  if (loading) return <Loader />;
  if (error && !data) return <p className="error">{error}</p>;
  const { positions, summary } = data;

  return (
    <div className="page">
      <h3 className="title">Positions ({positions.length})</h3>
      {!positions.length ? (
        <div className="empty"><p>You don&apos;t have any positions today.</p><p className="muted">Intraday (MIS) trades show up here.</p></div>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th><th>Instrument</th><th className="num">Qty.</th><th className="num">Avg.</th><th className="num">LTP</th>
                  <th className="num">Realised</th><th className="num">P&amp;L</th><th className="num">Chg.</th><th />
                </tr>
              </thead>
              <tbody>
                {positions.map((p) => (
                  <tr key={p._id} className={p.qty === 0 ? "closed-row" : ""}>
                    <td><span className="tag tag-mis">{p.product}</span></td>
                    <td><strong>{p.symbol}</strong><div className="muted small">Bought {p.buyQty} · Sold {p.sellQty}</div></td>
                    <td className="num">{p.qty}</td>
                    <td className="num">{fmt(p.avgPrice)}</td>
                    <td className="num">{fmt(p.ltp)}</td>
                    <td className={`num ${tone(p.realizedPnl)}`}>{fmtSigned(p.realizedPnl)}</td>
                    <td className={`num ${tone(p.pnl)}`}>{fmtSigned(p.pnl)}</td>
                    <td className={`num ${tone(p.changePercent)}`}>{fmtPct(p.changePercent)}</td>
                    <td className="actions-cell"><div className="row-actions">
                      <button className="act buy" onClick={() => openOrderWindow(p.symbol, "BUY", "MIS")}>B</button>
                      {p.qty > 0 && <button className="act sell" onClick={() => openOrderWindow(p.symbol, "SELL", "MIS")}>Exit</button>}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="totals">
            <div><h5 className={tone(summary.pnl)}>{fmtSigned(summary.pnl)}</h5><p>Total P&amp;L</p></div>
          </div>
        </>
      )}
    </div>
  );
}
