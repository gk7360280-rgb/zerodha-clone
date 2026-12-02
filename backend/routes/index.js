const express = require("express");
const rateLimit = require("express-rate-limit");
const requireAuth = require("../middleware/auth");
const { validate, schemas } = require("../middleware/validate");
const h = require("../utils/asyncHandler");

const auth = require("../controllers/authController");
const market = require("../controllers/marketController");
const watchlist = require("../controllers/watchlistController");
const portfolio = require("../controllers/portfolioController");
const orders = require("../controllers/ordersController");
const funds = require("../controllers/fundsController");

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many attempts. Please try again in a few minutes." },
});

// Auth
router.post("/auth/signup", authLimiter, validate(schemas.signup), h(auth.signup));
router.post("/auth/login", authLimiter, validate(schemas.login), h(auth.login));
router.get("/auth/me", requireAuth, h(auth.me));

// Market data (public)
router.get("/market/overview", h(market.overview));
router.get("/market/quotes", h(market.quotes));
router.get("/market/quote/:symbol", h(market.quote));
router.get("/market/search", market.search);

// Everything below requires a logged-in user
const authed = [requireAuth];

router.get("/watchlist", authed, h(watchlist.get));
router.post("/watchlist", authed, validate(schemas.watchlistAdd), h(watchlist.add));
router.delete("/watchlist/:symbol", authed, h(watchlist.remove));

router.get("/portfolio/summary", authed, h(portfolio.summary));
router.get("/holdings", authed, h(portfolio.holdings));
router.get("/positions", authed, h(portfolio.positions));

router.get("/orders", authed, h(orders.list));
router.post("/orders", authed, validate(schemas.order), h(orders.place));
router.delete("/orders/:id", authed, h(orders.cancel));

router.get("/funds", authed, h(funds.get));
router.post("/funds/deposit", authed, validate(schemas.funds), h(funds.deposit));
router.post("/funds/withdraw", authed, validate(schemas.funds), h(funds.withdraw));

module.exports = router;
