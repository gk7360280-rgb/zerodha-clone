const mongoose = require("mongoose");

const fundTransactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["DEPOSIT", "WITHDRAWAL"], required: true },
    amount: { type: Number, required: true, min: 1 },
    balanceAfter: { type: Number, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("FundTransaction", fundTransactionSchema);
