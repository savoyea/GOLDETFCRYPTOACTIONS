/* ══════════════════════════════════════════
   ENGINE.JS — Shared Chart & UI Engine v2
   Pastel design system — requires cache.js
   ══════════════════════════════════════════ */

// Each page must define before calling initTracker():
//   PAGE_CONFIG = { lsKey, label, type, defaultSelection }
//   ITEM_DB     = { SYM: { name, color, cat, icon? } }
//   fetchAllData(selected, tf) => Promise<{[sym]: {klines, price, change, high, low}}>

let selected = [];
let itemData  = {};
let displayMode = 'idx';
let mouseX = null, mouseY = null;
let isLoading = false;
let _refreshTimer = null;

const $ = id => document.getElementById(id);
const fmt   = (v, d = 2)  => (+v).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtUS = (v, d = 2)  => (+v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPrice = v => {
  if (v >= 1000)  return '$' + fmtUS(v, 2);
  if (v >= 1)     return '$' + fmtUS(v, 4);
  if (v >= 0.001) return '$' + fmtUS(v, 6);
  return '$' + (+v).toExponential(2);
};

function saveLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
function loadLS(k, def) { try { const r = JSON.parse(localStorage.getItem(k)); return r !== null ? r : def; } catch { return def; } }

/* ─── INIT ─── */
function initTracker() {
  selected = loadLS(PAGE_CONFIG.lsKey, PAGE_CONFIG.defaultSelection);

  document.querySelectorAll('.tf-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tf-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadAll();
    });
  });

  const cv = $('perfCanvas');
  if (cv) {
    cv.addEventListener('mousemove', e => {
      const r = cv.getBoundingClientRect();
      mouseX = e.clientX - r.left; mouseY = e.clientY - r.top;
      drawChart();
    });
    cv.addEventListener('mouseleave', () => { mouseX = null; mouseY = null; drawChart(); });
  }

  window.addEventListener('resize', debounce(() => { drawChart(); renderCards(); }, 150));

  // Market status badge
  if (typeof renderMarketStatus === 'function') {
    renderMarketStatus();
    setInterval(renderMarketStatus, 60_000);
  }

  // Smart auto-refresh
  scheduleRefresh();

  // First load
  loadAll();
}

function scheduleRefresh() {
  clearTimeout(_refreshTimer);
  const interval = (typeof getTTL === 'function')
    ? getTTL(PAGE_CONFIG.type || 'default')
    : 120_000;
  _refreshTimer = setTimeout(() => { loadAll(); scheduleRefresh(); }, interval);
}

function debounce(fn, ms) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

/* ─── TIMEFRAME ─── */
function getActiveTF() {
  const btn = document.querySelector('.tf-btn.active');
  return btn ? btn.dataset : {};
}

/* ─── LOAD ─── */
async function loadAll() {
  if (isLoading) return;
  isLoading = true;
  showLoading(true);
  const errEl = $('error-msg');
  if (errEl) errEl.style.display = 'none';

  try {
    const tf = getActiveTF();
    itemData = await fetchAllData(selected, tf);
  } catch (e) {
    console.error('loadAll error:', e);
  }

  isLoading = false;
  showLoading(false);

  const stEl = $('status-txt');
  if (stEl) stEl.textContent = new Date().toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit', second:'2-digit' }) + ' · ' + selected.length + ' ' + (PAGE_CONFIG.label || 'items');

  const tfLast = $('tf-last');
  if (tfLast) tfLast.textContent = 'MAJ ' + new Date().toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' });

  renderChips();
  drawChart();
  renderCards();
}

function showLoading(show) {
  const wrap = $('chart-wrap');
  if (!wrap) return;
  const existing = wrap.querySelector('.loading-overlay');
  if (show && !existing) {
    const el = document.createElement('div');
    el.className = 'loading-overlay';
    el.innerHTML = '<div class="spinner"></div>';
    wrap.appendChild(el);
  } else if (!show && existing) {
    existing.remove();
  }
}

/* ─── MODE ─── */
function setMode(m) {
  displayMode = m;
  const abs = $('mode-abs'), idx = $('mode-idx');
  if (abs) abs.classList.toggle('active', m === 'abs');
  if (idx) idx.classList.toggle('active', m === 'idx');
  const sub = $('chart-subtitle');
  if (sub) sub.textContent = m === 'idx'
    ? 'Base 100 au début de la période'
    : 'Prix absolu (USD)';
  drawChart();
}

