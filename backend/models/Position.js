const mongoose = require("mongoose");

// Intraday (MIS) positions, one document per user/symbol/trading day
const positionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    symbol: { type: String, required: true, uppercase: true },
    name: { type: String },
    day: { type: String, required: true }, // YYYY-MM-DD (IST)
    product: { type: String, enum: ["MIS"], default: "MIS" },
    qty: { type: Number, default: 0, min: 0 },
    avgPrice: { type: Number, default: 0 },
    buyQty: { type: Number, default: 0 },
    sellQty: { type: Number, default: 0 },
    realizedPnl: { type: Number, default: 0 },
  },
  { timestamps: true }
);
positionSchema.index({ user: 1, symbol: 1, day: 1 }, { unique: true });

module.exports = mongoose.model("Position", positionSchema);
