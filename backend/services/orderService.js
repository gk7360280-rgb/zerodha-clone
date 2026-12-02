/**
 * Order placement & execution.
 *
 * MongoDB multi-document transactions need a replica set, which local dev installs often lack,
 * so every balance/quantity change here uses a single atomic conditional update instead
 * (e.g. "decrement cash only if cash >= cost"). That prevents double-spending and overselling
 * even when requests race, and compensating updates roll back the rare partial failure.
 */
const Order = require("../models/Order");
const User = require("../models/User");
const Holding = require("../models/Holding");
const Position = require("../models/Position");
const market = require("./marketData");
const AppError = require("../utils/AppError");
const { round2 } = require("../utils/money");

const ENFORCE_MARKET_HOURS = process.env.ENFORCE_MARKET_HOURS === "true";

// ---------------------------------------------------------------- atomic building blocks

async function debitCash(userId, amount) {
  return User.findOneAndUpdate(
    { _id: userId, availableCash: { $gte: amount } },
    { $inc: { availableCash: -amount } },
    { new: true }
  );
}

async function creditCash(userId, amount) {
  if (amount <= 0) return null;
  return User.findByIdAndUpdate(userId, { $inc: { availableCash: amount } }, { new: true });
}

// Weighted-average price update in one round trip (aggregation-pipeline update)
function addQtyPipeline(qty, price, extra) {
  const oldQty = { $ifNull: ["$qty", 0] };
  const oldAvg = { $ifNull: ["$avgPrice", 0] };
  return [
    {
      $set: {
        ...extra,
        avgPrice: {
          $round: [
            { $divide: [{ $add: [{ $multiply: [oldQty, oldAvg] }, qty * price] }, { $add: [oldQty, qty] }] },
            2,
          ],
        },
        qty: { $add: [oldQty, qty] },
      },
    },
  ];
}

async function addToBook(order, price) {
  const { user, symbol, name, qty, product } = order;
  if (product === "CNC") {
    return Holding.findOneAndUpdate(
      { user, symbol },
      addQtyPipeline(qty, price, { user, symbol, name }),
      { upsert: true, new: true }
    );
  }
  const day = market.istDay();
  return Position.findOneAndUpdate(
    { user, symbol, day },
    addQtyPipeline(qty, price, {
      user, symbol, name, day, product: "MIS",
      buyQty: { $add: [{ $ifNull: ["$buyQty", 0] }, qty] },
      sellQty: { $ifNull: ["$sellQty", 0] },
      realizedPnl: { $ifNull: ["$realizedPnl", 0] },
    }),
    { upsert: true, new: true }
  );
}

// Returns the document *before* the decrement (to know avgPrice), or null if not enough qty
async function removeFromBook(order) {
  const { user, symbol, qty, product } = order;
  if (product === "CNC") {
    return Holding.findOneAndUpdate({ user, symbol, qty: { $gte: qty } }, { $inc: { qty: -qty } }, { new: false });
  }
  return Position.findOneAndUpdate(
    { user, symbol, day: market.istDay(), qty: { $gte: qty } },
    { $inc: { qty: -qty, sellQty: qty } },
    { new: false }
  );
}

async function availableQty(userId, symbol, product) {
  if (product === "CNC") {
    const h = await Holding.findOne({ user: userId, symbol });
    return h ? h.qty : 0;
  }
  const p = await Position.findOne({ user: userId, symbol, day: market.istDay() });
  return p ? p.qty : 0;
}

// ---------------------------------------------------------------- execution

async function finalize(order, fields) {
  Object.assign(order, fields);
  await order.save();
  return order;
}

async function executeBuy(order, price) {
  const cost = round2(order.qty * price);

  if (order.orderType === "LIMIT") {
    // Funds were blocked at placement; release any price improvement
    await creditCash(order.user, round2(order.blockedAmount - cost));
  } else if (!(await debitCash(order.user, cost))) {
    return finalize(order, { status: "REJECTED", statusMessage: "Insufficient funds" });
  }

  await addToBook(order, price);
  return finalize(order, { status: "EXECUTED", executedPrice: price, executedAt: new Date(), blockedAmount: 0 });
}

async function executeSell(order, price) {
  const before = await removeFromBook(order);
  if (!before) {
    return finalize(order, { status: "REJECTED", statusMessage: "Insufficient quantity to sell" });
  }

  const proceeds = round2(order.qty * price);
  const pnl = round2((price - before.avgPrice) * order.qty);
  await creditCash(order.user, proceeds);

  if (order.product === "CNC") {
    await Holding.deleteOne({ _id: before._id, qty: { $lte: 0 } });
  } else {
    await Position.updateOne({ _id: before._id }, { $inc: { realizedPnl: pnl } });
  }

  return finalize(order, {
    status: "EXECUTED",
    executedPrice: price,
    realizedPnl: pnl,
    executedAt: new Date(),
  });
}

