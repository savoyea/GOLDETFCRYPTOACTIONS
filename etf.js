/* ═══ ETF.JS — TwelveData API ═══ */
const TD_KEY = 'd67deaed19fa4d28804f33f48c953048';
const TD_API = 'https://api.twelvedata.com';

const ITEM_DB = {
    SPY:  { name:'S&P 500 SPDR',            color:'#4fc3f7', cat:'US Equity', icon:'SPY' },
    QQQ:  { name:'Nasdaq 100 Invesco',       color:'#bb86fc', cat:'US Equity', icon:'QQQ' },
    DIA:  { name:'Dow Jones SPDR',           color:'#03dac6', cat:'US Equity', icon:'DIA' },
    IWM:  { name:'Russell 2000',             color:'#cf6679', cat:'US Equity', icon:'IWM' },
    VOO:  { name:'Vanguard S&P 500',         color:'#64ffda', cat:'US Equity', icon:'VOO' },
    VTI:  { name:'Vanguard Total Market',    color:'#80cbc4', cat:'US Equity', icon:'VTI' },
    XLK:  { name:'Technology SPDR',          color:'#7c4dff', cat:'Sector',    icon:'XLK' },
    XLF:  { name:'Financial SPDR',           color:'#ffab40', cat:'Sector',    icon:'XLF' },
    XLE:  { name:'Energy SPDR',              color:'#ff6e40', cat:'Sector',    icon:'XLE' },
    XLV:  { name:'Health Care SPDR',         color:'#69f0ae', cat:'Sector',    icon:'XLV' },
    ARKK: { name:'ARK Innovation',           color:'#ea80fc', cat:'Sector',    icon:'ARKK' },
    SOXX: { name:'iShares Semiconductor',    color:'#448aff', cat:'Sector',    icon:'SOXX' },
    SMH:  { name:'VanEck Semiconductor',     color:'#536dfe', cat:'Sector',    icon:'SMH' },
    VEA:  { name:'Vanguard FTSE Developed',  color:'#00e5ff', cat:'International', icon:'VEA' },
    VWO:  { name:'Vanguard FTSE Emerging',   color:'#f4511e', cat:'International', icon:'VWO' },
    EFA:  { name:'iShares MSCI EAFE',        color:'#26c6da', cat:'International', icon:'EFA' },
    EEM:  { name:'iShares MSCI Emerging',    color:'#ffa726', cat:'International', icon:'EEM' },
    MCHI: { name:'iShares MSCI China',       color:'#ef5350', cat:'International', icon:'MCHI' },
    EWJ:  { name:'iShares MSCI Japan',       color:'#ec407a', cat:'International', icon:'EWJ' },
    TLT:  { name:'iShares 20+ Yr Treasury',  color:'#81d4fa', cat:'Bonds',    icon:'TLT' },
    BND:  { name:'Vanguard Total Bond',      color:'#a5d6a7', cat:'Bonds',    icon:'BND' },
    AGG:  { name:'iShares US Agg Bond',      color:'#90caf9', cat:'Bonds',    icon:'AGG' },
    HYG:  { name:'iShares High Yield',       color:'#ffcc80', cat:'Bonds',    icon:'HYG' },
    GLD:  { name:'SPDR Gold Shares',         color:'#ffd54f', cat:'Commodities', icon:'GLD' },
    SLV:  { name:'iShares Silver',           color:'#b0bec5', cat:'Commodities', icon:'SLV' },
    USO:  { name:'US Oil Fund',              color:'#8d6e63', cat:'Commodities', icon:'USO' },
    IBIT: { name:'iShares Bitcoin Trust',    color:'#f7931a', cat:'Crypto ETF',  icon:'IBIT' },
    FBTC: { name:'Fidelity Bitcoin',         color:'#4caf50', cat:'Crypto ETF',  icon:'FBTC' },
    BOTZ: { name:'Global X Robotics & AI',   color:'#00bcd4', cat:'Thematic',    icon:'BOTZ' },
    ICLN: { name:'iShares Clean Energy',     color:'#66bb6a', cat:'Thematic',    icon:'ICLN' },
    LIT:  { name:'Global X Lithium',         color:'#7cb342', cat:'Thematic',    icon:'LIT' },
    HACK: { name:'ETFMG Cybersecurity',      color:'#e040fb', cat:'Thematic',    icon:'HACK' },
};

const PAGE_CONFIG = {
    lsKey: 'etf_tracker_td_v3',
    label: 'ETFs',
    defaultSelection: ['SPY', 'QQQ', 'VWO', 'GLD', 'IBIT'],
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

    // TwelveData free tier: 8 req/min — sequential with delay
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
