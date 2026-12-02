/**
 * Market data service.
 *
 * MARKET_DATA_PROVIDER=yahoo      → live NSE quotes from Yahoo Finance's public chart API (no key needed),
 *                                    cached for a few seconds, with automatic fallback to the simulator.
 * MARKET_DATA_PROVIDER=simulated  → (default) realistic random-walk prices, works offline and 24x7.
 */
const STOCKS = require("../data/stocks");
const INDICES = require("../data/indices");
const { round2 } = require("../utils/money");

const PROVIDER = (process.env.MARKET_DATA_PROVIDER || "simulated").toLowerCase();
const CACHE_MS = Number(process.env.MARKET_CACHE_MS || 5000);

const stockMap = new Map(STOCKS.map((s) => [s.symbol, s]));
const indexMap = new Map(INDICES.map((i) => [i.symbol, i]));

// ---------------------------------------------------------------- helpers

function istNow() {
  // Convert current time to IST wall-clock components
  const now = new Date();
  const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000);
  return ist;
}

function istDay() {
  const d = istNow();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function marketStatus() {
  const d = istNow();
  const day = d.getDay();
  const mins = d.getHours() * 60 + d.getMinutes();
  const open = day >= 1 && day <= 5 && mins >= 9 * 60 + 15 && mins < 15 * 60 + 30;
  return { isOpen: open, label: open ? "Market open" : "Market closed", timezone: "Asia/Kolkata", provider: PROVIDER };
}

// Seeded pseudo-random so each symbol gets a stable "yesterday close" for the day
function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

// ---------------------------------------------------------------- simulator

const simState = new Map();

function simulate(symbol, basePrice) {
  const day = istDay();
  let st = simState.get(symbol);

  if (!st || st.day !== day) {
    const drift = (seeded(symbol + day) - 0.5) * 0.06; // ±3% vs base for the day
    const prevClose = round2(basePrice * (1 + drift));
    const open = round2(prevClose * (1 + (seeded(day + symbol) - 0.5) * 0.02));
    st = { day, prevClose, open, price: open, high: open, low: open, volume: 0, last: Date.now() };
    simState.set(symbol, st);
  }

  // Advance the random walk by the number of 2-second ticks since the last read
  const ticks = Math.min(Math.floor((Date.now() - st.last) / 2000), 30);
  for (let i = 0; i < ticks; i++) {
    const shock = (Math.random() - 0.5) * 0.004; // ±0.2% per tick
    const meanRevert = ((st.prevClose - st.price) / st.prevClose) * 0.01;
    st.price = Math.max(round2(st.price * (1 + shock + meanRevert)), 0.05);
    st.high = Math.max(st.high, st.price);
    st.low = Math.min(st.low, st.price);
    st.volume += Math.floor(Math.random() * 5000);
  }
  if (ticks > 0) st.last = Date.now();

  return {
    price: st.price,
    prevClose: st.prevClose,
    open: st.open,
    high: st.high,
    low: st.low,
    volume: st.volume,
  };
}

// ---------------------------------------------------------------- Yahoo provider

const yahooCache = new Map();

async function fetchYahoo(yahooSymbol) {
  const cached = yahooCache.get(yahooSymbol);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.data;

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=1d`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (zerodha-clone demo)" },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`Yahoo ${res.status}`);
  const json = await res.json();
  const meta = json?.chart?.result?.[0]?.meta;
  if (!meta || typeof meta.regularMarketPrice !== "number") throw new Error("No quote");

  const data = {
    price: round2(meta.regularMarketPrice),
    prevClose: round2(meta.chartPreviousClose ?? meta.previousClose ?? meta.regularMarketPrice),
    open: round2(meta.regularMarketOpen ?? meta.regularMarketPrice),
    high: round2(meta.regularMarketDayHigh ?? meta.regularMarketPrice),
    low: round2(meta.regularMarketDayLow ?? meta.regularMarketPrice),
    volume: meta.regularMarketVolume ?? 0,
  };
  yahooCache.set(yahooSymbol, { at: Date.now(), data });
  return data;
}

// ---------------------------------------------------------------- public API

function shape(symbol, name, raw, source) {
  const change = round2(raw.price - raw.prevClose);
  const changePercent = raw.prevClose ? round2((change / raw.prevClose) * 100) : 0;
  return { symbol, name, ...raw, change, changePercent, source, updatedAt: new Date().toISOString() };
}

async function getQuote(symbol) {
  const sym = String(symbol || "").toUpperCase();
  const stock = stockMap.get(sym);
  if (!stock) return null;

  if (PROVIDER === "yahoo") {
    try {
      return shape(sym, stock.name, await fetchYahoo(`${sym}.NS`), "yahoo");
    } catch (e) {
      // fall through to simulator so the app never breaks
    }
  }
  return shape(sym, stock.name, simulate(sym, stock.basePrice), "simulated");
}

async function getQuotes(symbols) {
  const unique = [...new Set(symbols.map((s) => String(s).toUpperCase()))].slice(0, 60);
  const quotes = await Promise.all(unique.map(getQuote));
  return quotes.filter(Boolean);
}

async function getIndices() {
  return Promise.all(
    INDICES.map(async (idx) => {
      if (PROVIDER === "yahoo") {
        try {
          return shape(idx.symbol, idx.symbol, await fetchYahoo(idx.yahoo), "yahoo");
        } catch (e) {
          /* fallback below */
        }
      }
      return shape(idx.symbol, idx.symbol, simulate(idx.symbol, idx.basePrice), "simulated");
    })
  );
}

function searchStocks(q) {
  const term = String(q || "").trim().toUpperCase();
  if (!term) return STOCKS.slice(0, 10).map(({ symbol, name, sector }) => ({ symbol, name, sector }));
  return STOCKS.filter((s) => s.symbol.includes(term) || s.name.toUpperCase().includes(term))
    .slice(0, 10)
    .map(({ symbol, name, sector }) => ({ symbol, name, sector }));
}

const isValidSymbol = (s) => stockMap.has(String(s || "").toUpperCase());
const getStockInfo = (s) => stockMap.get(String(s || "").toUpperCase()) || null;

module.exports = {
  getQuote,
  getQuotes,
  getIndices,
  searchStocks,
  isValidSymbol,
  getStockInfo,
  marketStatus,
  istDay,
  indexMap,
};
