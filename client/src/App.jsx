import { useGoldData } from './hooks/useGoldData';
import Header      from './components/Header';
import GoldChart   from './components/GoldChart';
import SignalPanel from './components/SignalPanel';
import IndicatorBar from './components/IndicatorBar';
import NewsPanel   from './components/NewsPanel';

const TFS = ['1m', '5m', '15m', '1H', '4H', '1D'];

export default function App() {
  const {
    candles, indicators, livePrice, signal, news,
    tf, setTf, loading, connected, error, refetchSignal,
  } = useGoldData();

  const price = livePrice?.price ?? candles?.[candles.length - 1]?.close;

  return (
    <div className="min-h-screen bg-surface text-white flex flex-col">
      <Header livePrice={livePrice} connected={connected} />

      <main className="flex-1 max-w-[1600px] mx-auto w-full px-4 py-4 flex flex-col gap-4">
        {/* Timeframe selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-600 font-mono mr-1">TIMEFRAME</span>
          {TFS.map(t => (
            <button key={t} onClick={() => setTf(t)}
                    className={`px-3 py-1 rounded text-xs font-mono transition-all ${
                      tf === t
                        ? 'bg-gold/15 text-gold border border-gold/40'
                        : 'text-neutral-500 border border-border hover:border-neutral-500 hover:text-neutral-300'
                    }`}>
              {t}
            </button>
          ))}
          {loading && <span className="text-xs text-neutral-600 font-mono ml-2 animate-pulse">loading…</span>}
          {error   && <span className="text-xs text-bear font-mono ml-2">⚠ {error}</span>}
        </div>

        {/* Chart + Signal */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4">
          <div className="min-w-0">
            {loading && !candles.length ? (
              <div className="bg-surface-1 border border-border rounded-lg flex items-center justify-center" style={{ height: 520 }}>
                <div className="flex flex-col items-center gap-3">
                  <div className="w-10 h-10 border-2 border-gold border-t-transparent rounded-full animate-spin" />
                  <span className="text-neutral-500 text-sm font-mono">Fetching XAU/USD data…</span>
                </div>
              </div>
            ) : (
              <GoldChart candles={candles} indicators={indicators} livePrice={livePrice} tf={tf} />
            )}
          </div>
          <SignalPanel signal={signal} onRefresh={refetchSignal} />
        </div>

        {/* Indicators */}
        <section>
          <div className="text-[10px] text-neutral-600 font-mono uppercase tracking-widest mb-2">Technical Indicators</div>
          <IndicatorBar indicators={indicators} price={price} />
        </section>

        {/* News */}
        <section>
          <div className="text-[10px] text-neutral-600 font-mono uppercase tracking-widest mb-2">News & AI Sentiment</div>
          <NewsPanel news={news} />
        </section>

        <footer className="text-center text-[10px] text-neutral-700 font-mono py-2">
          XAU/USD · gold-api.com · TwelveData · Google Gemini · NewsAPI
        </footer>
      </main>
    </div>
  );
}
