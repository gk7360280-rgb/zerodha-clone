const Order = require("../models/Order");
const orderService = require("../services/orderService");

exports.list = async (req, res) => {
  const filter = { user: req.user._id };
  const { status, symbol } = req.query;
  if (status === "open") filter.status = { $in: ["OPEN", "PROCESSING"] };
  else if (status === "executed") filter.status = "EXECUTED";
  else if (status === "closed") filter.status = { $in: ["EXECUTED", "CANCELLED", "REJECTED"] };
  if (symbol) filter.symbol = String(symbol).toUpperCase();

  const limit = Math.min(parseInt(req.query.limit, 10) || 100, 500);
  const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
  res.json({ success: true, orders });
};

exports.place = async (req, res) => {
  const order = await orderService.placeOrder(req.user._id, req.body);
  const status = order.status === "REJECTED" ? 422 : 201;
  const verb = order.side === "BUY" ? "Bought" : "Sold";
  const message =
    order.status === "EXECUTED"
      ? `${verb} ${order.qty} ${order.symbol} @ ₹${order.executedPrice}`
      : order.status === "OPEN"
      ? `${order.side} LIMIT order placed for ${order.qty} ${order.symbol} @ ₹${order.limitPrice}`
      : `Order rejected: ${order.statusMessage}`;
  res.status(status).json({ success: order.status !== "REJECTED", message, order });
};

exports.cancel = async (req, res) => {
  const order = await orderService.cancelOrder(req.user._id, req.params.id);
  res.json({ success: true, message: `Order for ${order.symbol} cancelled.`, order });
};
