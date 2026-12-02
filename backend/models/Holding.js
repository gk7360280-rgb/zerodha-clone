const mongoose = require("mongoose");

// Delivery (CNC) holdings
const holdingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    symbol: { type: String, required: true, uppercase: true },
    name: { type: String },
    qty: { type: Number, required: true, min: 0 },
    avgPrice: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);
holdingSchema.index({ user: 1, symbol: 1 }, { unique: true });

module.exports = mongoose.model("Holding", holdingSchema);
