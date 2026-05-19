/* ═══════════════════════════════════════════
   TRACKER.JS — Shared Chart Engine
   Each page sets: PAGE_CONFIG, ITEM_DB, fetchAllData()
   ═══════════════════════════════════════════ */

// ═══ GLOBALS (set by page) ═══
// PAGE_CONFIG = { lsKey, label, defaultSelection, refreshInterval }
// ITEM_DB = { SYM: { name, color, cat, icon? }, ... }
// fetchAllData(selected, interval, outputsize) => Promise<{ [sym]: { klines, price, change, high, low } }>

let selected = [];
let itemData = {};
let displayMode = 'idx';
let mouseX = null, mouseY = null;
let isLoading = false;

const $ = id => document.getElementById(id);
const fmt = (v, d = 2) => (+v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPrice = v => {
    if (v >= 1000) return '$' + fmt(v, 2);
    if (v >= 1) return '$' + fmt(v, 4);
    if (v >= 0.001) return '$' + fmt(v, 6);
    return '$' + (+v).toExponential(2);
};

function saveLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } }
function loadLS(k, def) { try { const r = JSON.parse(localStorage.getItem(k)); return r !== null ? r : def } catch (e) { return def } }

// ═══ INIT (called by each page after defining config) ═══
function initTracker() {
    selected = loadLS(PAGE_CONFIG.lsKey, PAGE_CONFIG.defaultSelection);

    // Timeframe buttons
    document.querySelectorAll('.tf-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tf-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            loadAll();
        });
    });

    // Canvas mouse events
    const cv = $('perfCanvas');
    if (cv) {
        cv.addEventListener('mousemove', e => {
            const r = cv.getBoundingClientRect();
            mouseX = e.clientX - r.left;
            mouseY = e.clientY - r.top;
            drawChart();
        });
        cv.addEventListener('mouseleave', () => {
            mouseX = null; mouseY = null;
            drawChart();
        });
    }

    window.addEventListener('resize', () => { drawChart(); renderCards(); });

    // Auto refresh
    setInterval(() => loadAll(), PAGE_CONFIG.refreshInterval || 120000);

    // First load
    loadAll();
}

// ═══ GET ACTIVE TIMEFRAME ═══
function getActiveTF() {
    const btn = document.querySelector('.tf-btn.active');
    return btn ? btn.dataset : {};
}

// ═══ LOAD ALL DATA ═══
async function loadAll() {
    if (isLoading) return;
    isLoading = true;
    showLoading(true);
    const errEl = $('error-msg');
    if (errEl) errEl.style.display = 'none';

    try {
        const tf = getActiveTF();
        const result = await fetchAllData(selected, tf);
        itemData = result;
    } catch (e) {
        console.error(e);
    }

    isLoading = false;
    showLoading(false);

    $('status-txt').textContent = new Date().toLocaleTimeString('en-US') + ' · ' + selected.length + ' ' + PAGE_CONFIG.label;
    const tfLast = $('tf-last');
    if (tfLast) tfLast.textContent = 'MAJ ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    renderChips();
    drawChart();
    renderCards();
}

function showLoading(show) {
    const existing = document.querySelector('.loading-overlay');
    if (show && !existing) {
        const el = document.createElement('div');
        el.className = 'loading-overlay';
        el.innerHTML = '<div class="spinner"></div>';
        $('chart-wrap').appendChild(el);
    } else if (!show && existing) {
        existing.remove();
    }
}

// ═══ MODE ═══
function setMode(m) {
    displayMode = m;
    $('mode-abs').classList.toggle('active', m === 'abs');
    $('mode-idx').classList.toggle('active', m === 'idx');
    $('chart-subtitle').textContent = m === 'idx'
        ? 'Base 100 au début de la période — valeurs > 100 = hausse'
        : 'Prix absolu (USD)';
    drawChart();
}

