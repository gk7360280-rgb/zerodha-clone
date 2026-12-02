require("dotenv").config();
const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const connectDB = require("./config/db");
const apiRoutes = require("./routes");
const errorHandler = require("./middleware/errorHandler");
const { startOrderMatcher } = require("./services/orderService");
const { marketStatus } = require("./services/marketData");

const PORT = process.env.PORT || 5000;
const MONGO_URL = process.env.MONGO_URL || "mongodb://127.0.0.1:27017/zerodha";

if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === "production") {
    console.error("❌ JWT_SECRET must be set in production.");
    process.exit(1);
  }
  process.env.JWT_SECRET = "dev-only-jwt-secret-change-me";
  console.warn("⚠️  JWT_SECRET not set — using an insecure development secret.");
}

const app = express();
app.set("trust proxy", 1);

app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(express.json({ limit: "100kb" }));
if (process.env.NODE_ENV !== "test") app.use(morgan(process.env.NODE_ENV === "production" ? "tiny" : "dev"));

// CORS: comma-separated list of allowed origins (e.g. your Vercel URL). Same-origin needs nothing.
const allowed = (process.env.CLIENT_URL || "http://localhost:5173").split(",").map((s) => s.trim());
app.use(
  "/api",
  cors({
    origin: (origin, cb) => cb(null, !origin || allowed.includes("*") || allowed.includes(origin)),
  })
);

app.get("/api/health", (req, res) => res.json({ status: "ok", market: marketStatus() }));
app.use("/api", apiRoutes);
app.use("/api", (req, res) => res.status(404).json({ success: false, message: "API route not found." }));

// Serve the built React dashboard when it exists (single-service deploy)
const dist = path.join(__dirname, "..", "dashboard", "dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get("*", (req, res) => res.sendFile(path.join(dist, "index.html")));
} else {
  app.get("/", (req, res) => res.json({ name: "Zerodha clone API", docs: "/api/health" }));
}

app.use(errorHandler);

connectDB(MONGO_URL)
  .then(() => {
    startOrderMatcher(Number(process.env.ORDER_MATCH_INTERVAL_MS || 3000));
    app.listen(PORT, () => console.log(`🚀 API running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error("❌ MongoDB connection failed:", err.message);
    process.exit(1);
  });
