const User = require("../models/User");
const Order = require("../models/Order");
const FundTransaction = require("../models/FundTransaction");
const AppError = require("../utils/AppError");
const { round2 } = require("../utils/money");

async function fundsPayload(user) {
  const [blocked, transactions] = await Promise.all([
    Order.aggregate([
      { $match: { user: user._id, status: "OPEN" } },
      { $group: { _id: null, total: { $sum: "$blockedAmount" } } },
    ]),
    FundTransaction.find({ user: user._id }).sort({ createdAt: -1 }).limit(20).lean(),
  ]);
  return {
    availableCash: round2(user.availableCash),
    usedMargin: round2(blocked[0]?.total || 0),
    openingBalance: round2(user.openingBalance),
    transactions,
  };
}

exports.get = async (req, res) => {
  res.json({ success: true, ...(await fundsPayload(req.user)) });
};

exports.deposit = async (req, res) => {
  const amount = round2(req.body.amount);
  const user = await User.findByIdAndUpdate(req.user._id, { $inc: { availableCash: amount, openingBalance: amount } }, { new: true });
  await FundTransaction.create({ user: user._id, type: "DEPOSIT", amount, balanceAfter: round2(user.availableCash) });
  res.json({ success: true, message: `₹${amount.toLocaleString("en-IN")} added.`, ...(await fundsPayload(user)) });
};

exports.withdraw = async (req, res) => {
  const amount = round2(req.body.amount);
  const user = await User.findOneAndUpdate(
    { _id: req.user._id, availableCash: { $gte: amount } },
    { $inc: { availableCash: -amount, openingBalance: -amount } },
    { new: true }
  );
  if (!user) throw new AppError(400, "Withdrawal amount exceeds available cash.");
  await FundTransaction.create({ user: user._id, type: "WITHDRAWAL", amount, balanceAfter: round2(user.availableCash) });
  res.json({ success: true, message: `₹${amount.toLocaleString("en-IN")} withdrawn.`, ...(await fundsPayload(user)) });
};
