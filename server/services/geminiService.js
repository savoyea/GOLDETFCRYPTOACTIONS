import { GoogleGenerativeAI } from '@google/generative-ai';

function getGenAI() {
  const k = process.env.GEMINI_KEY;
  return k && k !== 'your_gemini_key_here' ? new GoogleGenerativeAI(k) : null;
}

let signalCache = null;
let signalTs = 0;
const SIGNAL_TTL = 5 * 60 * 1000;

export async function generateSignal(candles, indicators, force = false) {
  if (!force && signalCache && Date.now() - signalTs < SIGNAL_TTL) return signalCache;
  const genAI = getGenAI();
  if (!genAI) return getMockSignal(candles, indicators);

  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const last  = candles[candles.length - 1];
  const prev  = candles[candles.length - 2];
  const chPct = ((last.close - prev.close) / prev.close * 100).toFixed(4);
  const { rsi, stochRSI, macd, bb, fibonacci, sr, ema } = indicators;

  const prompt = `You are a professional gold (XAU/USD) day trader using ICT and technical analysis methodology. Analyze the data below and generate a precise trading signal.

## Market Data (5-min chart)
- Current Price: $${last.close}
- Bar: O:${last.open} H:${last.high} L:${last.low} C:${last.close}
- Change: ${chPct}%

## Momentum
- RSI(14): ${rsi} ${rsi > 70 ? '⚠ Overbought' : rsi < 30 ? '⚠ Oversold' : ''}
- StochRSI K: ${stochRSI.k} | D: ${stochRSI.d}
- MACD: ${macd.macd} | Signal: ${macd.signal} | Hist: ${macd.histogram}${macd.crossover ? ' | ⚡ ' + macd.crossover.toUpperCase() + ' CROSSOVER' : ''}

## Trend
- EMA9: ${ema.last9} | EMA21: ${ema.last21} | EMA50: ${ema.last50}
- BB: Upper ${bb.upper} | Mid ${bb.middle} | Lower ${bb.lower} | %B: ${bb.pctB}%

## Key Levels
- Fibonacci Range: ${fibonacci.low} – ${fibonacci.high}
- Fib 23.6%: ${fibonacci.levels['23.6']}
- Fib 38.2%: ${fibonacci.levels['38.2']}
- Fib 50.0%: ${fibonacci.levels['50']}
- Fib 61.8%: ${fibonacci.levels['61.8']} (OTE zone start)
- Fib 78.6%: ${fibonacci.levels['78.6']} (OTE zone end)
- Resistance levels: ${sr.resistance.join(', ') || 'none identified'}
- Support levels: ${sr.support.join(', ') || 'none identified'}

## Last 6 Candles (O/H/L/C)
${candles.slice(-6).map(c => `  ${new Date(c.time * 1000).toISOString().slice(11,16)} | O:${c.open} H:${c.high} L:${c.low} C:${c.close}`).join('\n')}

Respond with ONLY a valid JSON object, no markdown, no explanation outside JSON:
{
  "signal": "BUY" or "SELL" or "HOLD",
  "confidence": integer 0-100,
  "bias": "BULLISH" or "BEARISH" or "NEUTRAL",
  "entry": number,
  "stopLoss": number,
  "takeProfit1": number,
  "takeProfit2": number,
  "riskReward": "1:X",
  "reasoning": "2-3 sentence analysis explaining the trade setup",
  "keyObservations": ["observation 1", "observation 2", "observation 3"],
  "invalidation": "price level that invalidates this thesis"
}`;

  const result = await model.generateContent(prompt);
  const text   = result.response.text();
  const match  = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Gemini returned no JSON');

  signalCache = { ...JSON.parse(match[0]), generatedAt: Date.now() };
  signalTs = Date.now();
  return signalCache;
}

function getMockSignal(candles, indicators) {
  const last = candles[candles.length - 1];
  const { rsi, macd, ema } = indicators;
  const bullish = rsi < 60 && macd?.histogram > 0 && ema?.last9 > ema?.last21;
  const sig = bullish ? 'BUY' : rsi > 65 ? 'SELL' : 'HOLD';
  return {
    signal: sig, confidence: 55, bias: bullish ? 'BULLISH' : 'NEUTRAL',
    entry: last.close, stopLoss: +(last.close * (sig === 'BUY' ? 0.9925 : 1.0075)).toFixed(2),
    takeProfit1: +(last.close * (sig === 'BUY' ? 1.005 : 0.995)).toFixed(2),
    takeProfit2: +(last.close * (sig === 'BUY' ? 1.01 : 0.99)).toFixed(2),
    riskReward: '1:1.5',
    reasoning: 'Add your Gemini API key to .env to enable AI-powered analysis. This is a mock signal based on basic indicator readings.',
    keyObservations: [`RSI at ${rsi} — ${rsi > 70 ? 'overbought' : rsi < 30 ? 'oversold' : 'neutral'}`, `MACD histogram: ${macd?.histogram > 0 ? 'positive (bullish)' : 'negative (bearish)'}`, `EMA9 ${ema?.last9 > ema?.last21 ? '>' : '<'} EMA21 — ${ema?.last9 > ema?.last21 ? 'bullish' : 'bearish'} short-term trend`],
    invalidation: `Close ${sig === 'BUY' ? 'below' : 'above'} EMA50 (${ema?.last50?.toFixed(2)})`,
    generatedAt: Date.now(), _mock: true,
  };
}

export async function analyzeSentiment(articles) {
  const genAI = getGenAI();
  if (!genAI) return { overall: 'NEUTRAL', score: 0, summary: 'Add GEMINI_KEY to .env for AI sentiment analysis.', drivers: [], riskEvents: [] };
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const headlines = articles
    .slice(0, 12)
    .map((a, i) => `${i + 1}. [${a.source}] ${a.title}`)
    .join('\n');

  const prompt = `You are a gold market analyst. Analyze these headlines for their impact on XAU/USD sentiment.

${headlines}

Respond with ONLY valid JSON:
{
  "overall": "BULLISH" or "BEARISH" or "NEUTRAL",
  "score": integer from -100 to 100,
  "summary": "2-sentence market narrative",
  "drivers": ["key driver 1", "key driver 2", "key driver 3"],
  "riskEvents": ["upcoming risk or event 1", "upcoming risk or event 2"]
}`;

  const result = await model.generateContent(prompt);
  const text   = result.response.text();
  const match  = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Gemini sentiment: no JSON');
  return JSON.parse(match[0]);
}
