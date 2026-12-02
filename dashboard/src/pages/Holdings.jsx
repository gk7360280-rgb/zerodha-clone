import api from "../api/client";
import usePolling from "../hooks/usePolling";
import { useTrade } from "../context/TradeContext";
import { PnlBarChart } from "../components/Charts";
import Loader from "../components/Loader";
import { fmt, fmtPct, fmtSigned, tone } from "../utils/format";

export default function Holdings() {
  const { dataVersion, openOrderWindow } = useTrade();
  const { data, loading, error } = usePolling(() => api.get("/holdings").then((r) => r.data), 4000, [dataVersion]);

  if (loading) return <Loader />;
  if (error && !data) return <p className="error">{error}</p>;
  const { holdings, summary } = data;

  return (
    <div className="page">
      <h3 className="title">Holdings ({holdings.length})</h3>

      {!holdings.length ? (
        <div className="empty"><p>You don&apos;t have any holdings.</p><p className="muted">Delivery (CNC) buys show up here.</p></div>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Instrument</th><th className="num">Qty.</th><th className="num">Avg. cost</th><th className="num">LTP</th>
                  <th className="num">Invested</th><th className="num">Cur. val</th><th className="num">P&amp;L</th>
                  <th className="num">Net chg.</th><th className="num">Day chg.</th><th />
                </tr>
              </thead>
              <tbody>
                {holdings.map((h) => (
                  <tr key={h.symbol}>
                    <td><strong>{h.symbol}</strong><div className="muted small">{h.name}</div></td>
                    <td className="num">{h.qty}</td>
                    <td className="num">{fmt(h.avgPrice)}</td>
                    <td className="num">{fmt(h.ltp)}</td>
                    <td className="num">{fmt(h.invested)}</td>
                    <td className="num">{fmt(h.current)}</td>
                    <td className={`num ${tone(h.pnl)}`}>{fmtSigned(h.pnl)}</td>
                    <td className={`num ${tone(h.pnlPercent)}`}>{fmtPct(h.pnlPercent)}</td>
                    <td className={`num ${tone(h.dayChangePercent)}`}>{fmtPct(h.dayChangePercent)}</td>
                    <td className="actions-cell"><div className="row-actions">
                      <button className="act buy" onClick={() => openOrderWindow(h.symbol, "BUY", "CNC")}>B</button>
                      <button className="act sell" onClick={() => openOrderWindow(h.symbol, "SELL", "CNC")}>S</button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="totals">
            <div><h5>{fmt(summary.invested)}</h5><p>Total investment</p></div>
            <div><h5>{fmt(summary.current)}</h5><p>Current value</p></div>
            <div><h5 className={tone(summary.pnl)}>{fmtSigned(summary.pnl)} ({fmtPct(summary.pnlPercent)})</h5><p>P&amp;L</p></div>
          </div>

          <section className="card">
            <h4 className="section-title">P&amp;L by holding</h4>
            <div className="chart-box tall">
              <PnlBarChart labels={holdings.map((h) => h.symbol)} values={holdings.map((h) => h.pnl)} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
