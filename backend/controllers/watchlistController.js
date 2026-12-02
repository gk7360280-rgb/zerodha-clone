const Watchlist = require("../models/Watchlist");
const market = require("../services/marketData");
const AppError = require("../utils/AppError");

async function getOrCreate(userId) {
  return Watchlist.findOneAndUpdate({ user: userId }, { $setOnInsert: { user: userId, symbols: [] } }, { upsert: true, new: true });
}

async function withQuotes(list) {
  const quotes = await market.getQuotes(list.symbols);
  const bySym = Object.fromEntries(quotes.map((q) => [q.symbol, q]));
  return list.symbols.map((s) => bySym[s]).filter(Boolean);
}

exports.get = async (req, res) => {
  const list = await getOrCreate(req.user._id);
  res.json({ success: true, symbols: list.symbols, items: await withQuotes(list) });
};

exports.add = async (req, res) => {
  const { symbol } = req.body;
  if (!market.isValidSymbol(symbol)) throw new AppError(400, `Unknown symbol: ${symbol}`);
  const list = await getOrCreate(req.user._id);
  if (list.symbols.includes(symbol)) throw new AppError(409, `${symbol} is already in your watchlist.`);
  if (list.symbols.length >= 50) throw new AppError(400, "Watchlist is full (50 max).");
  list.symbols.push(symbol);
  await list.save();
  res.status(201).json({ success: true, symbols: list.symbols, items: await withQuotes(list) });
};

exports.remove = async (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  const list = await Watchlist.findOneAndUpdate({ user: req.user._id }, { $pull: { symbols: symbol } }, { new: true });
  res.json({ success: true, symbols: list ? list.symbols : [] });
};