// ═══ CHIPS ═══
function renderChips() {
    const bar = $('chips-bar');
    bar.querySelectorAll('.chip').forEach(c => c.remove());
    const addBtn = bar.querySelector('.add-chip');

    selected.forEach(sym => {
        const db = ITEM_DB[sym] || { name: sym, color: '#78909c', cat: '—' };
        const d = itemData[sym];
        const pct = d ? d.change : 0;
        const isUp = pct >= 0;
        const shortSym = sym.replace(/\..+$/, '');

        const chip = document.createElement('div');
        chip.className = 'chip';
        chip.style.borderColor = db.color;
        chip.style.background = db.color + '18';
        chip.style.color = db.color;
        chip.innerHTML = `${shortSym} <span class="pct" style="color:${isUp ? 'var(--up)' : 'var(--dn)'}">${isUp ? '+' : ''}${pct.toFixed(2)}%</span><span class="rm" onclick="event.stopPropagation();removeItem('${sym}')">✕</span>`;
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

// ═══ ADD MODAL ═══
let filterCat = 'ALL';

function openAddModal() {
    $('add-overlay').style.display = 'block';
    $('item-search').value = '';
    filterCat = 'ALL';
    renderCatFilters();
    renderItemList();
    $('item-search').focus();
}

function closeAddModal() {
    $('add-overlay').style.display = 'none';
}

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
            if (!f) return true;
            return e.name.toLowerCase().includes(f) || sym.toLowerCase().includes(f);
        })
        .map(([sym, e]) => `
            <div class="opt-item" onclick="addItem('${sym}')">
                <div class="opt-icon" style="background:${e.color}">${(e.icon || sym).slice(0, 4)}</div>
                <div><div class="opt-name">${e.name}</div><div class="opt-sym">${sym}</div></div>
                <div class="opt-cat">${e.cat}</div>
            </div>
        `).join('') || '<div style="text-align:center;padding:20px;color:var(--txt3);font-size:12px">Aucun résultat</div>';
}