/* ─── CHIPS ─── */
function renderChips() {
  const bar = $('chips-bar');
  if (!bar) return;
  bar.querySelectorAll('.chip').forEach(c => c.remove());
  const addBtn = bar.querySelector('.add-chip');

  selected.forEach(sym => {
    const db  = ITEM_DB[sym] || { name: sym, color: '#8fa0c8', cat: '—' };
    const d   = itemData[sym];
    const pct = d ? d.change : 0;
    const isUp = pct >= 0;
    const label = sym.replace(/\..+$/, '');

    const chip = document.createElement('div');
    chip.className = 'chip';
    chip.style.cssText = `border-color:${db.color}40;background:${db.color}14;color:${db.color}`;
    chip.innerHTML = `${label} <span class="pct" style="color:${isUp ? 'var(--up)' : 'var(--dn)'}">${isUp ? '+' : ''}${pct.toFixed(2)}%</span><span class="rm" onclick="event.stopPropagation();removeItem('${sym}')">✕</span>`;
    bar.insertBefore(chip, addBtn);
  });
}

function removeItem(sym) {
  selected = selected.filter(s => s !== sym);
  saveLS(PAGE_CONFIG.lsKey, selected);
  delete itemData[sym];
  renderChips(); drawChart(); renderCards();
}

function addItem(sym) {
  if (selected.includes(sym)) return;
  selected.push(sym);
  saveLS(PAGE_CONFIG.lsKey, selected);
  closeAddModal();
  loadAll();
}

/* ─── MODAL ─── */
let filterCat = 'ALL';

function openAddModal() {
  $('add-overlay').style.display = 'block';
  $('item-search').value = '';
  filterCat = 'ALL';
  renderCatFilters();
  renderItemList();
  setTimeout(() => $('item-search').focus(), 50);
}

function closeAddModal() { $('add-overlay').style.display = 'none'; }

function renderCatFilters() {
  const cats = ['ALL', ...new Set(Object.values(ITEM_DB).map(e => e.cat))];
  $('cat-filters').innerHTML = cats.map(c =>
    `<button class="cat-btn ${c === filterCat ? 'active' : ''}" onclick="filterCat='${c}';renderCatFilters();renderItemList()">${c}</button>`
  ).join('');
}

function renderItemList() {
  const f = ($('item-search').value || '').toLowerCase();
  $('item-list').innerHTML = Object.entries(ITEM_DB)
    .filter(([sym, e]) => {
      if (selected.includes(sym)) return false;
      if (filterCat !== 'ALL' && e.cat !== filterCat) return false;
      return !f || e.name.toLowerCase().includes(f) || sym.toLowerCase().includes(f);
    })
    .map(([sym, e]) => `
      <div class="opt-item" onclick="addItem('${sym}')">
        <div class="opt-icon" style="background:${e.color}">${(e.icon || sym).slice(0, 4)}</div>
        <div><div class="opt-name">${e.name}</div><div class="opt-sym">${sym}</div></div>
        <div class="opt-cat">${e.cat}</div>
      </div>
    `).join('') || '<div style="text-align:center;padding:24px;color:var(--txt3);font-size:12px">Aucun résultat</div>';
}

