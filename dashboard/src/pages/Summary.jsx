import { Link } from "react-router-dom";
import api from "../api/client";
import usePolling from "../hooks/usePolling";
import { useTrade } from "../context/TradeContext";
import { DoughnutChart, PnlBarChart } from "../components/Charts";
import Loader from "../components/Loader";
import { fmt, fmtCompact, fmtPct, fmtSigned, fmtTime, tone } from "../utils/format";

export default function Summary() {
  const { dataVersion } = useTrade();
  const { data, loading, error } = usePolling(() => api.get("/portfolio/summary").then((r) => r.data), 5000, [dataVersion]);

  if (loading) return <Loader />;
  if (error && !data) return <p className="error">{error}</p>;

  const { user, equity, holdings, positions, allocation, recentOrders } = data;

  return (
    <div className="page">
      <h2 className="greeting">Hi, {user.name.split(" ")[0]}!</h2>

      <section className="section">
        <h4 className="section-title">Equity</h4>
        <div className="stats">
          <div className="stat-main">
            <h3>{fmtCompact(equity.availableMargin)}</h3>
            <p>Margin available</p>
          </div>
          <div className="divider" />
          <div className="stat-list">
            <p>Margins used <span>{fmtCompact(equity.usedMargin)}</span></p>
            <p>Opening balance <span>{fmtCompact(equity.openingBalance)}</span></p>
            <p>Intraday P&amp;L <span className={tone(positions.pnl)}>{fmtSigned(positions.pnl)}</span></p>
          </div>
        </div>
      </section>

      <section className="section">
        <h4 className="section-title">Holdings ({holdings.count})</h4>
        <div className="stats">
          <div className="stat-main">
            <h3 className={tone(holdings.pnl)}>
              {fmtCompact(holdings.pnl)} <small>{fmtPct(holdings.pnlPercent)}</small>
            </h3>
            <p>P&amp;L</p>
          </div>
          <div className="divider" />
          <div className="stat-list">
            <p>Current value <span>{fmtCompact(holdings.current)}</span></p>
            <p>Investment <span>{fmtCompact(holdings.invested)}</span></p>
            <p>Day&apos;s change <span className={tone(holdings.dayChange)}>{fmtSigned(holdings.dayChange)} ({fmtPct(holdings.dayChangePercent)})</span></p>
          </div>
        </div>
      </section>

      {holdings.count > 0 ? (
        <div className="grid-2">
          <section className="card">
            <h4 className="section-title">Sector allocation</h4>
            <div className="chart-box">
              <DoughnutChart labels={allocation.map((a) => a.sector)} values={allocation.map((a) => a.value)} />
            </div>
          </section>
          <section className="card">
            <h4 className="section-title">P&amp;L by holding</h4>
            <div className="chart-box">
              <PnlBarChart labels={holdings.top.map((h) => h.symbol)} values={holdings.top.map((h) => h.pnl)} />
            </div>
          </section>
        </div>
      ) : (
        <div className="empty">
          <p>You don&apos;t have any holdings yet.</p>
          <p className="muted">Pick a stock from your watchlist and hit <strong>B</strong> to buy.</p>
        </div>
      )}

      <section className="section">
        <div className="section-row">
          <h4 className="section-title">Recent orders</h4>
          <Link to="/orders" className="link">View all</Link>
        </div>
        {recentOrders.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Time</th><th>Type</th><th>Instrument</th><th>Product</th><th className="num">Qty.</th><th className="num">Price</th><th>Status</th></tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o._id}>
                    <td className="muted">{fmtTime(o.createdAt)}</td>
                    <td><span className={`tag ${o.side === "BUY" ? "tag-buy" : "tag-sell"}`}>{o.side}</span></td>
                    <td>{o.symbol}</td>
                    <td>{o.product}</td>
                    <td className="num">{o.qty}</td>
                    <td className="num">{fmt(o.executedPrice ?? o.limitPrice)}</td>
                    <td><span className={`status status-${o.status.toLowerCase()}`}>{o.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No orders yet.</p>
        )}
      </section>
    </div>
  );
}
