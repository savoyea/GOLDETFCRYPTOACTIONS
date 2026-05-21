import { useState, useEffect, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = 'http://localhost:3001';
const INTERVALS = {
  '1m':  { interval: '1min',  outputsize: 200 },
  '5m':  { interval: '5min',  outputsize: 200 },
  '15m': { interval: '15min', outputsize: 200 },
  '1H':  { interval: '1h',    outputsize: 168 },
  '4H':  { interval: '4h',    outputsize: 120 },
  '1D':  { interval: '1day',  outputsize: 90  },
};

export function useGoldData() {
  const [candles,    setCandles]    = useState([]);
  const [indicators, setIndicators] = useState(null);
  const [livePrice,  setLivePrice]  = useState(null);
  const [signal,     setSignal]     = useState(null);
  const [news,       setNews]       = useState(null);
  const [tf,         setTf]         = useState('5m');
  const [loading,    setLoading]    = useState(true);
  const [connected,  setConnected]  = useState(false);
  const [error,      setError]      = useState(null);

  const socketRef   = useRef(null);
  const candlesRef  = useRef([]);
  const tfRef       = useRef(tf);
  tfRef.current = tf;

  // Fetch historical + indicators
  const fetchHistorical = useCallback(async (timeframe) => {
    const cfg = INTERVALS[timeframe];
    if (!cfg) return;
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`/api/historical?interval=${cfg.interval}&outputsize=${cfg.outputsize}`);
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      candlesRef.current = data.candles;
      setCandles(data.candles);
      setIndicators(data.indicators);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch signal
  const fetchSignal = useCallback(async () => {
    try {
      const res  = await fetch('/api/signal');
      const data = await res.json();
      if (!data.error) setSignal(data);
    } catch { /* silent */ }
  }, []);

  // Fetch news
  const fetchNews = useCallback(async () => {
    try {
      const res  = await fetch('/api/news');
      const data = await res.json();
      if (!data.error) setNews(data);
    } catch { /* silent */ }
  }, []);

  // WebSocket setup
  useEffect(() => {
    const socket = io(SOCKET_URL, { transports: ['websocket'] });
    socketRef.current = socket;

    socket.on('connect',    () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('gold:price', (data) => {
      setLivePrice(data);
    });

    socket.on('signal:update', (s) => setSignal(s));
    socket.on('news:update',   (n) => setNews(n));

    return () => socket.disconnect();
  }, []);

  // Initial data fetch
  useEffect(() => {
    fetchHistorical(tf);
    fetchSignal();
    fetchNews();
  }, []);

  // Re-fetch when timeframe changes
  useEffect(() => {
    fetchHistorical(tf);
  }, [tf]);

  return {
    candles, indicators, livePrice, signal, news,
    tf, setTf, loading, connected, error,
    refetchSignal: fetchSignal,
  };
}
