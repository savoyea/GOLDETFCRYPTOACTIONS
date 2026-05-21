export function computeAll(candles) {
  const closes = candles.map(c => c.close);
  const highs  = candles.map(c => c.high);
  const lows   = candles.map(c => c.low);
  const times  = candles.map(c => c.time);
  const price  = closes[closes.length - 1];

  const ema9Full  = calcEMAFull(closes, 9);
  const ema21Full = calcEMAFull(closes, 21);
  const ema50Full = calcEMAFull(closes, 50);

  const toSeries = (arr, period) =>
    arr.slice(period - 1).map((v, i) => ({ time: times[i + period - 1], value: +v.toFixed(3) }));

  const rsiArr = calcRSIArray(closes, 14);
  const stochRSI = calcStochRSI(rsiArr, 14, 3, 3);

  return {
    rsi: rsiArr[rsiArr.length - 1],
    stochRSI,
    macd: calcMACD(closes),
    bb: calcBollingerBands(closes, 20, 2),
    fibonacci: calcFibonacci(highs, lows, 80),
    sr: calcSupportResistance(candles, 120),
    ema: {
      last9:   +ema9Full[ema9Full.length - 1].toFixed(3),
      last21:  +ema21Full[ema21Full.length - 1].toFixed(3),
      last50:  +ema50Full[ema50Full.length - 1].toFixed(3),
      series9:  toSeries(ema9Full, 9),
      series21: toSeries(ema21Full, 21),
      series50: toSeries(ema50Full, 50),
    },
    zones: buildZones(candles, price),
  };
}

// ─── ICT Zones ──────────────────────────────────────────────────────────────

function buildZones(candles, price) {
  const fib = calcFibonacci(candles.map(c => c.high), candles.map(c => c.low), 80);
  const rawOB  = detectOrderBlocks(candles, price);
  const rawFVG = detectFVG(candles, price);

  // Score every zone; only surface high-confidence ones
  const scored = scoreAndFilter([...rawOB, ...rawFVG], price, fib);

  return {
    zones:    scored,
    pd:       buildPremiumDiscount(fib, price),
  };
}

// Order Block detection (ICT methodology)
function detectOrderBlocks(candles, price, lookback = 120) {
  const src = candles.slice(-lookback);
  const out  = [];

  for (let i = 2; i < src.length - 4; i++) {
    const c = src[i];
    const isBull = c.close > c.open;
    const isBear = c.close < c.open;
    if (!isBull && !isBear) continue;

    // Measure impulse in the next 4 candles
    const ahead   = src.slice(i + 1, i + 5);
    const impulse = (ahead[ahead.length - 1].close - c.close) / c.close * 100;

    // Bullish OB: last bearish candle before a bullish impulse ≥ 0.18%
    if (isBear && impulse > 0.18) {
      const top    = +c.open.toFixed(3);
      const bottom = +c.low.toFixed(3);
      const mitigated = src.slice(i + 1).some(x => x.low < bottom);
      if (!mitigated && bottom < price) {
        out.push({ kind: 'OB', type: 'bull', top, bottom, time: c.time, score: impulse });
      }
    }

    // Bearish OB: last bullish candle before a bearish impulse ≥ 0.18%
    if (isBull && impulse < -0.18) {
      const top    = +c.high.toFixed(3);
      const bottom = +c.close.toFixed(3);
      const mitigated = src.slice(i + 1).some(x => x.high > top);
      if (!mitigated && top > price) {
        out.push({ kind: 'OB', type: 'bear', top, bottom, time: c.time, score: Math.abs(impulse) });
      }
    }
  }

  // Keep 2 nearest unmitigated above price and 2 below
  const below = out.filter(o => o.type === 'bull').sort((a, b) => b.top - a.top).slice(0, 2);
  const above = out.filter(o => o.type === 'bear').sort((a, b) => a.bottom - b.bottom).slice(0, 2);
  return [...below, ...above];
}

