export default function SignalPanel({ signal, onRefresh }) {
  if (!signal) {
    return (
      <div className="bg-surface-1 border border-border rounded-lg p-5 flex flex-col items-center justify-center gap-3 min-h-[300px]">
        <div className="w-8 h-8 border-2 border-gold border-t-transparent rounded-full animate-spin" />
        <p className="text-neutral-500 text-sm">Generating AI signal…</p>
      </div>
    );
  }

  const { signal: sig, confidence, bias, entry, stopLoss, takeProfit1, takeProfit2,
          riskReward, reasoning, keyObservations, invalidation, generatedAt } = signal;

  const isBuy  = sig === 'BUY';
  const isSell = sig === 'SELL';
  const color  = isBuy ? 'bull' : isSell ? 'bear' : 'neutral';
  const colorHex = isBuy ? '#3fb950' : isSell ? '#f85149' : '#8b949e';
  const glowClass = isBuy ? 'glow-bull' : isSell ? 'glow-bear' : 'glow-hold';
  const bgClass   = isBuy ? 'bg-bull/10 border-bull/30' : isSell ? 'bg-bear/10 border-bear/30' : 'bg-neutral-800/40 border-border';

  const since = generatedAt ? Math.round((Date.now() - generatedAt) / 1000 / 60) : null;

  return (
    <div className={`border rounded-lg overflow-hidden ${bgClass} ${glowClass}`}>
      {/* Signal header */}
      <div className="px-5 pt-5 pb-4 border-b border-white/5">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-neutral-500 font-mono uppercase tracking-wider">AI Signal · Gemini</span>
          <button onClick={onRefresh}
                  className="text-[10px] text-neutral-500 hover:text-neutral-300 transition-colors px-2 py-0.5 rounded border border-border hover:border-neutral-500">
            ↻ Refresh
          </button>
        </div>
        <div className="flex items-center gap-3 mt-3">
          <span className="text-4xl font-bold font-mono" style={{ color: colorHex }}>{sig}</span>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-neutral-500">Confidence</span>
            <div className="flex items-center gap-2">
              <div className="w-24 h-1.5 bg-surface-3 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-500"
                     style={{ width: `${confidence}%`, background: colorHex }} />
              </div>
              <span className="text-sm font-mono font-semibold" style={{ color: colorHex }}>{confidence}%</span>
            </div>
          </div>
        </div>
        <span className={`inline-block mt-2 text-xs px-2 py-0.5 rounded font-mono
          ${bias === 'BULLISH' ? 'bg-bull/10 text-bull' : bias === 'BEARISH' ? 'bg-bear/10 text-bear' : 'bg-neutral-700 text-neutral-400'}`}>
          {bias}
        </span>
      </div>

      {/* Levels */}
      <div className="px-5 py-4 grid grid-cols-2 gap-3 border-b border-white/5">
        {[
          { label: 'Entry',    value: entry,        color: '#e6edf3' },
          { label: 'Stop Loss', value: stopLoss,    color: '#f85149' },
          { label: 'TP1',      value: takeProfit1,  color: '#3fb950' },
          { label: 'TP2',      value: takeProfit2,  color: '#58a6ff' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-surface-2 rounded-md px-3 py-2">
            <div className="text-[10px] text-neutral-500 uppercase mb-1">{label}</div>
            <div className="font-mono font-semibold text-sm" style={{ color }}>
              ${value?.toFixed(2) ?? '—'}
            </div>
          </div>
        ))}
      </div>

      {/* Risk/Reward */}
      {riskReward && (
        <div className="px-5 py-2 border-b border-white/5 text-xs font-mono text-neutral-400">
          Risk/Reward: <span className="text-gold font-semibold">{riskReward}</span>
        </div>
      )}

      {/* Reasoning */}
      <div className="px-5 py-4 border-b border-white/5">
        <div className="text-[10px] text-neutral-500 uppercase mb-2 tracking-wider">Analysis</div>
        <p className="text-sm text-neutral-300 leading-relaxed">{reasoning}</p>
      </div>

      {/* Key observations */}
      {keyObservations?.length > 0 && (
        <div className="px-5 py-4 border-b border-white/5">
          <div className="text-[10px] text-neutral-500 uppercase mb-2 tracking-wider">Key Levels</div>
          <ul className="space-y-1.5">
            {keyObservations.map((obs, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-neutral-400">
                <span style={{ color: colorHex }} className="mt-0.5 shrink-0">›</span>
                {obs}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Invalidation + timestamp */}
      <div className="px-5 py-3 text-[11px] text-neutral-600 flex justify-between">
        <span>Invalidation: <span className="text-neutral-500">{invalidation ?? '—'}</span></span>
        {since !== null && <span>{since === 0 ? 'just now' : `${since}m ago`}</span>}
      </div>
    </div>
  );
}
