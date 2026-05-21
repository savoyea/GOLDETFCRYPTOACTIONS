/* ══════════════════════════════════════════
   CACHE.JS — Smart API Cache with TTL
   ══════════════════════════════════════════ */

const Cache = {
  get(key) {
    try {
      const raw = localStorage.getItem('_cache_' + key);
      if (!raw) return null;
      const entry = JSON.parse(raw);
      if (Date.now() > entry.exp) { localStorage.removeItem('_cache_' + key); return null; }
      return entry.data;
    } catch { return null; }
  },

  set(key, data, ttlMs) {
    try {
      localStorage.setItem('_cache_' + key, JSON.stringify({ data, exp: Date.now() + ttlMs }));
    } catch (e) {
      // localStorage full — clear stale entries and retry
      Cache.prune();
      try { localStorage.setItem('_cache_' + key, JSON.stringify({ data, exp: Date.now() + ttlMs })); } catch {}
    }
  },

  prune() {
    const now = Date.now();
    Object.keys(localStorage)
      .filter(k => k.startsWith('_cache_'))
      .forEach(k => {
        try { if (JSON.parse(localStorage.getItem(k)).exp < now) localStorage.removeItem(k); } catch { localStorage.removeItem(k); }
      });
  },

  age(key) {
    try {
      const raw = localStorage.getItem('_cache_' + key);
      if (!raw) return Infinity;
      const entry = JSON.parse(raw);
      return Date.now() - (entry.exp - (entry.ttl || 0));
    } catch { return Infinity; }
  }
};

/* ── Market hours (NYSE/NASDAQ) ── */
function isUSMarketOpen() {
  const ny = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }));
  const d = ny.getDay(), h = ny.getHours(), m = ny.getMinutes();
  if (d === 0 || d === 6) return false;
  const mins = h * 60 + m;
  return mins >= 570 && mins < 960; // 9:30 → 16:00
}

function isEUMarketOpen() {
  const par = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' }));
  const d = par.getDay(), h = par.getHours(), m = par.getMinutes();
  if (d === 0 || d === 6) return false;
  const mins = h * 60 + m;
  return mins >= 540 && mins < 1020; // 9:00 → 17:00
}

/* ── TTL strategy per asset type ── */
function getTTL(type) {
  switch (type) {
    case 'gold':   return 8_000;              // real-time: 8s
    case 'crypto': return 30_000;             // Binance free: 30s
    case 'etf':    return isUSMarketOpen()  ? 3 * 60_000 : 20 * 60_000;
    case 'stocks': return isUSMarketOpen()  ? 3 * 60_000 : 20 * 60_000;
    default:       return 5 * 60_000;
  }
}

/* ── Refresh interval strategy ── */
function getRefreshInterval(type) {
  switch (type) {
    case 'gold':   return 8_000;
    case 'crypto': return 30_000;
    case 'etf':    return isUSMarketOpen()  ? 3 * 60_000 : 20 * 60_000;
    case 'stocks': return isUSMarketOpen()  ? 3 * 60_000 : 20 * 60_000;
    default:       return 5 * 60_000;
  }
}

/* ── Market status label ── */
function getMarketStatus() {
  const usOpen = isUSMarketOpen();
  const euOpen = isEUMarketOpen();
  if (usOpen && euOpen) return { label: 'US + EU Open',  cls: 'open' };
  if (usOpen)           return { label: 'US Open',        cls: 'open' };
  if (euOpen)           return { label: 'EU Open',         cls: 'open' };
  return                       { label: 'Markets Closed',  cls: 'closed' };
}

/* ── Inject market badge into element with id "market-status" ── */
function renderMarketStatus() {
  const el = document.getElementById('market-status');
  if (!el) return;
  const s = getMarketStatus();
  el.className = 'market-badge ' + s.cls;
  el.textContent = s.label;
}
