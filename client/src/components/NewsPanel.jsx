function SentimentArc({ score }) {
  // score: -100 to +100 → angle 0° to 180°
  const clamped = Math.max(-100, Math.min(100, score ?? 0));
  const angle   = ((clamped + 100) / 200) * 180; // 0–180°
  const rad     = (angle - 90) * (Math.PI / 180);
  const r       = 40;
  const cx      = 55, cy = 52;
  const nx      = cx + r * Math.cos(rad);
  const ny      = cy + r * Math.sin(rad);
  const color   = clamped > 20 ? '#3fb950' : clamped < -20 ? '#f85149' : '#f0c040';

  return (
    <svg width="110" height="60" viewBox="0 0 110 60">
      {/* Background arc */}
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke="#21262d" strokeWidth="8" strokeLinecap="round" />
      {/* Colored arc */}
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${nx} ${ny}`} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" />
      {/* Needle */}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={color} strokeWidth="2" strokeLinecap="round" />
      <circle cx={cx} cy={cy} r="4" fill={color} />
      {/* Labels */}
      <text x="10" y="58" fontSize="8" fill="#484f58" fontFamily="mono">BEAR</text>
      <text x="82" y="58" fontSize="8" fill="#484f58" fontFamily="mono">BULL</text>
    </svg>
  );
}

function SentimentBadge({ overall }) {
  const cfg = {
    BULLISH:  { color: '#3fb950', bg: '#3fb95015', icon: '↑' },
    BEARISH:  { color: '#f85149', bg: '#f8514915', icon: '↓' },
    NEUTRAL:  { color: '#f0c040', bg: '#f0c04015', icon: '→' },
  }[overall] || { color: '#8b949e', bg: '#8b949e15', icon: '·' };

  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono font-semibold"
          style={{ color: cfg.color, background: cfg.bg }}>
      {cfg.icon} {overall}
    </span>
  );
}

export default function NewsPanel({ news }) {
  if (!news) return (
    <div className="bg-surface-1 border border-border rounded-lg p-5">
      <div className="text-xs text-neutral-500 mb-3 font-mono uppercase">News & Sentiment</div>
      <div className="animate-pulse space-y-2">
        {[1,2,3].map(i => <div key={i} className="h-12 bg-surface-2 rounded" />)}
      </div>
    </div>
  );

  const { articles, sentiment } = news;
  const score = sentiment?.score ?? 0;

  const timeAgo = (iso) => {
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (diff < 3600) return `${Math.round(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.round(diff / 3600)}h ago`;
    return `${Math.round(diff / 86400)}d ago`;
  };

  return (
    <div className="bg-surface-1 border border-border rounded-lg overflow-hidden">
      {/* Sentiment header */}
      <div className="px-5 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <SentimentArc score={score} />
          <div>
            <div className="text-xs text-neutral-500 font-mono uppercase mb-1">Market Sentiment</div>
            <SentimentBadge overall={sentiment?.overall} />
            <div className="text-xs font-mono text-neutral-500 mt-1">Score: {score > 0 ? '+' : ''}{score}</div>
          </div>
        </div>
        <div className="flex-1">
          <p className="text-sm text-neutral-300 leading-relaxed">{sentiment?.summary}</p>
          {sentiment?.drivers?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {sentiment.drivers.map((d, i) => (
                <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-surface-2 border border-border text-neutral-400 font-mono">{d}</span>
              ))}
            </div>
          )}
          {sentiment?.riskEvents?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              <span className="text-[10px] text-neutral-600 font-mono">⚠</span>
              {sentiment.riskEvents.map((e, i) => (
                <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-[#f0c04010] border border-[#f0c04030] text-[#f0c040] font-mono">{e}</span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Articles */}
      <div className="divide-y divide-border">
        {articles?.map((article, i) => (
          <a key={i} href={article.url} target="_blank" rel="noopener noreferrer"
             className="news-card flex items-start gap-3 px-5 py-3 cursor-pointer block">
            <div className="shrink-0 w-1 h-full self-stretch mt-1">
              <div className="w-1 h-full min-h-8 rounded-full" style={{ background: score > 0 ? '#3fb950' : score < 0 ? '#f85149' : '#f0c040', opacity: 0.5 }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-neutral-200 leading-snug line-clamp-2">{article.title}</p>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-[10px] text-neutral-600 font-mono">{article.source}</span>
                <span className="text-[10px] text-neutral-700">·</span>
                <span className="text-[10px] text-neutral-600 font-mono">{timeAgo(article.publishedAt)}</span>
              </div>
            </div>
            <span className="text-neutral-600 text-sm shrink-0">↗</span>
          </a>
        ))}
      </div>

      <div className="px-5 py-2 text-[10px] text-neutral-700 font-mono border-t border-border">
        Sentiment analysis by Gemini AI · refreshes every 15 min
      </div>
    </div>
  );
}
