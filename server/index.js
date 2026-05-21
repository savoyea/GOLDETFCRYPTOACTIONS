import nodeFetch, { Headers, Request, Response } from 'node-fetch';
if (!globalThis.fetch)    globalThis.fetch    = nodeFetch;
if (!globalThis.Headers)  globalThis.Headers  = Headers;
if (!globalThis.Request)  globalThis.Request  = Request;
if (!globalThis.Response) globalThis.Response = Response;
import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../.env') });
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { startGoldPolling } from './services/goldService.js';
import { fetchHistorical } from './services/twelveData.js';
import { computeAll } from './services/technicals.js';
import { generateSignal } from './services/geminiService.js';
import { fetchNewsWithSentiment } from './services/newsService.js';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());

app.get('/api/historical', async (req, res) => {
  try {
    const { interval = '5min', outputsize = 200 } = req.query;
    const candles = await fetchHistorical('XAU/USD', interval, +outputsize);
    const indicators = computeAll(candles);
    res.json({ candles, indicators });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/signal', async (req, res) => {
  try {
    const candles = await fetchHistorical('XAU/USD', '5min', 200);
    const indicators = computeAll(candles);
    const signal = await generateSignal(candles, indicators);
    res.json(signal);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/news', async (req, res) => {
  try {
    const news = await fetchNewsWithSentiment();
    res.json(news);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Refresh signal every 5min and broadcast
let latestSignal = null;
async function refreshSignal() {
  try {
    const candles = await fetchHistorical('XAU/USD', '5min', 200);
    const indicators = computeAll(candles);
    const signal = await generateSignal(candles, indicators, true);
    latestSignal = signal;
    io.emit('signal:update', signal);
    console.log('[Signal]', signal.signal, signal.confidence + '%');
  } catch (e) {
    console.error('[Signal error]', e.message);
  }
}

// Refresh news every 15min and broadcast
async function refreshNews() {
  try {
    const news = await fetchNewsWithSentiment(true);
    io.emit('news:update', news);
    console.log('[News] refreshed', news.articles.length, 'articles');
  } catch (e) {
    console.error('[News error]', e.message);
  }
}

io.on('connection', async (socket) => {
  console.log('Client connected:', socket.id);
  // Send current signal immediately on connect
  if (latestSignal) socket.emit('signal:update', latestSignal);
  socket.on('disconnect', () => console.log('Client disconnected:', socket.id));
});

startGoldPolling(io);
setTimeout(refreshSignal, 8000); // Wait 8s so cache is warm from first client request
setInterval(refreshSignal, 5 * 60 * 1000);
setTimeout(refreshNews, 5000);
setInterval(refreshNews, 15 * 60 * 1000);

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`\n🟡 Gold AI Tracker server running on http://localhost:${PORT}\n`);
});
