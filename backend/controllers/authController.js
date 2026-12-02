const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Watchlist = require("../models/Watchlist");
const Holding = require("../models/Holding");
const AppError = require("../utils/AppError");
const { getQuotes } = require("../services/marketData");

const STARTING_CASH = Number(process.env.STARTING_CASH || 100000);
const DEFAULT_WATCHLIST = ["INFY", "TCS", "RELIANCE", "HDFCBANK", "ICICIBANK", "ITC", "SBIN", "BHARTIARTL", "WIPRO", "TATAMOTORS"];
const DEMO_HOLDINGS = [
  { symbol: "INFY", qty: 10, discount: 0.92 },
  { symbol: "TCS", qty: 3, discount: 1.04 },
  { symbol: "ITC", qty: 40, discount: 0.88 },
  { symbol: "HDFCBANK", qty: 6, discount: 0.95 },
  { symbol: "WIPRO", qty: 25, discount: 1.08 },
];

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "7d" });

const sendAuth = (res, status, user) =>
  res.status(status).json({ success: true, token: signToken(user), user });

// New accounts get virtual cash, a starter watchlist and (optionally) a demo portfolio
async function bootstrapAccount(user) {
  await Watchlist.create({ user: user._id, symbols: DEFAULT_WATCHLIST });
  if (process.env.SEED_DEMO_PORTFOLIO === "false") return;
  const quotes = await getQuotes(DEMO_HOLDINGS.map((h) => h.symbol));
  const bySym = Object.fromEntries(quotes.map((q) => [q.symbol, q]));
  await Holding.insertMany(
    DEMO_HOLDINGS.filter((h) => bySym[h.symbol]).map((h) => ({
      user: user._id,
      symbol: h.symbol,
      name: bySym[h.symbol].name,
      qty: h.qty,
      avgPrice: Math.round(bySym[h.symbol].price * h.discount * 100) / 100,
    }))
  );
}

exports.signup = async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.exists({ email: email.toLowerCase() })) {
    throw new AppError(409, "An account with this email already exists.");
  }
  const user = await User.create({ name, email, password, availableCash: STARTING_CASH, openingBalance: STARTING_CASH });
  await bootstrapAccount(user);
  sendAuth(res, 201, user);
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError(401, "Invalid email or password.");
  }
  sendAuth(res, 200, user);
};

exports.me = async (req, res) => {
  res.json({ success: true, user: req.user });
};
