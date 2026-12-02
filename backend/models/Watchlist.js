const mongoose = require("mongoose");

const watchlistSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    symbols: {
      type: [String],
      default: [],
      validate: [(arr) => arr.length <= 50, "Watchlist can hold at most 50 symbols"],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Watchlist", watchlistSchema);