// Fair Value Gap detection
function detectFVG(candles, price, lookback = 100) {
  const src = candles.slice(-lookback);
  const out  = [];

  for (let i = 1; i < src.length - 1; i++) {
    const p = src[i - 1], c = src[i], n = src[i + 1];

    // Bullish FVG: prev.high < next.low — untouched gap above
    if (p.high < n.low) {
      const size = (n.low - p.high) / c.close * 100;
      if (size < 0.06) continue;
      // Filled if price has since traded into the gap
      const filled = src.slice(i + 2).some(x => x.low <= p.high);
      if (!filled && p.high < price) {
        out.push({ kind: 'FVG', type: 'bull', top: +n.low.toFixed(3), bottom: +p.high.toFixed(3), time: c.time, score: size });
      }
    }

    // Bearish FVG: next.high < prev.low — untouched gap below
    if (n.high < p.low) {
      const size = (p.low - n.high) / c.close * 100;
      if (size < 0.06) continue;
      const filled = src.slice(i + 2).some(x => x.high >= p.low);
      if (!filled && n.high > price) {
        out.push({ kind: 'FVG', type: 'bear', top: +p.low.toFixed(3), bottom: +n.high.toFixed(3), time: c.time, score: size });
      }
    }
  }

  const below = out.filter(o => o.type === 'bull').sort((a, b) => b.bottom - a.bottom).slice(0, 2);
  const above = out.filter(o => o.type === 'bear').sort((a, b) => a.top - b.top).slice(0, 2);
  return [...below, ...above];
}

// Score & deduplicate — only show zones with real confluence
function scoreAndFilter(zones, price, fib) {
  const eq      = fib.levels['50'];
  const ote_hi  = fib.levels['61.8'];
  const ote_lo  = fib.levels['78.6'];
  const oteLow  = Math.min(ote_hi, ote_lo);
  const oteHigh = Math.max(ote_hi, ote_lo);

  const scored = zones.map(z => {
    let s = z.score;
    const mid = (z.top + z.bottom) / 2;

    // Bonus: inside OTE zone
    if (mid >= oteLow && mid <= oteHigh) s *= 1.5;
    // Bonus: near equilibrium
    if (Math.abs(mid - eq) / eq < 0.003) s *= 1.3;
    // Bonus: OB+FVG at same price level (confluence)
    const hasConfluence = zones.some(
      other => other !== z && other.kind !== z.kind &&
               other.type === z.type &&
               Math.abs(other.bottom - z.bottom) / price < 0.004
    );
    if (hasConfluence) s *= 2;
    // Penalty: too far from price
    const dist = Math.abs(mid - price) / price;
    s /= (1 + dist * 20);

    return { ...z, score: +s.toFixed(3), confluence: hasConfluence };
  });

  // Keep max 5 zones total: deduplicate overlapping, prefer confluence zones
  scored.sort((a, b) => b.score - a.score);
  const kept = [];
  for (const z of scored) {
    // Skip if an already-kept zone overlaps significantly
    const overlap = kept.some(k =>
      k.type === z.type &&
      Math.max(k.bottom, z.bottom) < Math.min(k.top, z.top) &&
      (Math.min(k.top, z.top) - Math.max(k.bottom, z.bottom)) / (z.top - z.bottom) > 0.5
    );
    if (!overlap) kept.push(z);
    if (kept.length >= 5) break;
  }
  return kept;
}

function buildPremiumDiscount(fib, price) {
  const eq  = fib.levels['50'];
  const hi  = fib.levels['61.8'];
  const lo  = fib.levels['78.6'];
  const oteTop = Math.max(hi, lo);
  const oteLow = Math.min(hi, lo);
  return {
    rangeHigh:  fib.high,
    rangeLow:   fib.low,
    equilibrium: +eq.toFixed(3),
    oteZone:    { top: +oteTop.toFixed(3), bottom: +oteLow.toFixed(3) },
    bias:       price > eq ? 'premium' : 'discount',
  };
}

// ─── EMA ────────────────────────────────────────────────────────────────────

function calcEMAFull(closes, period) {
  if (closes.length < period) return [];
  const k = 2 / (period + 1);
  let ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  const result = [ema];
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
    result.push(ema);
  }
  return result;
}

// ─── RSI ────────────────────────────────────────────────────────────────────

function calcRSIArray(closes, period = 14) {
  const result = new Array(period).fill(null);
  let gains = 0, losses = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d > 0) gains += d; else losses -= d;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  result.push(avgLoss === 0 ? 100 : +(100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(0, d)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(0, -d)) / period;
    result.push(avgLoss === 0 ? 100 : +(100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));
  }
  return result.filter(v => v !== null);
}

// ─── Stoch RSI ──────────────────────────────────────────────────────────────

function calcStochRSI(rsiArr, period = 14, kPeriod = 3, dPeriod = 3) {
  if (rsiArr.length < period) return { k: null, d: null };
  const kArr = [];
  for (let i = period - 1; i < rsiArr.length; i++) {
    const slice = rsiArr.slice(i - period + 1, i + 1);
    const min = Math.min(...slice), max = Math.max(...slice);
    kArr.push(max === min ? 50 : ((rsiArr[i] - min) / (max - min)) * 100);
  }
  const smoothK = smoothEMA(kArr, kPeriod);
  const smoothD = smoothEMA(smoothK, dPeriod);
  return {
    k: +smoothK[smoothK.length - 1].toFixed(2),
    d: +smoothD[smoothD.length - 1].toFixed(2),
  };
}