/* ─── CHART ─── */
function drawChart() {
  const cv = $('perfCanvas');
  if (!cv) return;
  const wrap = cv.parentElement, dpr = window.devicePixelRatio || 1;
  const W = wrap.clientWidth - 40, H = cv.offsetHeight || 400;
  if (W < 10) return;

  cv.width = W * dpr; cv.height = H * dpr;
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  if (!selected.length) {
    ctx.fillStyle = 'var(--txt3)'; ctx.font = '14px Outfit'; ctx.textAlign = 'center';
    ctx.fillText('Ajoutez des actifs pour afficher le graphique', W / 2, H / 2);
    return;
  }

  const rM = 70, bM = 28, gW = W - rM, gH = H - bM;
  const series = [];
  let gMin = Infinity, gMax = -Infinity;

  selected.forEach(sym => {
    const d  = itemData[sym];
    if (!d || !d.klines || !d.klines.length) return;
    const db   = ITEM_DB[sym] || { color: '#8fa0c8' };
    const base = d.klines[0].c;
    const pts  = d.klines.map(k => ({
      t: k.t,
      v: displayMode === 'idx' ? (k.c / base) * 100 : k.c
    }));
    pts.forEach(p => { if (p.v < gMin) gMin = p.v; if (p.v > gMax) gMax = p.v; });
    series.push({ sym, color: db.color, pts });
  });

  if (!series.length) return;

  const pad = (gMax - gMin) * .1 || 1;
  gMin -= pad; gMax += pad;
  const rng = gMax - gMin;
  const gY  = v => gH - ((v - gMin) / rng) * gH;
  const ml  = Math.max(...series.map(s => s.pts.length));
  const gX  = i => (i / Math.max(ml - 1, 1)) * gW;

  // Background grid
  ctx.strokeStyle = 'rgba(92,111,224,0.07)'; ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const y = gH * (i / 5);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(gW, y); ctx.stroke();
  }

  // Base-100 reference line
  if (displayMode === 'idx') {
    const y100 = gY(100);
    if (y100 > 0 && y100 < gH) {
      ctx.beginPath(); ctx.setLineDash([5, 4]);
      ctx.moveTo(0, y100); ctx.lineTo(gW, y100);
      ctx.strokeStyle = 'rgba(92,111,224,0.25)'; ctx.stroke(); ctx.setLineDash([]);
      ctx.font = '9px JetBrains Mono'; ctx.fillStyle = 'rgba(92,111,224,0.5)';
      ctx.textAlign = 'left'; ctx.fillText('100', 4, y100 - 4);
    }
  }

  // Series lines
  series.forEach(s => {
    if (s.pts.length < 2) return;
    const lastPt = s.pts[s.pts.length - 1];
    const isUp   = lastPt.v >= s.pts[0].v;

    // Gradient fill
    const grad = ctx.createLinearGradient(0, 0, 0, gH);
    grad.addColorStop(0, s.color + '22');
    grad.addColorStop(1, s.color + '03');
    ctx.beginPath();
    ctx.moveTo(gX(0), gH);
    s.pts.forEach((p, i) => ctx.lineTo(gX(i), gY(p.v)));
    ctx.lineTo(gX(s.pts.length - 1), gH);
    ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();

    // Line
    ctx.beginPath();
    s.pts.forEach((p, i) => i ? ctx.lineTo(gX(i), gY(p.v)) : ctx.moveTo(gX(i), gY(p.v)));
    ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.stroke();

    // End dot
    const lx = gX(s.pts.length - 1), ly = gY(lastPt.v);
    ctx.beginPath(); ctx.arc(lx, ly, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.beginPath(); ctx.arc(lx, ly, 3, 0, Math.PI * 2);
    ctx.fillStyle = s.color; ctx.fill();
  });

  // Y axis panel
  ctx.fillStyle = 'rgba(245,246,255,0.92)'; ctx.fillRect(gW, 0, rM, H);
  ctx.strokeStyle = 'rgba(92,111,224,0.12)';
  ctx.beginPath(); ctx.moveTo(gW, 0); ctx.lineTo(gW, gH); ctx.stroke();
  ctx.font = '9px JetBrains Mono'; ctx.fillStyle = '#8fa0c8'; ctx.textAlign = 'right';
  for (let i = 0; i <= 5; i++) {
    const v = gMin + (rng * (i / 5));
    const label = displayMode === 'idx' ? v.toFixed(1) : fmtPrice(v);
    ctx.fillText(label, gW + rM - 5, gY(v) + 3);
  }

  // X axis labels
  ctx.fillStyle = '#8fa0c8'; ctx.font = '9px JetBrains Mono'; ctx.textAlign = 'center';
  const ref = series[0];
  if (ref && ref.pts.length > 1) {
    const n = Math.min(7, ref.pts.length);
    const tf = getActiveTF();
    const isIntra = tf.interval && (tf.interval.endsWith('m') || tf.interval === '1h');
    for (let i = 0; i < n; i++) {
      const idx = Math.floor((i / (n - 1)) * (ref.pts.length - 1));
      const d   = new Date(ref.pts[idx].t);
      const lbl = isIntra
        ? d.getHours().toString().padStart(2,'0') + ':' + d.getMinutes().toString().padStart(2,'0')
        : d.getDate().toString().padStart(2,'0') + '/' + (d.getMonth()+1).toString().padStart(2,'0');
      ctx.fillText(lbl, gX(idx), gH + 17);
    }
  }

  // Crosshair + tooltip
  if (mouseX !== null && mouseY !== null && mouseX < gW && mouseY < gH) {
    ctx.beginPath(); ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(92,111,224,0.3)';
    ctx.moveTo(0, mouseY); ctx.lineTo(gW, mouseY);
    ctx.moveTo(mouseX, 0); ctx.lineTo(mouseX, gH);
    ctx.stroke(); ctx.setLineDash([]);

    // Y label
    const hv = gMin + ((gH - mouseY) / gH) * rng;
    ctx.fillStyle = 'rgba(255,255,255,0.97)';
    ctx.strokeStyle = 'rgba(92,111,224,0.2)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(gW + 2, mouseY - 10, rM - 4, 20, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1a2148'; ctx.font = 'bold 9px JetBrains Mono'; ctx.textAlign = 'right';
    ctx.fillText(displayMode === 'idx' ? hv.toFixed(1) : fmtPrice(hv), gW + rM - 5, mouseY + 3);

    // X time label
    if (ref) {
      const hI = Math.round((mouseX / gW) * (ref.pts.length - 1));
      const hp = ref.pts[Math.max(0, Math.min(ref.pts.length - 1, hI))];
      if (hp) {
        const d = new Date(hp.t), tf = getActiveTF();
        const isIntra = tf.interval && (tf.interval.endsWith('m') || tf.interval === '1h');
        const tl = isIntra
          ? d.getHours().toString().padStart(2,'0') + ':' + d.getMinutes().toString().padStart(2,'0')
          : d.getDate().toString().padStart(2,'0') + '/' + (d.getMonth()+1).toString().padStart(2,'0');
        const tw = ctx.measureText(tl).width;
        ctx.fillStyle = 'rgba(255,255,255,0.97)';
        ctx.strokeStyle = 'rgba(92,111,224,0.2)';
        ctx.beginPath(); ctx.roundRect(mouseX - tw/2 - 7, gH + 2, tw + 14, 17, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1a2148'; ctx.textAlign = 'center';
        ctx.fillText(tl, mouseX, gH + 13);
      }

      // Values tooltip
      const tips = series.map(s => {
        const idx = Math.max(0, Math.min(s.pts.length - 1, hI));
        const p   = s.pts[idx];
        const lbl = displayMode === 'idx' ? `${s.sym.replace(/\..+$/,'')}: ${p.v.toFixed(2)}` : `${s.sym.replace(/\..+$/,'')}: ${fmtPrice(p.v)}`;
        return { label: lbl, color: s.color };
      });

      if (tips.length) {
        ctx.font = 'bold 10px JetBrains Mono';
        const maxTw = Math.max(...tips.map(t => ctx.measureText(t.label).width));
        const tW = maxTw + 24, tH = tips.length * 18 + 14;
        const tX = mouseX + 18 > gW - tW - 20 ? mouseX - tW - 14 : mouseX + 14;
        const tY = Math.min(mouseY - 4, gH - tH - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.98)'; ctx.strokeStyle = 'rgba(92,111,224,0.2)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(tX, tY, tW, tH, 8); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'left';
        tips.forEach((t, i) => { ctx.fillStyle = t.color; ctx.fillText(t.label, tX + 12, tY + 16 + i * 18); });
      }
    }
  }

  const pts = $('chart-pts');
  if (pts) pts.textContent = ml + ' pts';
}

/* ─── CARDS ─── */
function renderCards() {
  const grid = $('grid-cards');
  if (!grid) return;

  grid.innerHTML = selected.map(sym => {
    const db  = ITEM_DB[sym] || { name: sym, color: '#8fa0c8', cat: '—', icon: sym };
    const d   = itemData[sym];
    if (!d) return '';
    const isUp  = d.change >= 0;
    const label = sym.replace(/\..+$/, '');

    return `
    <div class="item-card" style="--card-accent:${db.color}">
      <div class="card-top">
        <div class="card-icon" style="background:${db.color}">${(db.icon || sym).slice(0,4)}</div>
        <div class="card-info">
          <div class="card-name">${db.name}</div>
          <div class="card-sym">${label}</div>
        </div>
        <span class="pill ${isUp ? 'up' : 'dn'}">${isUp?'+':''}${d.change.toFixed(2)}%</span>
      </div>
      <div class="card-price">${fmtPrice(d.price)}</div>
      <div class="card-row"><span class="card-label">Haut</span><span class="card-val" style="color:var(--up)">${fmtPrice(d.high)}</span></div>
      <div class="card-row"><span class="card-label">Bas</span><span class="card-val" style="color:var(--dn)">${fmtPrice(d.low)}</span></div>
      <div class="card-cat">${db.cat}</div>
      <div class="card-spark"><canvas id="spark-${sym.replace(/[^a-zA-Z0-9]/g,'_')}" height="40"></canvas></div>
    </div>`;
  }).join('');

  selected.forEach(sym => {
    const d = itemData[sym];
    if (!d || !d.klines || !d.klines.length) return;
    drawSpark(sym.replace(/[^a-zA-Z0-9]/g,'_'), d.klines, (ITEM_DB[sym]||{color:'#8fa0c8'}).color);
  });
}

function drawSpark(id, klines, color) {
  const cv = document.getElementById('spark-' + id);
  if (!cv) return;
  const dpr = window.devicePixelRatio || 1;
  const W   = cv.parentElement.clientWidth, H = 40;
  cv.width  = W * dpr; cv.height = H * dpr;
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const pts = klines.map(k => k.c);
  if (pts.length < 2) return;
  const mn = Math.min(...pts), mx = Math.max(...pts), rng = (mx - mn) || 1;
  const X  = i => (i / (pts.length - 1)) * W;
  const Y  = v => H - ((v - mn) / rng) * (H - 4) - 2;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, color + '30'); grad.addColorStop(1, color + '00');
  ctx.beginPath(); ctx.moveTo(X(0), H);
  pts.forEach((p, i) => ctx.lineTo(X(i), Y(p)));
  ctx.lineTo(X(pts.length - 1), H); ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();

  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(X(i), Y(p)) : ctx.moveTo(X(i), Y(p)));
  ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke();
}

