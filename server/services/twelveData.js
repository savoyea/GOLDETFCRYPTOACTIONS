import axios from 'axios';

const TD_API = 'https://api.twelvedata.com';

const cache = new Map();
const TTL = 5 * 60 * 1000; // 5 min

export async function fetchHistorical(symbol, interval, outputsize) {
  const key = `${symbol}_${interval}_${outputsize}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.ts < TTL) return cached.data;

  const TD_KEY = process.env.TWELVEDATA_KEY;
  const url = `${TD_API}/time_series?symbol=${encodeURIComponent(symbol)}&interval=${interval}&outputsize=${outputsize}&apikey=${TD_KEY}`;
  const res = await axios.get(url, { timeout: 10000 });
  const d = res.data;

  if (d.status === 'error') throw new Error(d.message || 'TwelveData error');
  if (!d.values?.length) throw new Error('No data from TwelveData');

  const candles = d.values.reverse().map(v => ({
    time: Math.floor(new Date(v.datetime.replace(' ', 'T') + (v.datetime.includes(':') && !v.datetime.includes('T') ? 'Z' : '')).getTime() / 1000),
    open: +v.open,
    high: +v.high,
    low: +v.low,
    close: +v.close,
    volume: v.volume ? +v.volume : 0,
  }));

  cache.set(key, { data: candles, ts: Date.now() });
  console.log(`[TwelveData] fetched ${candles.length} candles for ${symbol} ${interval}`);
  return candles;
}
