const market = require("../services/marketData");
const AppError = require("../utils/AppError");

exports.quotes = async (req, res) => {
  const symbols = String(req.query.symbols || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!symbols.length) throw new AppError(400, "Pass ?symbols=INFY,TCS");
  res.json({ success: true, quotes: await market.getQuotes(symbols) });
};

exports.quote = async (req, res) => {
  const q = await market.getQuote(req.params.symbol);
  if (!q) throw new AppError(404, "Symbol not found.");
  res.json({ success: true, quote: q });
};

exports.search = (req, res) => {
  res.json({ success: true, results: market.searchStocks(req.query.q) });
};

exports.overview = async (req, res) => {
  res.json({ success: true, indices: await market.getIndices(), status: market.marketStatus() });
};
