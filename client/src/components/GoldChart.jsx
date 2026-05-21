import { useEffect, useRef, useCallback } from 'react';
import { createChart, CrosshairMode, LineStyle } from 'lightweight-charts';

const TF_SECONDS = { '1m': 60, '5m': 300, '15m': 900, '1H': 3600, '4H': 14400, '1D': 86400 };

// Zone styles
const ZONE_STYLE = {
  OB: {
    bull: { fill: 'rgba(63,185,80,0.14)',  border: 'rgba(63,185,80,0.8)',  label: '🟢 OB' },
    bear: { fill: 'rgba(248,81,73,0.14)', border: 'rgba(248,81,73,0.8)', label: '🔴 OB' },
  },
  FVG: {
    bull: { fill: 'rgba(88,166,255,0.10)',  border: 'rgba(88,166,255,0.7)',  label: 'FVG ↑' },
    bear: { fill: 'rgba(240,136,62,0.10)', border: 'rgba(240,136,62,0.7)', label: 'FVG ↓' },
  },
};

export default function GoldChart({ candles, indicators, livePrice, tf }) {
  const containerRef  = useRef(null);
  const overlayRef    = useRef(null);
  const chartRef      = useRef(null);
  const seriesRef     = useRef({});
  const linesRef      = useRef([]);
  const lastCandleRef = useRef(null);
  const zonesDataRef  = useRef(null);

  // ── Chart init ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current || chartRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: { background: { color: '#0d1117' }, textColor: '#8b949e' },
      grid:   { vertLines: { color: '#161b22' }, horzLines: { color: '#161b22' } },
      crosshair: { mode: CrosshairMode.Normal, vertLine: { color: '#484f58' }, horzLine: { color: '#484f58' } },
      rightPriceScale: { borderColor: '#21262d', scaleMargins: { top: 0.08, bottom: 0.08 } },
      timeScale: { borderColor: '#21262d', timeVisible: true, secondsVisible: false },
    });

    chartRef.current = chart;

    seriesRef.current.candle = chart.addCandlestickSeries({
      upColor: '#3fb950', downColor: '#f85149',
      borderUpColor: '#3fb950', borderDownColor: '#f85149',
      wickUpColor: '#3fb950', wickDownColor: '#f85149',
    });
    seriesRef.current.ema9  = chart.addLineSeries({ color: '#f0883e', lineWidth: 1, title: 'EMA9',  priceLineVisible: false, lastValueVisible: false });
    seriesRef.current.ema21 = chart.addLineSeries({ color: '#58a6ff', lineWidth: 1, title: 'EMA21', priceLineVisible: false, lastValueVisible: false });
    seriesRef.current.ema50 = chart.addLineSeries({ color: '#bc8cff', lineWidth: 1, title: 'EMA50', priceLineVisible: false, lastValueVisible: false });

    // Redraw overlay on any chart interaction
    const redraw = () => requestAnimationFrame(drawZoneOverlay);
    chart.timeScale().subscribeVisibleLogicalRangeChange(redraw);
    chart.subscribeCrosshairMove(redraw);

    const ro = new ResizeObserver(() => {
      chart.applyOptions({ width: containerRef.current.clientWidth });
      syncOverlaySize();
      requestAnimationFrame(drawZoneOverlay);
    });
    ro.observe(containerRef.current);
    chart._ro = ro;

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = {};
    };
  }, []);

  // ── Overlay canvas sizing ───────────────────────────────────────────────────
  const syncOverlaySize = useCallback(() => {
    const c = overlayRef.current;
    const wrap = containerRef.current;
    if (!c || !wrap) return;
    // Match the chart's drawable area (full size; price scale overlay is handled in draw)
    c.width  = wrap.clientWidth;
    c.height = 480;
  }, []);

  // ── Zone drawing on overlay canvas ─────────────────────────────────────────
  const drawZoneOverlay = useCallback(() => {
    const canvas = overlayRef.current;
    const series = seriesRef.current.candle;
    if (!canvas || !series) return;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const zones = zonesDataRef.current;
    if (!zones) return;

    // Reserve right side for price scale (~65 px) so labels don't overlap it
    const drawWidth = canvas.width - 68;

    const drawZone = (top, bottom, style, labelText, score) => {
      const y1 = series.priceToCoordinate(top);
      const y2 = series.priceToCoordinate(bottom);
      if (y1 === null || y2 === null) return;

      const minY   = Math.min(y1, y2);
      const maxY   = Math.max(y1, y2);
      const height = Math.max(maxY - minY, 3);

      // Fill
      ctx.fillStyle = style.fill;
      ctx.fillRect(0, minY, drawWidth, height);

      // Top & bottom borders (dashed)
      ctx.strokeStyle = style.border;
      ctx.lineWidth   = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(0, minY);  ctx.lineTo(drawWidth, minY);  ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, maxY);  ctx.lineTo(drawWidth, maxY);  ctx.stroke();
      ctx.setLineDash([]);

      // Left accent bar
      ctx.fillStyle = style.border;
      ctx.fillRect(0, minY, 2, height);

      // Label tag
      const tag = score >= 0.4 ? `${labelText} ★` : labelText; // star if confluence boosted
      ctx.font      = 'bold 9px "JetBrains Mono", monospace';
      ctx.fillStyle = style.border;
      const tw = ctx.measureText(tag).width;
      ctx.fillStyle = style.fill.replace(/[\d.]+\)$/, '0.7)');
      ctx.fillRect(4, minY + 2, tw + 8, 14);
      ctx.fillStyle = style.border;
      ctx.fillText(tag, 8, minY + 13);
    };

    const { zones: zoneList, pd } = zones;

    // ── Premium/Discount background (very subtle, always drawn) ──
    if (pd) {
      const eqY = series.priceToCoordinate(pd.equilibrium);
      if (eqY !== null) {
        // Soft red tint above equilibrium (premium)
        ctx.fillStyle = 'rgba(248,81,73,0.025)';
        ctx.fillRect(0, 0, drawWidth, eqY);
        // Soft green tint below (discount)
        ctx.fillStyle = 'rgba(63,185,80,0.025)';
        ctx.fillRect(0, eqY, drawWidth, canvas.height - eqY);

        // Equilibrium line
        ctx.strokeStyle = 'rgba(240,192,64,0.35)';
        ctx.lineWidth   = 1;
        ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(0, eqY); ctx.lineTo(drawWidth, eqY); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = 'bold 9px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(240,192,64,0.55)';
        ctx.fillText('EQ 50%', 4, eqY - 4);

        // OTE zone overlay
        const oteY1 = series.priceToCoordinate(pd.oteZone.top);
        const oteY2 = series.priceToCoordinate(pd.oteZone.bottom);
        if (oteY1 !== null && oteY2 !== null) {
          const oMin = Math.min(oteY1, oteY2), oMax = Math.max(oteY1, oteY2);
          ctx.fillStyle = 'rgba(63,185,80,0.07)';
          ctx.fillRect(0, oMin, drawWidth, oMax - oMin);
          ctx.font = 'bold 9px "JetBrains Mono", monospace';
          ctx.fillStyle = 'rgba(63,185,80,0.4)';
          ctx.fillText('OTE', 4, oMin + 13);
        }
      }
    }

    // ── Individual zones (OB + FVG) ──
    if (zoneList) {
      // Draw low-score zones first (they'll be behind high-score ones)
      const sorted = [...zoneList].sort((a, b) => a.score - b.score);
      for (const z of sorted) {
        const s = ZONE_STYLE[z.kind]?.[z.type];
        if (!s) continue;
        drawZone(z.top, z.bottom, s, `${s.label} ${z.score.toFixed(2)}`, z.score);
      }
    }
  }, []);

  // ── Load chart data ─────────────────────────────────────────────────────────
  useEffect(() => {
    const s = seriesRef.current;
    if (!s.candle || !candles?.length) return;

    s.candle.setData(candles);
    lastCandleRef.current = candles[candles.length - 1];

    if (indicators?.ema) {
      s.ema9.setData(indicators.ema.series9);
      s.ema21.setData(indicators.ema.series21);
      s.ema50.setData(indicators.ema.series50);
    }

    // Clear old price lines
    linesRef.current.forEach(l => { try { s.candle.removePriceLine(l); } catch {} });
    linesRef.current = [];

    const addLine = (price, color, title, style = LineStyle.Dashed) => {
      const l = s.candle.createPriceLine({ price, color, lineWidth: 1, lineStyle: style, axisLabelVisible: true, title });
      linesRef.current.push(l);
    };

    // S/R lines only (Fib + BB now handled by overlay)
    indicators?.sr?.resistance?.forEach(p => addLine(p, '#f8514980', 'R', LineStyle.Solid));
    indicators?.sr?.support?.forEach(p    => addLine(p, '#3fb95080', 'S', LineStyle.Solid));
    if (indicators?.bb) {
      addLine(indicators.bb.upper,  '#8b949e40', 'BB+');
      addLine(indicators.bb.lower,  '#8b949e40', 'BB-');
    }

    // Store zones data and draw
    zonesDataRef.current = indicators?.zones || null;
    syncOverlaySize();
    requestAnimationFrame(drawZoneOverlay);

    chartRef.current?.timeScale().fitContent();
  }, [candles, indicators]);

  // ── Live candle update ──────────────────────────────────────────────────────
  useEffect(() => {
    const s = seriesRef.current;
    if (!s.candle || !livePrice?.price) return;
    const last = lastCandleRef.current;
    if (!last || typeof last.time !== 'number') return;

    const price   = livePrice.price;
    const barSecs = TF_SECONDS[tf] || 300;
    const nowSec  = Math.floor(Date.now() / 1000);
    const barTime = Math.floor(nowSec / barSecs) * barSecs;

    if (barTime < last.time) return;

    try {
      if (barTime === last.time) {
        s.candle.update({ time: barTime, open: last.open, high: Math.max(last.high, price), low: Math.min(last.low, price), close: price });
      } else {
        s.candle.update({ time: barTime, open: price, high: price, low: price, close: price });
        lastCandleRef.current = { time: barTime, open: price, high: price, low: price, close: price };
      }
    } catch { /* chart not ready */ }
  }, [livePrice]);

  return (
    <div className="bg-surface rounded-lg border border-border overflow-hidden">
      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 px-4 py-2 border-b border-border text-[11px] text-neutral-500 font-mono">
        <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-[#f0883e] inline-block" />EMA9</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-[#58a6ff] inline-block" />EMA21</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-[#bc8cff] inline-block" />EMA50</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-2 bg-[rgba(63,185,80,0.25)] border-l-2 border-[#3fb950] inline-block" />OB Bull</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-2 bg-[rgba(248,81,73,0.25)] border-l-2 border-[#f85149] inline-block" />OB Bear</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-2 bg-[rgba(88,166,255,0.2)] border-l-2 border-[#58a6ff] inline-block" />FVG ↑</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-2 bg-[rgba(240,136,62,0.2)] border-l-2 border-[#f0883e] inline-block" />FVG ↓</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-[rgba(240,192,64,0.5)] inline-block border-t border-dashed border-[rgba(240,192,64,0.5)]" />EQ / OTE</span>
      </div>
      {/* Chart + overlay stacked */}
      <div className="relative" style={{ height: 480 }}>
        <div ref={containerRef} className="absolute inset-0" />
        <canvas
          ref={overlayRef}
          className="absolute inset-0 pointer-events-none"
          style={{ zIndex: 10 }}
        />
      </div>
    </div>
  );
}
