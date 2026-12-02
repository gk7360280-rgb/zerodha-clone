import { useState } from "react";
import api from "../api/client";
import usePolling from "../hooks/usePolling";
import { useTrade } from "../context/TradeContext";
import Loader from "../components/Loader";
import { fmt, fmtTime } from "../utils/format";

export default function Funds() {
  const { dataVersion, notify, bumpData } = useTrade();
  const { data, loading, error, reload } = usePolling(() => api.get("/funds").then((r) => r.data), 6000, [dataVersion]);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);

  const move = async (kind) => {
    const value = Number(amount);
    if (!(value > 0)) return notify("Enter an amount greater than 0.", "error");
    setBusy(true);
    try {
      const res = await api.post(`/funds/${kind}`, { amount: value });
      notify(res.data.message);
      setAmount("");
      bumpData();
      reload();
    } catch (e) {
      notify(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loader />;
  if (error && !data) return <p className="error">{error}</p>;

  return (
    <div className="page">
      <div className="funds-head">
        <p className="muted">Instant, zero-cost fund transfers (virtual money)</p>
        <div className="funds-actions">
          <input type="number" min="1" step="0.01" placeholder="Amount (₹)" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount" />
          <button className="btn btn-green" disabled={busy} onClick={() => move("deposit")}>Add funds</button>
          <button className="btn btn-blue" disabled={busy} onClick={() => move("withdraw")}>Withdraw</button>
        </div>
      </div>

      <div className="grid-2">
        <section className="card">
          <h4 className="section-title">Equity</h4>
          <table className="kv">
            <tbody>
              <tr><td>Available margin</td><td className="num big blue">{fmt(data.availableCash)}</td></tr>
              <tr><td>Used margin</td><td className="num big">{fmt(data.usedMargin)}</td></tr>
              <tr><td>Available cash</td><td className="num big">{fmt(data.availableCash)}</td></tr>
              <tr className="sep"><td>Opening balance</td><td className="num">{fmt(data.openingBalance)}</td></tr>
              <tr><td>Payin</td><td className="num">0.00</td></tr>
              <tr><td>Blocked for open orders</td><td className="num">{fmt(data.usedMargin)}</td></tr>
            </tbody>
          </table>
        </section>

        <section className="card">
          <h4 className="section-title">Recent transactions</h4>
          {!data.transactions.length ? (
            <p className="muted">No deposits or withdrawals yet.</p>
          ) : (
            <table className="compact">
              <thead><tr><th>Date</th><th>Type</th><th className="num">Amount</th><th className="num">Balance</th></tr></thead>
              <tbody>
                {data.transactions.map((t) => (
                  <tr key={t._id}>
                    <td className="muted">{fmtTime(t.createdAt)}</td>
                    <td className={t.type === "DEPOSIT" ? "up" : "down"}>{t.type === "DEPOSIT" ? "Deposit" : "Withdrawal"}</td>
                    <td className="num">{fmt(t.amount)}</td>
                    <td className="num">{fmt(t.balanceAfter)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
