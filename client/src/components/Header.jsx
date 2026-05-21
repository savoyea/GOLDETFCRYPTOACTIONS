export default function Header({ livePrice, connected }) {
  const price  = livePrice?.price;
  const chPct  = livePrice?.changePct;
  const isUp   = chPct >= 0;

  return (
    <header className="flex items-center gap-4 px-6 py-3 border-b border-border bg-surface-1 sticky top-0 z-50">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold font-mono"
             style={{ background: 'linear-gradient(135deg, #f0c040, #b8902a)' }}>
          XAU
        </div>
        <div>
          <div className="text-sm font-semibold text-white leading-tight">Gold AI Tracker</div>
          <div className="text-[10px] text-neutral-500 leading-tight">XAU/USD · Gemini AI signals</div>
        </div>
      </div>

      <div className="w-px h-8 bg-border mx-2" />

      {/* Live price */}
      <div className="flex items-center gap-3">
        {price ? (
          <>
            <span className="text-2xl font-mono font-semibold text-gold">
              ${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className={`text-sm font-mono font-medium px-2 py-0.5 rounded ${isUp ? 'text-bull bg-bull/10' : 'text-bear bg-bear/10'}`}>
              {isUp ? '+' : ''}{chPct?.toFixed(2)}%
            </span>
            {livePrice.ask && (
              <span className="text-xs text-neutral-500 font-mono">
                A: {livePrice.ask?.toFixed(2)} · B: {livePrice.bid?.toFixed(2)}
              </span>
            )}
          </>
        ) : (
          <span className="text-neutral-500 font-mono text-lg">Loading…</span>
        )}
      </div>

      <div className="flex-1" />

      {/* Connection status */}
      <div className="flex items-center gap-2 text-xs">
        <span className={`w-2 h-2 rounded-full ${connected ? 'bg-bull pulse-gold' : 'bg-bear'}`}
              style={connected ? { animation: 'pulse-gold 2s ease-in-out infinite' } : {}} />
        <span className={connected ? 'text-bull' : 'text-bear'}>
          {connected ? 'LIVE' : 'OFFLINE'}
        </span>
      </div>
    </header>
  );
}