/* ─── HEATMAP VIEW ─── */
let viewMode = 'cards';

function setView(v) {
  viewMode = v;
  const cardsEl   = $('grid-cards');
  const heatmapEl = $('heatmap-grid');
  const btnCards  = $('view-cards');
  const btnHeat   = $('view-heat');

  if (v === 'heatmap' && heatmapEl) {
    if (cardsEl)  cardsEl.style.display  = 'none';
    heatmapEl.style.display = 'grid';
    if (btnCards) btnCards.classList.remove('active');
    if (btnHeat)  btnHeat.classList.add('active');
    renderHeatmap();
  } else {
    if (cardsEl)  cardsEl.style.display = '';
    if (heatmapEl) heatmapEl.style.display = 'none';
    if (btnCards) btnCards.classList.add('active');
    if (btnHeat)  btnHeat.classList.remove('active');
    renderCards();
  }
}

function renderHeatmap() {
  const el = $('heatmap-grid');
  if (!el) return;
  const sorted = [...selected].sort((a, b) => {
    const ca = itemData[a]?.change || 0;
    const cb = itemData[b]?.change || 0;
    return cb - ca;
  });
  el.innerHTML = sorted.map(sym => {
    const d   = itemData[sym];
    if (!d)  return '';
    const pct  = d.change;
    const intensity = Math.min(Math.abs(pct) / 5, 1);
    const bg   = pct >= 0
      ? `rgba(46,170,114,${0.15 + intensity * 0.55})`
      : `rgba(217,79,99,${0.15 + intensity * 0.55})`;
    const txtC = intensity > 0.4 ? '#fff' : (pct >= 0 ? 'var(--up)' : 'var(--dn)');
    const label = sym.replace(/\..+$/, '');
    return `<div class="heat-cell" style="background:${bg}" onclick="" title="${(ITEM_DB[sym]||{}).name||sym}">
      <div class="heat-sym" style="color:${txtC}">${label}</div>
      <div class="heat-pct" style="color:${txtC}">${pct>=0?'+':''}${pct.toFixed(2)}%</div>
    </div>`;
  }).join('');
}

/* ─── TOAST ─── */
function showToast(title, body, type = '') {
  const w = $('toasts');
  if (!w) return;
  const d = document.createElement('div');
  d.className = 'toast';
  d.innerHTML = `<div class="toast-bar ${type}"></div><div class="toast-content"><div class="toast-title">${title}</div><div class="toast-body">${body}</div></div>`;
  w.appendChild(d);
  setTimeout(() => d.parentNode && d.parentNode.removeChild(d), 5000);
}
