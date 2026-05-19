/* ═══ STOCKS.JS — TwelveData API ═══ */
const TD_KEY = 'd67deaed19fa4d28804f33f48c953048';
const TD_API = 'https://api.twelvedata.com';

const ITEM_DB = {
    // ── US Tech ──
    AAPL: { name:'Apple',              color:'#a2aaad', cat:'US Tech',      icon:'AAPL' },
    MSFT: { name:'Microsoft',          color:'#00a4ef', cat:'US Tech',      icon:'MSFT' },
    GOOGL:{ name:'Alphabet (Google)',   color:'#4285f4', cat:'US Tech',      icon:'GOOG' },
    AMZN: { name:'Amazon',             color:'#ff9900', cat:'US Tech',      icon:'AMZN' },
    NVDA: { name:'Nvidia',             color:'#76b900', cat:'US Tech',      icon:'NVDA' },
    META: { name:'Meta Platforms',      color:'#0081fb', cat:'US Tech',      icon:'META' },
    TSLA: { name:'Tesla',              color:'#cc0000', cat:'US Tech',      icon:'TSLA' },
    NFLX: { name:'Netflix',            color:'#e50914', cat:'US Tech',      icon:'NFLX' },
    AMD:  { name:'AMD',                color:'#ed1c24', cat:'US Tech',      icon:'AMD' },
    CRM:  { name:'Salesforce',         color:'#00a1e0', cat:'US Tech',      icon:'CRM' },
    ORCL: { name:'Oracle',             color:'#f80000', cat:'US Tech',      icon:'ORCL' },
    AVGO: { name:'Broadcom',           color:'#cc0000', cat:'US Tech',      icon:'AVGO' },
    PLTR: { name:'Palantir',           color:'#101820', cat:'US Tech',      icon:'PLTR' },
    COIN: { name:'Coinbase',           color:'#0052ff', cat:'US Tech',      icon:'COIN' },

    // ── US Finance / Health / Energy ──
    JPM:  { name:'JPMorgan Chase',     color:'#003087', cat:'US Finance',   icon:'JPM' },
    V:    { name:'Visa',               color:'#1a1f71', cat:'US Finance',   icon:'VISA' },
    MA:   { name:'Mastercard',         color:'#eb001b', cat:'US Finance',   icon:'MA' },
    BAC:  { name:'Bank of America',    color:'#012169', cat:'US Finance',   icon:'BAC' },
    GS:   { name:'Goldman Sachs',      color:'#6ba4b8', cat:'US Finance',   icon:'GS' },
    JNJ:  { name:'Johnson & Johnson',  color:'#d51900', cat:'US Health',    icon:'JNJ' },
    UNH:  { name:'UnitedHealth',       color:'#002677', cat:'US Health',    icon:'UNH' },
    PFE:  { name:'Pfizer',             color:'#0093d0', cat:'US Health',    icon:'PFE' },
    XOM:  { name:'ExxonMobil',         color:'#ed1b2e', cat:'US Energy',    icon:'XOM' },
    CVX:  { name:'Chevron',            color:'#0066b2', cat:'US Energy',    icon:'CVX' },

    // ── US Consumer / Industrial ──
    KO:   { name:'Coca-Cola',          color:'#f40009', cat:'US Consumer',  icon:'KO' },
    DIS:  { name:'Walt Disney',        color:'#113ccf', cat:'US Consumer',  icon:'DIS' },
    NKE:  { name:'Nike',               color:'#111',    cat:'US Consumer',  icon:'NKE' },
    MCD:  { name:'McDonald\'s',        color:'#ffc72c', cat:'US Consumer',  icon:'MCD' },
    BA:   { name:'Boeing',             color:'#0033a0', cat:'US Industrial',icon:'BA' },
    CAT:  { name:'Caterpillar',        color:'#ffcd11', cat:'US Industrial',icon:'CAT' },

    // ── Europe / France ──
    'TTE.PA':  { name:'TotalEnergies',       color:'#e42313', cat:'EU Energy',    icon:'TTE' },
    'MC.PA':   { name:'LVMH',                color:'#8b6914', cat:'EU Luxe',      icon:'LVMH' },
    'OR.PA':   { name:"L'Oréal",             color:'#000',    cat:'EU Consumer',  icon:'OREA' },
    'AIR.PA':  { name:'Airbus',              color:'#00205b', cat:'EU Industrial',icon:'AIR' },
    'SAN.PA':  { name:'Sanofi',              color:'#7b2d8e', cat:'EU Health',    icon:'SAN' },
    'BNP.PA':  { name:'BNP Paribas',         color:'#00915a', cat:'EU Finance',   icon:'BNP' },
    'AI.PA':   { name:'Air Liquide',         color:'#003d6a', cat:'EU Industrial',icon:'AI' },
    'SU.PA':   { name:'Schneider Electric',  color:'#3dcd58', cat:'EU Industrial',icon:'SE' },
    'DG.PA':   { name:'Vinci',               color:'#003f87', cat:'EU Industrial',icon:'DG' },
    'KER.PA':  { name:'Kering',              color:'#1a1a1a', cat:'EU Luxe',      icon:'KER' },
    'SAF.PA':  { name:'Safran',              color:'#0055a4', cat:'EU Industrial',icon:'SAF' },
    'CS.PA':   { name:'AXA',                 color:'#00008f', cat:'EU Finance',   icon:'AXA' },
    'ASML':    { name:'ASML Holding',        color:'#00a3e0', cat:'EU Tech',      icon:'ASML' },
    'SAP':     { name:'SAP SE',              color:'#008fd3', cat:'EU Tech',      icon:'SAP' },
    'SIE.DE':  { name:'Siemens',             color:'#009999', cat:'EU Industrial',icon:'SIE' },
};

const PAGE_CONFIG = {
    lsKey: 'stocks_tracker_td_v2',
    label: 'actions',
    defaultSelection: ['AAPL', 'NVDA', 'TSLA', 'MSFT', 'TTE.PA', 'MC.PA'],
    refreshInterval: 120000,
};

async function fetchTD(sym, interval, outputsize) {
    const url = `${TD_API}/time_series?symbol=${sym}&interval=${interval}&outputsize=${outputsize}&apikey=${TD_KEY}`;
    const r = await fetch(url);
    const d = await r.json();
    if (d.status === 'error') throw new Error(d.message || 'API error');
    if (!d.values || !d.values.length) throw new Error('No data');
    return d.values.reverse().map(v => ({
        t: new Date(v.datetime).getTime(),
        o: +v.open, h: +v.high, l: +v.low, c: +v.close
    }));
}

async function fetchAllData(symbols, tf) {
    const interval = tf.interval || '1h';
    const outputsize = tf.outputsize || 168;
    const result = {};
    const errors = [];

    for (const sym of symbols) {
        try {
            const kl = await fetchTD(sym, interval, outputsize);
            const first = kl[0].c, last = kl[kl.length - 1].c;
            result[sym] = {
                klines: kl,
                price: last,
                change: first > 0 ? ((last - first) / first) * 100 : 0,
                high: Math.max(...kl.map(k => k.h)),
                low: Math.min(...kl.map(k => k.l)),
            };
        } catch (e) {
            errors.push(sym + ': ' + e.message);
            console.error('TD error:', sym, e);
        }
        if (symbols.indexOf(sym) < symbols.length - 1) {
            await new Promise(r => setTimeout(r, 450));
        }
    }

    if (errors.length) {
        const errEl = document.getElementById('error-msg');
        if (errEl) { errEl.textContent = errors.join(' | '); errEl.style.display = 'block'; }
    }

    return result;
}

initTracker();
