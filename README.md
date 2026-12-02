# 📈 Zerodha Clone – Stock Trading Dashboard

A Kite-style stock trading dashboard built with **React.js, Node.js, Express.js and MongoDB**. Trade NSE stocks with virtual money: manage a watchlist, place market/limit orders, and track holdings, intraday positions, funds and portfolio performance.

## ✨ Features

**Frontend (React + Vite)**
- Responsive Kite-style layout: live index ticker, watchlist sidebar, top navigation
- Reusable, modular components (`WatchList`, `OrderWindow`, `TopBar`, `Charts`, `Toasts`, …)
- Structured state management with React Context + `useReducer` (`AuthContext`, `MarketContext`, `TradeContext`) and a `usePolling` hook for live data
- Watchlist with symbol search, add/remove, live price ticks and one-click **B**uy/**S**ell
- Order window: Buy/Sell toggle, CNC (delivery) / MIS (intraday), Market/Limit, live margin required vs available
- Pages: Dashboard summary (sector allocation doughnut + P&L bar chart), Holdings, Positions, Orders (open / trade history / all, cancel), Funds (add/withdraw + ledger)
- JWT auth with protected routes and session restore

**Backend (Node + Express + MongoDB)**
- RESTful API for auth, market data, watchlist, orders, holdings, positions, funds and portfolio summary
- Secure auth: bcrypt-hashed passwords, JWT, rate-limited login/signup, Helmet, CORS allow-list
- Order engine: market orders execute instantly; limit orders block funds and are filled by a background matcher when price crosses; cancel releases blocked funds
- Race-safe balances/quantities via atomic conditional updates (no double-spend, no overselling) — works without a replica set
- Weighted-average cost tracking, realised P&L on sells, intraday positions per trading day
- Joi request validation, centralised error handling, consistent JSON errors
- **Market data:** `simulated` (default — realistic random-walk prices, works offline 24×7) or `yahoo` (live NSE quotes from Yahoo Finance's public chart API, no key needed, cached, auto-falls back to the simulator)

## 🗂️ Project structure

```
zerodha-clone/
├── package.json          # root scripts: build both apps, start API (serves dashboard)
├── render.yaml           # one-click Render blueprint
├── backend/
│   ├── index.js          # Express app, security middleware, static dashboard hosting
│   ├── config/db.js
│   ├── models/           # User, Holding, Position, Order, Watchlist, FundTransaction
│   ├── controllers/      # auth, market, watchlist, portfolio, orders, funds
│   ├── routes/index.js   # all /api routes
│   ├── middleware/       # JWT auth, Joi validation, error handler
│   ├── services/         # marketData (Yahoo/simulator), orderService (execution engine)
│   └── data/             # NSE stock universe, indices
└── dashboard/
    ├── vite.config.js    # dev proxy /api → :5000
    └── src/
        ├── api/client.js # axios instance + JWT interceptor
        ├── context/      # AuthContext, MarketContext, TradeContext
        ├── components/   # TopBar, WatchList, OrderWindow, Charts, Toasts, …
        ├── pages/        # Summary, Holdings, Positions, Orders, Funds, Login, Signup
        └── hooks/usePolling.js
```

## 🚀 Run locally

**Requirements:** Node.js 18+ and MongoDB (local, or a free MongoDB Atlas cluster).

```bash
npm run install:all
cp backend/.env.example backend/.env      # edit MONGO_URL / JWT_SECRET (Windows: copy)

# terminal 1 – API on http://localhost:5000
npm run dev:api

# terminal 2 – dashboard on http://localhost:5173 (proxies /api to :5000)
npm run dev:web
```

Open http://localhost:5173 and sign up — every new account gets **₹1,00,000** virtual cash, a starter watchlist and a small demo portfolio.

**Production-style run (single server):**
```bash
npm run build      # installs both apps and builds the dashboard
npm start          # http://localhost:5000 serves API + dashboard
```

## 🔐 Environment variables (`backend/.env`)

| Variable | Default | Description |
|---|---|---|
| `MONGO_URL` | `mongodb://127.0.0.1:27017/zerodha` | MongoDB connection string |
| `JWT_SECRET` | – (**required in production**) | Secret for signing tokens |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated. Only needed when the dashboard is hosted on a different domain |
| `MARKET_DATA_PROVIDER` | `simulated` | `simulated` or `yahoo` |
| `STARTING_CASH` | `100000` | Virtual cash for new accounts |
| `SEED_DEMO_PORTFOLIO` | `true` | Give new accounts sample holdings |
| `ENFORCE_MARKET_HOURS` | `false` | Only accept orders 9:15–15:30 IST, Mon–Fri |

Dashboard (`dashboard/.env`): `VITE_API_URL` — leave empty for same-origin; set to the API URL when hosting the dashboard separately.

## 🧾 API reference

All routes are prefixed with `/api`. 🔒 = requires `Authorization: Bearer <token>`.

| Method | Route | Description |
|---|---|---|
| POST | `/auth/signup` · `/auth/login` | Create account / log in → `{ token, user }` |
| GET | `/auth/me` 🔒 | Current user |
| GET | `/market/overview` | Indices + market status |
| GET | `/market/quotes?symbols=INFY,TCS` | Batch quotes |
| GET | `/market/quote/:symbol` | Single quote |
| GET | `/market/search?q=bank` | Symbol search |
| GET / POST / DELETE | `/watchlist`, `/watchlist/:symbol` 🔒 | Watchlist with live quotes |
| GET | `/portfolio/summary` 🔒 | Equity, holdings totals, allocation, recent orders |
| GET | `/holdings` · `/positions` 🔒 | Enriched with LTP and P&L |
| GET | `/orders?status=open\|executed\|closed` 🔒 | Order book / trade history |
| POST | `/orders` 🔒 | `{ symbol, side: BUY\|SELL, orderType: MARKET\|LIMIT, product: CNC\|MIS, qty, limitPrice? }` |
| DELETE | `/orders/:id` 🔒 | Cancel an open order |
| GET | `/funds` 🔒 | Cash, used margin, transactions |
| POST | `/funds/deposit` · `/funds/withdraw` 🔒 | `{ amount }` |
| GET | `/health` | Health check |

## ☁️ Deploy

### Option A — single service on Render (simplest)
1. Create a free **MongoDB Atlas** cluster → add a DB user → Network Access `0.0.0.0/0` → copy the connection string.
2. Push this repo to GitHub, then on **Render → New → Blueprint** pick the repo (uses `render.yaml`), or create a Web Service manually:
   - Root directory: *(repo root)*
   - Build command: `npm run build`
   - Start command: `npm start`
   - Env vars: `NODE_ENV=production`, `MONGO_URL=<atlas url>`, `JWT_SECRET=<long random string>`
3. Open the Render URL — the API and dashboard are served from the same domain.

### Option B — API on Render, dashboard on Vercel
1. Render Web Service with **Root directory** `backend`, build `npm install`, start `npm start`, env vars as above plus `CLIENT_URL=https://<your-app>.vercel.app`.
2. Vercel → import repo → **Root directory** `dashboard`, framework Vite, env var `VITE_API_URL=https://<your-api>.onrender.com`. `vercel.json` handles SPA routing.

> Render's free tier sleeps after inactivity, so the first request can take ~30 s.

## 📤 Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit: Zerodha-style trading dashboard"
git branch -M main
git remote add origin https://github.com/<your-username>/zerodha-clone.git
git push -u origin main
```

## ⚠️ Disclaimer

Educational project. Not affiliated with Zerodha. All trading uses virtual money; simulated prices are not real market data.

## 🛠️ Tech stack

React 18 · React Router 7 · Vite · Axios · Chart.js · Node.js · Express · MongoDB · Mongoose · JWT · bcrypt · Joi · Helmet
