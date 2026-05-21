/* ══════════════════════════════════════════
   CRYPTO.JS — Binance API (gratuit, illimité)
   ══════════════════════════════════════════ */
const BINANCE = 'https://api.binance.com/api/v3';

const ITEM_DB = {
  BTC:   { name:'Bitcoin',      color:'#f7931a', cat:'Layer 1',  icon:'₿'    },
  ETH:   { name:'Ethereum',     color:'#627eea', cat:'Layer 1',  icon:'Ξ'    },
  SOL:   { name:'Solana',       color:'#9945ff', cat:'Layer 1',  icon:'SOL'  },
  BNB:   { name:'BNB',          color:'#f3ba2f', cat:'Layer 1',  icon:'BNB'  },
  XRP:   { name:'Ripple',       color:'#00aae4', cat:'Layer 1',  icon:'XRP'  },
  ADA:   { name:'Cardano',      color:'#0052a4', cat:'Layer 1',  icon:'ADA'  },
  AVAX:  { name:'Avalanche',    color:'#e84142', cat:'Layer 1',  icon:'AVAX' },
  DOT:   { name:'Polkadot',     color:'#e6007a', cat:'Layer 1',  icon:'DOT'  },
  ATOM:  { name:'Cosmos',       color:'#6f7390', cat:'Layer 1',  icon:'ATOM' },
  SUI:   { name:'Sui',          color:'#4da2ff', cat:'Layer 1',  icon:'SUI'  },
  NEAR:  { name:'NEAR',         color:'#00c08b', cat:'Layer 1',  icon:'NEAR' },
  APT:   { name:'Aptos',        color:'#2dd8a3', cat:'Layer 1',  icon:'APT'  },
  DOGE:  { name:'Dogecoin',     color:'#c2a633', cat:'Meme',     icon:'DOGE' },
  PEPE:  { name:'Pepe',         color:'#4a8c3f', cat:'Meme',     icon:'🐸'   },
  WIF:   { name:'dogwifhat',    color:'#d4a574', cat:'Meme',     icon:'WIF'  },
  SHIB:  { name:'Shiba Inu',    color:'#e8921a', cat:'Meme',     icon:'SHIB' },
  LINK:  { name:'Chainlink',    color:'#2a5ada', cat:'DeFi',     icon:'LINK' },
  UNI:   { name:'Uniswap',      color:'#ff007a', cat:'DeFi',     icon:'UNI'  },
  AAVE:  { name:'Aave',         color:'#b6509e', cat:'DeFi',     icon:'AAVE' },
  MKR:   { name:'Maker',        color:'#1aaa9b', cat:'DeFi',     icon:'MKR'  },
  INJ:   { name:'Injective',    color:'#00f0ff', cat:'DeFi',     icon:'INJ'  },
  ARB:   { name:'Arbitrum',     color:'#28a0f0', cat:'Layer 2',  icon:'ARB'  },
  OP:    { name:'Optimism',     color:'#ff0420', cat:'Layer 2',  icon:'OP'   },
  MATIC: { name:'Polygon',      color:'#8247e5', cat:'Layer 2',  icon:'POL'  },
  LTC:   { name:'Litecoin',     color:'#bfbbbb', cat:'Legacy',   icon:'LTC'  },
  XMR:   { name:'Monero',       color:'#f26822', cat:'Legacy',   icon:'XMR'  },
  FIL:   { name:'Filecoin',     color:'#0090ff', cat:'Storage',  icon:'FIL'  },
  RENDER:{ name:'Render',       color:'#e23c3c', cat:'AI',       icon:'RNDR' },
  FET:   { name:'Fetch.ai',     color:'#5d8bee', cat:'AI',       icon:'FET'  },
  TAO:   { name:'Bittensor',    color:'#888',    cat:'AI',       icon:'TAO'  },
  TIA:   { name:'Celestia',     color:'#7b2bf9', cat:'Modular',  icon:'TIA'  },
  SEI:   { name:'Sei',          color:'#9b1c2e', cat:'Layer 1',  icon:'SEI'  },
  TON:   { name:'Toncoin',      color:'#0088cc', cat:'Layer 1',  icon:'TON'  },
};

const PAGE_CONFIG = {
  lsKey:            'crypto_v3',
  label:            'coins',
  type:             'crypto',
  defaultSelection: ['BTC', 'ETH', 'SOL', 'BNB', 'XRP'],
};

async function fetchAllData(symbols, tf) {
  const interval = tf.interval || '15m';
  const limit    = +(tf.limit || 192);
  const result   = {};
  const errors   = [];

  await Promise.all(symbols.map(async sym => {
    const cKey = `crypto_${sym}_${interval}_${limit}`;
    const cached = Cache.get(cKey);
    if (cached) { result[sym] = cached; return; }

    const pair = sym + 'USDT';
    try {
      const [klRes, tkRes] = await Promise.all([
        fetch(`${BINANCE}/klines?symbol=${pair}&interval=${interval}&limit=${limit}`).then(r => r.json()),
        fetch(`${BINANCE}/ticker/24hr?symbol=${pair}`).then(r => r.json()),
      ]);

      if (!Array.isArray(klRes) || !klRes.length) throw new Error('No klines');

      const klines = klRes.map(k => ({ t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }));
      const first  = klines[0].c, last = klines[klines.length - 1].c;

      const data = {
        klines,
        price:  tkRes.lastPrice ? +tkRes.lastPrice : last,
        change: first > 0 ? ((last - first) / first) * 100 : 0,
        high:   Math.max(...klines.map(k => k.h)),
        low:    Math.min(...klines.map(k => k.l)),
      };

      Cache.set(cKey, data, getTTL('crypto'));
      result[sym] = data;
    } catch (e) {
      errors.push(sym);
      console.warn('Binance:', sym, e.message);
    }
  }));

  if (errors.length) {
    const errEl = document.getElementById('error-msg');
    if (errEl) { errEl.textContent = 'Erreur: ' + errors.join(', '); errEl.style.display = 'block'; }
  }

  return result;
}

initTracker();
