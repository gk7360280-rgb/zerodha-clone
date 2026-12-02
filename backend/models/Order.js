const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    symbol: { type: String, required: true, uppercase: true },
    name: { type: String },
    side: { type: String, enum: ["BUY", "SELL"], required: true },
    orderType: { type: String, enum: ["MARKET", "LIMIT"], required: true },
    product: { type: String, enum: ["CNC", "MIS"], required: true },
    qty: { type: Number, required: true, min: 1 },
    limitPrice: { type: Number, min: 0 },
    executedPrice: { type: Number },
    blockedAmount: { type: Number, default: 0 }, // margin held for open BUY LIMIT orders
    realizedPnl: { type: Number },
    status: {
      type: String,
      enum: ["OPEN", "PROCESSING", "EXECUTED", "CANCELLED", "REJECTED"],
      default: "OPEN",
      index: true,
    },
    statusMessage: { type: String },
    executedAt: { type: Date },
  },
  { timestamps: true }
);
orderSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("Order", orderSchema);