function smoothEMA(arr, period) {
  if (arr.length < period) return arr;
  const result = [arr.slice(0, period).reduce((a, b) => a + b, 0) / period];
  const k = 2 / (period + 1);
  for (let i = period; i < arr.length; i++) {
    result.push(arr[i] * k + result[result.length - 1] * (1 - k));
  }
  return result;
}

// ─── MACD ───────────────────────────────────────────────────────────────────

function calcMACD(closes, fast = 12, slow = 26, signal = 9) {
  const ema12 = calcEMAFull(closes, fast);
  const ema26 = calcEMAFull(closes, slow);
  // Align: ema12 starts at index (fast-1), ema26 at (slow-1)
  // macd line starts at slow-1
  const offset = slow - fast;
  const macdLine = ema26.map((v, i) => ema12[i + offset] - v);
  const signalLine = calcEMAFull(macdLine, signal);
  const hist = signalLine.map((s, i) => macdLine[i + (signal - 1)] - s);

  const lastMACD   = +macdLine[macdLine.length - 1].toFixed(4);
  const lastSignal = +signalLine[signalLine.length - 1].toFixed(4);
  const lastHist   = +hist[hist.length - 1].toFixed(4);
  const prevHist   = hist.length > 1 ? hist[hist.length - 2] : 0;

  return {
    macd: lastMACD,
    signal: lastSignal,
    histogram: lastHist,
    crossover: prevHist < 0 && lastHist > 0 ? 'bull' : prevHist > 0 && lastHist < 0 ? 'bear' : null,
  };
}

// ─── Bollinger Bands ────────────────────────────────────────────────────────

function calcBollingerBands(closes, period = 20, mult = 2) {
  const slice = closes.slice(-period);
  const mean = slice.reduce((a, b) => a + b, 0) / period;
  const std = Math.sqrt(slice.reduce((s, v) => s + (v - mean) ** 2, 0) / period);
  const upper = +(mean + mult * std).toFixed(3);
  const lower = +(mean - mult * std).toFixed(3);
  const last = closes[closes.length - 1];
  const pctB = +((last - lower) / (upper - lower) * 100).toFixed(1);
  return { upper, middle: +mean.toFixed(3), lower, pctB };
}

// ─── Fibonacci ──────────────────────────────────────────────────────────────

function calcFibonacci(highs, lows, lookback = 80) {
  const h = Math.max(...highs.slice(-lookback));
  const l = Math.min(...lows.slice(-lookback));
  const diff = h - l;
  return {
    high: +h.toFixed(3),
    low:  +l.toFixed(3),
    levels: {
      '0':    +h.toFixed(3),
      '23.6': +(h - diff * 0.236).toFixed(3),
      '38.2': +(h - diff * 0.382).toFixed(3),
      '50':   +(h - diff * 0.5).toFixed(3),
      '61.8': +(h - diff * 0.618).toFixed(3),
      '78.6': +(h - diff * 0.786).toFixed(3),
      '100':  +l.toFixed(3),
    },
  };
}

// ─── Support / Resistance ───────────────────────────────────────────────────

function calcSupportResistance(candles, lookback = 120) {
  const recent = candles.slice(-lookback);
  const pivotH = [], pivotL = [];

  for (let i = 3; i < recent.length - 3; i++) {
    const h = recent[i].high;
    if ([1,2,3].every(d => h > recent[i-d].high && h > recent[i+d].high)) pivotH.push(h);
    const l = recent[i].low;
    if ([1,2,3].every(d => l < recent[i-d].low && l < recent[i+d].low)) pivotL.push(l);
  }

  const cluster = (pts, thr = 3) => {
    const sorted = [...pts].sort((a, b) => a - b);
    const out = [];
    let grp = sorted[0] != null ? [sorted[0]] : [];
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] - grp[grp.length - 1] < thr) grp.push(sorted[i]);
      else { out.push(+(grp.reduce((a, b) => a + b, 0) / grp.length).toFixed(3)); grp = [sorted[i]]; }
    }
    if (grp.length) out.push(+(grp.reduce((a, b) => a + b, 0) / grp.length).toFixed(3));
    return out;
  };

  const price = recent[recent.length - 1].close;
  const res = cluster(pivotH).filter(v => v > price).slice(0, 4);
  const sup = cluster(pivotL).filter(v => v < price).slice(-4);

  return { resistance: res, support: sup };
}