// ═══ DRAW INDEXED / ABSOLUTE CHART ═══
function drawChart() {
    const cv = $('perfCanvas');
    if (!cv) return;
    const wrap = cv.parentElement, dpr = devicePixelRatio || 1;
    const W = wrap.clientWidth - 32, H = 420;
    if (!W || W < 10) return;

    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (!selected.length) {
        ctx.fillStyle = '#3a4a5e'; ctx.font = '14px Outfit'; ctx.textAlign = 'center';
        ctx.fillText('Ajoutez des éléments pour afficher le graphique', W / 2, H / 2);
        return;
    }

    const rM = 65, bM = 28, gW = W - rM, gH = H - bM;
    const series = [];
    let gMin = Infinity, gMax = -Infinity;

    selected.forEach(sym => {
        const d = itemData[sym];
        if (!d || !d.klines || !d.klines.length) return;
        const db = ITEM_DB[sym] || { color: '#78909c' };
        const base = d.klines[0].c;
        const pts = d.klines.map(k => ({
            t: k.t,
            v: displayMode === 'idx' ? (k.c / base) * 100 : k.c
        }));
        pts.forEach(p => { if (p.v < gMin) gMin = p.v; if (p.v > gMax) gMax = p.v; });
        series.push({ sym, color: db.color, pts, base });
    });

    if (!series.length) return;

    const pad = (gMax - gMin) * .08 || 1;
    gMin -= pad; gMax += pad;
    const rng = gMax - gMin;
    const gY = v => gH - ((v - gMin) / rng) * gH;
    const ml = Math.max(...series.map(s => s.pts.length));
    const gX = i => (i / (ml - 1)) * gW;

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) { const y = gH * (i / 5); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(gW, y); ctx.stroke(); }

    // 100 line (indexed mode)
    if (displayMode === 'idx') {
        const y100 = gY(100);
        if (y100 > 0 && y100 < gH) {
            ctx.beginPath(); ctx.setLineDash([6, 4]);
            ctx.moveTo(0, y100); ctx.lineTo(gW, y100);
            ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.stroke(); ctx.setLineDash([]);
            ctx.font = '9px JetBrains Mono'; ctx.fillStyle = 'rgba(255,255,255,0.2)';
            ctx.textAlign = 'left'; ctx.fillText('100', 4, y100 - 4);
        }
    }

    // Lines
    series.forEach(s => {
        if (s.pts.length < 2) return;
        // Fill
        ctx.beginPath(); ctx.moveTo(gX(0), gH);
        s.pts.forEach((p, i) => ctx.lineTo(gX(i), gY(p.v)));
        ctx.lineTo(gX(s.pts.length - 1), gH); ctx.closePath();
        ctx.fillStyle = s.color + '0a'; ctx.fill();
        // Stroke
        ctx.beginPath();
        s.pts.forEach((p, i) => { const x = gX(i), y = gY(p.v); i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); });
        ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.stroke();
        // End dot
        const lp = s.pts[s.pts.length - 1];
        ctx.beginPath(); ctx.arc(gX(s.pts.length - 1), gY(lp.v), 3, 0, Math.PI * 2);
        ctx.fillStyle = s.color; ctx.fill();
    });

    // Y axis
    ctx.fillStyle = '#0c1018'; ctx.fillRect(gW, 0, rM, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.moveTo(gW, 0); ctx.lineTo(gW, gH); ctx.stroke();
    ctx.font = '10px JetBrains Mono'; ctx.fillStyle = '#6b7d93'; ctx.textAlign = 'right';
    for (let i = 0; i <= 5; i++) {
        const v = gMin + (rng * (i / 5));
        ctx.fillText(displayMode === 'idx' ? v.toFixed(1) : fmtPrice(v), gW + rM - 5, gY(v) + 3);
    }

    // X axis time labels
    ctx.fillStyle = '#3a4a5e'; ctx.font = '9px JetBrains Mono'; ctx.textAlign = 'center';
    const ref = series[0];
    if (ref && ref.pts.length > 1) {
        const n = Math.min(8, ref.pts.length);
        const tf = getActiveTF();
        const isIntraday = tf.interval && (tf.interval.includes('m') || tf.interval === '1h' || tf.interval === '5m' || tf.interval === '15m' || tf.interval === '30min' || tf.interval === '1min' || tf.interval === '5min');
        for (let i = 0; i < n; i++) {
            const idx = Math.floor((i / (n - 1)) * (ref.pts.length - 1));
            const d = new Date(ref.pts[idx].t);
            const label = isIntraday
                ? d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0')
                : d.getDate().toString().padStart(2, '0') + '/' + (d.getMonth() + 1).toString().padStart(2, '0');
            ctx.fillText(label, gX(idx), gH + 16);
        }
    }

    // Crosshair + tooltip
    if (mouseX !== null && mouseY !== null && mouseX < gW && mouseY < gH) {
        ctx.beginPath(); ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.moveTo(0, mouseY); ctx.lineTo(gW, mouseY);
        ctx.moveTo(mouseX, 0); ctx.lineTo(mouseX, gH);
        ctx.stroke(); ctx.setLineDash([]);

        // Y value
        const hv = gMin + ((gH - mouseY) / gH) * rng;
        ctx.fillStyle = 'rgba(31,42,58,0.95)'; ctx.fillRect(gW, mouseY - 10, rM, 20);
        ctx.fillStyle = '#fff'; ctx.font = '10px JetBrains Mono'; ctx.textAlign = 'right';
        ctx.fillText(displayMode === 'idx' ? hv.toFixed(1) : fmtPrice(hv), gW + rM - 5, mouseY + 4);

        // X time
        if (ref) {
            const hI = Math.round((mouseX / gW) * (ref.pts.length - 1));
            const hp = ref.pts[Math.max(0, Math.min(ref.pts.length - 1, hI))];
            if (hp) {
                const d = new Date(hp.t);
                const tf = getActiveTF();
                const isIntra = tf.interval && (tf.interval.includes('m') || tf.interval === '1h');
                const tl = isIntra
                    ? d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0')
                    : d.getDate().toString().padStart(2, '0') + '/' + (d.getMonth() + 1).toString().padStart(2, '0');
                const tw = ctx.measureText(tl).width;
                ctx.fillStyle = 'rgba(31,42,58,0.95)'; ctx.fillRect(mouseX - tw / 2 - 6, gH, tw + 12, 20);
                ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(tl, mouseX, gH + 13);
            }

            // Tooltip
            const tips = [];
            series.forEach(s => {
                const idx = Math.max(0, Math.min(s.pts.length - 1, hI));
                const p = s.pts[idx];
                const shortSym = s.sym.replace(/\..+$/, '');
                tips.push({
                    label: displayMode === 'idx' ? `${shortSym}: ${p.v.toFixed(2)}` : `${shortSym}: ${fmtPrice(p.v)}`,
                    color: s.color
                });
            });

            if (tips.length) {
                ctx.font = 'bold 10px JetBrains Mono';
                const maxTw = Math.max(...tips.map(t => ctx.measureText(t.label).width));
                const tW = maxTw + 20, tH = tips.length * 16 + 10;
                const tX = mouseX + 16 > gW - tW - 20 ? mouseX - tW - 16 : mouseX + 16;
                const tY = Math.min(mouseY, gH - tH - 4);
                ctx.fillStyle = 'rgba(12,16,24,0.95)'; ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
                ctx.beginPath(); ctx.roundRect(tX, tY, tW, tH, 6); ctx.fill(); ctx.stroke();
                ctx.textAlign = 'left';
                tips.forEach((t, i) => { ctx.fillStyle = t.color; ctx.fillText(t.label, tX + 10, tY + 16 + i * 16); });
            }
        }
    }

    $('chart-pts').textContent = ml + ' pts';
}

