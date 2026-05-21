function RSIGauge({ value }) {
  if (value == null) return null;
  const zone = value >= 70 ? 'Overbought' : value <= 30 ? 'Oversold' : value >= 55 ? 'Bullish' : value <= 45 ? 'Bearish' : 'Neutral';
  const color = value >= 70 ? '#f85149' : value <= 30 ? '#3fb950' : value >= 55 ? '#3fb950' : value <= 45 ? '#f85149' : '#8b949e';
  const pct   = Math.min(Math.max(value, 0), 100);

  return (
    <div className="bg-surface-1 border border-border rounded-lg p-4">
      <div className="flex justify-between items-center mb-3">
        <span className="text-xs text-neutral-500 font-mono uppercase">RSI (14)</span>
        <span className="text-xs px-2 py-0.5 rounded font-mono" style={{ color, background: color + '20' }}>{zone}</span>
      </div>
      <div className="flex items-end gap-3">
        <span className="text-3xl font-mono font-bold" style={{ color }}>{value}</span>
        <div className="flex-1 mb-2">
          <div className="w-full h-2 rounded-full overflow-hidden relative" style={{ background: 'linear-gradient(to right, #3fb950, #f0c040, #f85149)' }}>
            <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-surface shadow-lg transition-all duration-500"
                 style={{ left: `calc(${pct}% - 6px)`, background: color }} />
          </div>
          <div className="flex justify-between text-[9px] text-neutral-600 mt-1 font-mono">
            <span>0</span><span>30</span><span>50</span><span>70</span><span>100</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function MACDPanel({ macd }) {
  if (!macd) return null;
  const isBull = macd.histogram > 0;
  const maxH   = Math.abs(macd.histogram) * 2 || 1;

  return (
    <div className="bg-surface-1 border border-border rounded-lg p-4">
      <div className="flex justify-between items-center mb-3">
        <span className="text-xs text-neutral-500 font-mono uppercase">MACD (12/26/9)</span>
        {macd.crossover && (
          <span className={`text-xs px-2 py-0.5 rounded font-mono ${macd.crossover === 'bull' ? 'bg-bull/10 text-bull' : 'bg-bear/10 text-bear'}`}>
            ⚡ {macd.crossover === 'bull' ? 'Bull Cross' : 'Bear Cross'}
          </span>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2 mb-3">
        {[
          { label: 'MACD',   value: macd.macd,      color: '#58a6ff' },
          { label: 'Signal', value: macd.signal,    color: '#f0883e' },
          { label: 'Hist',   value: macd.histogram, color: macd.histogram > 0 ? '#3fb950' : '#f85149' },
        ].map(({ label, value, color }) => (
          <div key={label} className="text-center">
            <div className="text-[9px] text-neutral-600 mb-1">{label}</div>
            <div className="text-sm font-mono font-semibold" style={{ color }}>
              {value > 0 ? '+' : ''}{value?.toFixed(3)}
            </div>
          </div>
        ))}
      </div>
      {/* Mini histogram bar */}
      <div className="flex items-center justify-center gap-0.5 h-6">
        {[-3,-2,-1,0,1,2,3].map(i => {
          const h  = i === 0 ? Math.abs(macd.histogram) / maxH * 24 : Math.max(4, 24 - Math.abs(i) * 3);
          const c  = isBull ? '#3fb950' : '#f85149';
          const op = Math.max(0.2, 1 - Math.abs(i) * 0.2);
          return <div key={i} className="w-2 rounded-sm" style={{ height: `${h}px`, background: c, opacity: op }} />;
        })}
      </div>
    </div>
  );
}

function BBPanel({ bb, price }) {
  if (!bb) return null;
  const pctB = bb.pctB;
  const zone = pctB > 100 ? 'Above Upper' : pctB > 80 ? 'Near Upper' : pctB < 0 ? 'Below Lower' : pctB < 20 ? 'Near Lower' : 'Middle';
  const color = pctB > 80 || pctB > 100 ? '#f85149' : pctB < 20 || pctB < 0 ? '#3fb950' : '#8b949e';

  return (
    <div className="bg-surface-1 border border-border rounded-lg p-4">
      <div className="flex justify-between items-center mb-3">
        <span className="text-xs text-neutral-500 font-mono uppercase">Bollinger Bands (20,2)</span>
        <span className="text-xs font-mono" style={{ color }}>{zone}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        {[
          { label: 'Upper', value: bb.upper,  color: '#f85149' },
          { label: 'Mid',   value: bb.middle, color: '#8b949e' },
          { label: 'Price', value: price,     color: '#f0c040', bold: true },
          { label: 'Lower', value: bb.lower,  color: '#3fb950' },
        ].map(({ label, value, color, bold }) => (
          <div key={label} className="flex items-center gap-3">
            <span className="text-[10px] text-neutral-600 w-10 shrink-0">{label}</span>
            <div className="flex-1 h-0.5 bg-surface-3 rounded">
              <div className="h-full rounded" style={{ width: `${Math.min(Math.max((value - bb.lower) / (bb.upper - bb.lower) * 100, 0), 100)}%`, background: color }} />
            </div>
            <span className={`text-xs font-mono w-16 text-right ${bold ? 'font-bold text-gold' : 'text-neutral-400'}`}>
              {value?.toFixed(2)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 text-[10px] text-neutral-600 font-mono">%B: <span style={{ color }}>{pctB?.toFixed(1)}%</span></div>
    </div>
  );
}

function StochRSIPanel({ stochRSI }) {
  if (!stochRSI || stochRSI.k == null) return null;
  const { k, d } = stochRSI;
  const zone = k > 80 ? 'Overbought' : k < 20 ? 'Oversold' : 'Neutral';
  const color = k > 80 ? '#f85149' : k < 20 ? '#3fb950' : '#8b949e';

  return (
    <div className="bg-surface-1 border border-border rounded-lg p-4">
      <div className="flex justify-between items-center mb-3">
        <span className="text-xs text-neutral-500 font-mono uppercase">Stoch RSI</span>
        <span className="text-xs font-mono" style={{ color }}>{zone}</span>
      </div>
      <div className="flex gap-4 items-end">
        <div>
          <div className="text-[10px] text-neutral-600 mb-1">%K</div>
          <div className="text-2xl font-mono font-bold" style={{ color }}>{k}</div>
        </div>
        <div>
          <div className="text-[10px] text-neutral-600 mb-1">%D</div>
          <div className="text-xl font-mono font-semibold text-[#f0883e]">{d}</div>
        </div>
        <div className="flex-1 mb-1">
          <div className="w-full h-1.5 bg-surface-3 rounded-full overflow-hidden">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${k}%`, background: color }} />
          </div>
        </div>
      </div>
    </div>
  );
}

function EMAStatus({ ema, price }) {
  if (!ema) return null;
  const bullish = ema.last9 > ema.last21 && ema.last21 > ema.last50;
  const bearish = ema.last9 < ema.last21 && ema.last21 < ema.last50;
  const trend = bullish ? 'Bullish Stack' : bearish ? 'Bearish Stack' : 'Mixed';
  const color = bullish ? '#3fb950' : bearish ? '#f85149' : '#8b949e';

  return (
    <div className="bg-surface-1 border border-border rounded-lg p-4">
      <div className="flex justify-between items-center mb-3">
        <span className="text-xs text-neutral-500 font-mono uppercase">EMA Trend</span>
        <span className="text-xs font-mono px-2 py-0.5 rounded" style={{ color, background: color + '20' }}>{trend}</span>
      </div>
      <div className="flex gap-3">
        {[
          { label: 'EMA9',  value: ema.last9,  color: '#f0883e' },
          { label: 'EMA21', value: ema.last21, color: '#58a6ff' },
          { label: 'EMA50', value: ema.last50, color: '#bc8cff' },
        ].map(({ label, value, color }) => (
          <div key={label} className="flex-1 text-center bg-surface-2 rounded-md py-2">
            <div className="text-[9px] mb-1" style={{ color }}>{label}</div>
            <div className="text-xs font-mono text-neutral-300">{value?.toFixed(2)}</div>
            <div className={`text-[9px] mt-1 ${price > value ? 'text-bull' : 'text-bear'}`}>
              {price > value ? '▲ above' : '▼ below'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function IndicatorBar({ indicators, price }) {
  if (!indicators) return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
      {[1,2,3,4,5].map(i => <div key={i} className="bg-surface-1 border border-border rounded-lg h-28 animate-pulse" />)}
    </div>
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
      <RSIGauge value={indicators.rsi} />
      <MACDPanel macd={indicators.macd} />
      <BBPanel bb={indicators.bb} price={price} />
      <StochRSIPanel stochRSI={indicators.stochRSI} />
      <EMAStatus ema={indicators.ema} price={price} />
    </div>
  );
}
