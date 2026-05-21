/* ══════════════════════════════════════════
   ETF.JS — TwelveData API avec cache intelligent
   Limite free tier: 8 req/min, 800 req/jour
   ══════════════════════════════════════════ */
const TD_KEY = 'd67deaed19fa4d28804f33f48c953048';
const TD_API = 'https://api.twelvedata.com';

const ITEM_DB = {
  SPY:  { name:'S&P 500 SPDR',           color:'#4f9de0', cat:'US Equity',      icon:'SPY'  },
  QQQ:  { name:'Nasdaq 100 Invesco',      color:'#9b7fe8', cat:'US Equity',      icon:'QQQ'  },
  DIA:  { name:'Dow Jones SPDR',          color:'#2eaa72', cat:'US Equity',      icon:'DIA'  },
  IWM:  { name:'Russell 2000',            color:'#e07a5f', cat:'US Equity',      icon:'IWM'  },
  VOO:  { name:'Vanguard S&P 500',        color:'#56c2a4', cat:'US Equity',      icon:'VOO'  },
  VTI:  { name:'Vanguard Total Market',   color:'#6ab8b8', cat:'US Equity',      icon:'VTI'  },
  XLK:  { name:'Technology SPDR',         color:'#7c4dff', cat:'Sector',         icon:'XLK'  },
  XLF:  { name:'Financial SPDR',          color:'#f0a050', cat:'Sector',         icon:'XLF'  },
  XLE:  { name:'Energy SPDR',             color:'#e07840', cat:'Sector',         icon:'XLE'  },
  XLV:  { name:'Health Care SPDR',        color:'#5ebd8a', cat:'Sector',         icon:'XLV'  },
  ARKK: { name:'ARK Innovation',          color:'#e08af0', cat:'Sector',         icon:'ARKK' },
  SOXX: { name:'iShares Semiconductor',   color:'#4e7ae0', cat:'Sector',         icon:'SOXX' },
  SMH:  { name:'VanEck Semiconductor',    color:'#5666e0', cat:'Sector',         icon:'SMH'  },
  VEA:  { name:'Vanguard FTSE Developed', color:'#00c8e0', cat:'International',  icon:'VEA'  },
  VWO:  { name:'Vanguard FTSE Emerging',  color:'#e0621e', cat:'International',  icon:'VWO'  },
  EFA:  { name:'iShares MSCI EAFE',       color:'#26c6da', cat:'International',  icon:'EFA'  },
  EEM:  { name:'iShares MSCI Emerging',   color:'#f0a830', cat:'International',  icon:'EEM'  },
  MCHI: { name:'iShares MSCI China',      color:'#e05050', cat:'International',  icon:'MCHI' },
  EWJ:  { name:'iShares MSCI Japan',      color:'#ec407a', cat:'International',  icon:'EWJ'  },
  TLT:  { name:'iShares 20+ Yr Treasury', color:'#80c4f0', cat:'Obligations',    icon:'TLT'  },
  BND:  { name:'Vanguard Total Bond',     color:'#a0d8a0', cat:'Obligations',    icon:'BND'  },
  AGG:  { name:'iShares US Agg Bond',     color:'#90b8f0', cat:'Obligations',    icon:'AGG'  },
  HYG:  { name:'iShares High Yield',      color:'#f0c880', cat:'Obligations',    icon:'HYG'  },
  GLD:  { name:'SPDR Gold Shares',        color:'#c0891a', cat:'Matières 1ères', icon:'GLD'  },
  SLV:  { name:'iShares Silver',          color:'#90a0b0', cat:'Matières 1ères', icon:'SLV'  },
  USO:  { name:'US Oil Fund',             color:'#8d6e63', cat:'Matières 1ères', icon:'USO'  },
  IBIT: { name:'iShares Bitcoin Trust',   color:'#f7931a', cat:'Crypto ETF',     icon:'IBIT' },
  FBTC: { name:'Fidelity Bitcoin',        color:'#4caf50', cat:'Crypto ETF',     icon:'FBTC' },
  BOTZ: { name:'Global X Robotics & AI',  color:'#00b8d4', cat:'Thématique',     icon:'BOTZ' },
  ICLN: { name:'iShares Clean Energy',    color:'#66bb6a', cat:'Thématique',     icon:'ICLN' },
  LIT:  { name:'Global X Lithium',        color:'#7cb342', cat:'Thématique',     icon:'LIT'  },
  HACK: { name:'ETFMG Cybersecurity',     color:'#e040fb', cat:'Thématique',     icon:'HACK' },
};

const PAGE_CONFIG = {
  lsKey:            'etf_v4',
  label:            'ETFs',
  type:             'etf',
  defaultSelection: ['SPY', 'QQQ', 'GLD', 'IBIT', 'ARKK'],
};

async function fetchTD(sym, interval, outputsize) {
  const cKey = `td_${sym}_${interval}_${outputsize}`;
  const cached = Cache.get(cKey);
  if (cached) return cached;

  const url = `${TD_API}/time_series?symbol=${sym}&interval=${interval}&outputsize=${outputsize}&apikey=${TD_KEY}`;
  const r = await fetch(url);
  const d = await r.json();
  if (d.status === 'error') throw new Error(d.message || 'API error');
  if (!d.values || !d.values.length) throw new Error('Pas de données');

  const klines = d.values.reverse().map(v => ({
    t: new Date(v.datetime + (v.datetime.includes('T') ? '' : 'T00:00:00Z')).getTime(),
    o: +v.open, h: +v.high, l: +v.low, c: +v.close,
  }));

  Cache.set(cKey, klines, getTTL('etf'));
  return klines;
}

async function fetchAllData(symbols, tf) {
  const interval   = tf.interval   || '1day';
  const outputsize = +(tf.outputsize || 30);
  const result     = {};
  const errors     = [];

  for (const sym of symbols) {
    try {
      const kl    = await fetchTD(sym, interval, outputsize);
      const first = kl[0].c, last = kl[kl.length - 1].c;
      result[sym] = {
        klines: kl,
        price:  last,
        change: first > 0 ? ((last - first) / first) * 100 : 0,
        high:   Math.max(...kl.map(k => k.h)),
        low:    Math.min(...kl.map(k => k.l)),
      };
    } catch (e) {
      errors.push(sym + ': ' + e.message);
      console.warn('ETF TD error:', sym, e.message);
    }
    // Rate-limit: 8 req/min → ~400ms between calls
    if (symbols.indexOf(sym) < symbols.length - 1) {
      await new Promise(r => setTimeout(r, 420));
    }
  }

  if (errors.length) {
    const errEl = document.getElementById('error-msg');
    if (errEl) { errEl.textContent = errors.join(' · '); errEl.style.display = 'block'; }
  }

  return result;
}

initTracker();
