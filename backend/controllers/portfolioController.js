const Holding = require("../models/Holding");
const Position = require("../models/Position");
const Order = require("../models/Order");
const market = require("../services/marketData");
const { round2 } = require("../utils/money");

async function enrichedHoldings(userId) {
  const holdings = await Holding.find({ user: userId, qty: { $gt: 0 } }).sort({ symbol: 1 }).lean();
  const quotes = await market.getQuotes(holdings.map((h) => h.symbol));
  const bySym = Object.fromEntries(quotes.map((q) => [q.symbol, q]));

  return holdings.map((h) => {
    const q = bySym[h.symbol] || { price: h.avgPrice, change: 0, changePercent: 0 };
    const invested = round2(h.qty * h.avgPrice);
    const current = round2(h.qty * q.price);
    const pnl = round2(current - invested);
    return {
      _id: h._id,
      symbol: h.symbol,
      name: h.name,
      qty: h.qty,
      avgPrice: h.avgPrice,
      ltp: q.price,
      invested,
      current,
      pnl,
      pnlPercent: invested ? round2((pnl / invested) * 100) : 0,
      dayChange: round2(q.change * h.qty),
      dayChangePercent: q.changePercent,
    };
  });
}

function totals(rows) {
  const invested = round2(rows.reduce((s, r) => s + r.invested, 0));
  const current = round2(rows.reduce((s, r) => s + r.current, 0));
  const pnl = round2(current - invested);
  const dayChange = round2(rows.reduce((s, r) => s + r.dayChange, 0));
  return {
    invested,
    current,
    pnl,
    pnlPercent: invested ? round2((pnl / invested) * 100) : 0,
    dayChange,
    dayChangePercent: current - dayChange ? round2((dayChange / (current - dayChange)) * 100) : 0,
    count: rows.length,
  };
}

async function enrichedPositions(userId) {
  const positions = await Position.find({ user: userId, day: market.istDay() }).sort({ updatedAt: -1 }).lean();
  const quotes = await market.getQuotes(positions.map((p) => p.symbol));
  const bySym = Object.fromEntries(quotes.map((q) => [q.symbol, q]));

  return positions.map((p) => {
    const ltp = (bySym[p.symbol] || {}).price ?? p.avgPrice;
    const unrealized = round2((ltp - p.avgPrice) * p.qty);
    return {
      _id: p._id,
      symbol: p.symbol,
      name: p.name,
      product: p.product,
      qty: p.qty,
      buyQty: p.buyQty,
      sellQty: p.sellQty,
      avgPrice: p.avgPrice,
      ltp,
      realizedPnl: round2(p.realizedPnl),
      unrealizedPnl: unrealized,
      pnl: round2(p.realizedPnl + unrealized),
      changePercent: (bySym[p.symbol] || {}).changePercent ?? 0,
    };
  });
}

exports.holdings = async (req, res) => {
  const rows = await enrichedHoldings(req.user._id);
  res.json({ success: true, holdings: rows, summary: totals(rows) });
};

exports.positions = async (req, res) => {
  const rows = await enrichedPositions(req.user._id);
  res.json({
    success: true,
    positions: rows,
    summary: { count: rows.length, pnl: round2(rows.reduce((s, r) => s + r.pnl, 0)) },
  });
};

exports.summary = async (req, res) => {
  const [holdings, positions, blocked, recentOrders] = await Promise.all([
    enrichedHoldings(req.user._id),
    enrichedPositions(req.user._id),
    Order.aggregate([
      { $match: { user: req.user._id, status: "OPEN" } },
      { $group: { _id: null, total: { $sum: "$blockedAmount" } } },
    ]),
    Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(5).lean(),
  ]);

  const usedMargin = round2(blocked[0]?.total || 0);
  const t = totals(holdings);

  // Sector allocation for the doughnut chart
  const sectors = {};
  for (const h of holdings) {
    const sector = market.getStockInfo(h.symbol)?.sector || "Other";
    sectors[sector] = round2((sectors[sector] || 0) + h.current);
  }

  res.json({
    success: true,
    user: { name: req.user.name, email: req.user.email },
    equity: {
      availableMargin: round2(req.user.availableCash),
      usedMargin,
      openingBalance: round2(req.user.openingBalance),
    },
    holdings: { ...t, top: [...holdings].sort((a, b) => b.current - a.current).slice(0, 8) },
    positions: { count: positions.length, pnl: round2(positions.reduce((s, r) => s + r.pnl, 0)) },
    allocation: Object.entries(sectors).map(([sector, value]) => ({ sector, value })),
    recentOrders,
    market: market.marketStatus(),
  });
};