// ═══ RENDER CARDS ═══
function renderCards() {
    const grid = $('grid-cards');
    grid.innerHTML = selected.map(sym => {
        const db = ITEM_DB[sym] || { name: sym, color: '#78909c', cat: '—', icon: sym };
        const d = itemData[sym];
        if (!d) return '';
        const isUp = d.change >= 0;
        const shortSym = sym.replace(/\..+$/, '');

        return `
        <div class="item-card" style="--card-accent:${db.color}">
            <div class="card-top">
                <div class="card-icon" style="background:${db.color}">${(db.icon || sym).slice(0, 4)}</div>
                <div class="card-info">
                    <div class="card-name">${db.name}</div>
                    <div class="card-sym">${sym}</div>
                </div>
            </div>
            <div class="card-price">${fmtPrice(d.price)}</div>
            <div class="card-row"><span class="card-label">Période</span><span class="card-val" style="color:${isUp ? 'var(--up)' : 'var(--dn)'}">${isUp ? '+' : ''}${d.change.toFixed(2)}%</span></div>
            <div class="card-row"><span class="card-label">High</span><span class="card-val" style="color:var(--up)">${fmtPrice(d.high)}</span></div>
            <div class="card-row"><span class="card-label">Low</span><span class="card-val" style="color:var(--dn)">${fmtPrice(d.low)}</span></div>
            <div class="card-cat">${db.cat}</div>
            <div class="card-spark"><canvas id="spark-${sym.replace(/[^a-zA-Z0-9]/g, '_')}" width="200" height="40"></canvas></div>
        </div>`;
    }).join('');

    // Draw mini sparklines
    selected.forEach(sym => {
        const d = itemData[sym];
        if (!d || !d.klines || !d.klines.length) return;
        drawMiniSpark(sym.replace(/[^a-zA-Z0-9]/g, '_'), d.klines, (ITEM_DB[sym] || { color: '#78909c' }).color);
    });
}

function drawMiniSpark(id, klines, color) {
    const cv = document.getElementById('spark-' + id);
    if (!cv) return;
    const wrap = cv.parentElement, dpr = devicePixelRatio || 1;
    const W = wrap.clientWidth, H = 40;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const pts = klines.map(k => k.c);
    if (pts.length < 2) return;
    const mn = Math.min(...pts), mx = Math.max(...pts), rng = (mx - mn) || 1;
    const X = i => (i / (pts.length - 1)) * W;
    const Y = v => H - ((v - mn) / rng) * (H - 4) - 2;

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, color + '20'); grad.addColorStop(1, 'transparent');
    ctx.beginPath(); ctx.moveTo(X(0), H);
    pts.forEach((p, i) => ctx.lineTo(X(i), Y(p)));
    ctx.lineTo(X(pts.length - 1), H); ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();

    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(X(i), Y(p)) : ctx.moveTo(X(i), Y(p)));
    ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke();
}

// ═══ TOAST ═══
function showToast(title, body) {
    const w = $('toasts');
    const d = document.createElement('div');
    d.className = 'toast';
    d.innerHTML = `<div class="toast-title">${title}</div><div class="toast-body">${body}</div>`;
    w.appendChild(d);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d) }, 5000);
}