async function execute(order, price) {
  return order.side === "BUY" ? executeBuy(order, price) : executeSell(order, price);
}

// ---------------------------------------------------------------- public API

async function placeOrder(userId, input) {
  const symbol = input.symbol.toUpperCase();
  const info = market.getStockInfo(symbol);
  if (!info) throw new AppError(400, `Unknown symbol: ${symbol}`);

  if (ENFORCE_MARKET_HOURS && !market.marketStatus().isOpen) {
    throw new AppError(400, "Market is closed. Orders are accepted 9:15 AM – 3:30 PM IST, Mon–Fri.");
  }

  const quote = await market.getQuote(symbol);
  const ltp = quote.price;
  const { side, orderType, product, qty } = input;
  const limitPrice = orderType === "LIMIT" ? round2(input.limitPrice) : undefined;

  if (orderType === "LIMIT") {
    // Exchange-style price band: ±20% of LTP
    if (limitPrice < ltp * 0.8 || limitPrice > ltp * 1.2) {
      throw new AppError(400, `Limit price must be within ±20% of LTP (₹${ltp}).`);
    }
  }

  // Up-front checks give clear messages; atomic updates below are the real guard
  if (side === "SELL") {
    const have = await availableQty(userId, symbol, product);
    if (have < qty) {
      throw new AppError(400, `You only have ${have} ${symbol} in ${product === "CNC" ? "holdings" : "intraday positions"}.`);
    }
  }

  const order = new Order({ user: userId, symbol, name: info.name, side, orderType, product, qty, limitPrice });

  if (side === "BUY") {
    const required = round2(qty * (orderType === "LIMIT" ? limitPrice : ltp));
    const user = await User.findById(userId);
    if (user.availableCash < required) {
      throw new AppError(400, `Insufficient funds. Required ₹${required.toLocaleString("en-IN")}, available ₹${user.availableCash.toLocaleString("en-IN")}.`);
    }
    if (orderType === "LIMIT") {
      if (!(await debitCash(userId, required))) throw new AppError(400, "Insufficient funds.");
      order.blockedAmount = required;
    }
  }

  await order.save();

  const marketable =
    orderType === "MARKET" ||
    (side === "BUY" && ltp <= limitPrice) ||
    (side === "SELL" && ltp >= limitPrice);

  if (marketable) {
    order.status = "PROCESSING";
    await order.save();
    await execute(order, ltp);
  }
  return order;
}

async function cancelOrder(userId, orderId) {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, user: userId, status: "OPEN" },
    { status: "CANCELLED", statusMessage: "Cancelled by user" },
    { new: true }
  );
  if (!order) throw new AppError(404, "Open order not found (it may have already executed).");
  if (order.blockedAmount > 0) {
    await creditCash(userId, order.blockedAmount);
    order.blockedAmount = 0;
    await order.save();
  }
  return order;
}

// Called on an interval: fills OPEN limit orders whose price condition is met
async function matchOpenOrders() {
  const open = await Order.find({ status: "OPEN" }).limit(500);
  for (const o of open) {
    try {
      const q = await market.getQuote(o.symbol);
      if (!q) continue;
      const hit = (o.side === "BUY" && q.price <= o.limitPrice) || (o.side === "SELL" && q.price >= o.limitPrice);
      if (!hit) continue;

      // Claim the order atomically so two matchers can never execute it twice
      const claimed = await Order.findOneAndUpdate({ _id: o._id, status: "OPEN" }, { status: "PROCESSING" }, { new: true });
      if (!claimed) continue;

      // Fill at the limit price or better
      const fill = o.side === "BUY" ? Math.min(q.price, o.limitPrice) : Math.max(q.price, o.limitPrice);
      const done = await execute(claimed, fill);
      if (done.status === "REJECTED" && done.blockedAmount > 0) {
        await creditCash(done.user, done.blockedAmount);
        await Order.updateOne({ _id: done._id }, { blockedAmount: 0 });
      }
    } catch (err) {
      console.error("Order matcher error:", err.message);
    }
  }
}

function startOrderMatcher(intervalMs = 3000) {
  let running = false;
  return setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await matchOpenOrders();
    } finally {
      running = false;
    }
  }, intervalMs);
}

module.exports = { placeOrder, cancelOrder, matchOpenOrders, startOrderMatcher };
