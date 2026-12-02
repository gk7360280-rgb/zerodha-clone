const inr = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inrCompact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 2 });

export const fmt = (n) => (n === null || n === undefined || Number.isNaN(n) ? "–" : inr.format(n));
export const fmtCompact = (n) => inrCompact.format(n || 0);
export const fmtPct = (n) => `${n > 0 ? "+" : ""}${(n ?? 0).toFixed(2)}%`;
export const fmtSigned = (n) => `${n > 0 ? "+" : ""}${fmt(n)}`;
export const tone = (n) => (n > 0 ? "up" : n < 0 ? "down" : "flat");

export const fmtTime = (d) =>
  new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
