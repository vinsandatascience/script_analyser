(function (global) {
  'use strict';

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Smooth Catmull-Rom / quadratic SVG path through points
  function smoothPath(pts) {
    if (!pts.length) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i === 0 ? i : i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d;
  }

  // Shared floating tooltip helper
  let tooltipEl = null;
  function getTooltip() {
    if (!tooltipEl) {
      tooltipEl = document.getElementById('wai-tooltip');
      if (!tooltipEl) {
        tooltipEl = document.createElement('div');
        tooltipEl.id = 'wai-tooltip';
        tooltipEl.className = 'chart-tooltip';
        document.body.appendChild(tooltipEl);
      }
    }
    return tooltipEl;
  }

  function showTooltip(evt, html) {
    const tt = getTooltip();
    tt.innerHTML = html;
    tt.classList.add('visible');
    const pad = 14;
    const w = tt.offsetWidth || 210;
    const h = tt.offsetHeight || 110;
    let x = evt.clientX + pad;
    let y = evt.clientY - h / 2;
    if (x + w > window.innerWidth - 10) x = evt.clientX - w - pad;
    if (y < 10) y = 10;
    if (y + h > window.innerHeight - 10) y = window.innerHeight - h - 10;
    tt.style.left = `${x}px`;
    tt.style.top = `${y}px`;
  }

  function hideTooltip() {
    getTooltip().classList.remove('visible');
  }

  // 1. RADIAL SCORE GAUGE
  function renderScoreGauge(container, score, grade, delta) {
    const r = 74;
    const cx = 100;
    const cy = 96;
    const startAngle = 140;
    const sweep = 260;
    const polar = (deg) => {
      const rad = (deg * Math.PI) / 180;
      return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
    };
    const arcPath = (endDeg) => {
      const s = polar(startAngle);
      const e = polar(endDeg);
      const large = endDeg - startAngle > 180 ? 1 : 0;
      return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
    };

    const pct = Math.max(0, Math.min(100, score)) / 100;
    const activeEnd = startAngle + sweep * pct;
    const color = score >= 80 ? '#10b981' : score >= 58 ? '#f59e0b' : '#f43f5e';
    const deltaHtml = (delta !== null && delta !== undefined)
      ? `<span class="delta-tag ${delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'}">${delta > 0 ? '+' : ''}${delta} vs prev</span>`
      : '';

    container.innerHTML = `
      <svg viewBox="0 0 200 162" style="width:205px;height:164px;display:block;margin:0 auto;">
        <defs>
          <linearGradient id="wai-gauge-grad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#f43f5e"/>
            <stop offset="50%" stop-color="#f59e0b"/>
            <stop offset="100%" stop-color="#10b981"/>
          </linearGradient>
          <filter id="wai-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="blur"/>
            <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>
        <path d="${arcPath(startAngle + sweep)}" fill="none" stroke="rgba(148,163,184,0.14)" stroke-width="14" stroke-linecap="round"/>
        <path d="${arcPath(activeEnd)}" fill="none" stroke="url(#wai-gauge-grad)" stroke-width="14" stroke-linecap="round" filter="url(#wai-glow)"/>
        <text x="100" y="96" text-anchor="middle" fill="#f1f5f9" font-family="Space Grotesk, Inter, sans-serif" font-size="44" font-weight="800">${score}</text>
        <text x="100" y="117" text-anchor="middle" fill="#647087" font-family="Inter, sans-serif" font-size="11" font-weight="700" letter-spacing="1.4">OUT OF 100</text>
        <rect x="78" y="128" width="44" height="22" rx="11" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-opacity="0.55"/>
        <text x="100" y="143" text-anchor="middle" fill="${color}" font-family="Space Grotesk, Inter, sans-serif" font-size="12.5" font-weight="800">${esc(grade)}</text>
      </svg>
      ${deltaHtml ? `<div style="margin-top:6px">${deltaHtml}</div>` : ''}
    `;
  }

  // 2. CONFLICT & TENSION ARC vs IDEAL 3-ACT CURVE
  function renderTensionArc(container, report, opts = {}) {
    const metrics = report.sceneMetrics || [];
    const selectedIdx = opts.selectedSceneIndex ?? -1;
    const onSelect = opts.onSelectScene;
    const catColor = report.chartConfig?.color || '#f59e0b';

    const W = 720;
    const H = 278;
    const pad = { top: 26, right: 24, bottom: 44, left: 42 };
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;

    const xFor = (i) => metrics.length === 1 ? pad.left + iw / 2 : pad.left + (i / (metrics.length - 1)) * iw;
    const yFor = (v) => pad.top + ih - (Math.max(0, Math.min(100, v)) / 100) * ih;

    const actualPts = metrics.map((m, i) => ({ x: xFor(i), y: yFor(m.tensionScore), m }));
    const conflictPts = metrics.map((m, i) => ({ x: xFor(i), y: yFor(m.conflictScore), m }));
    const idealPts = metrics.map((m, i) => ({ x: xFor(i), y: yFor(m.idealTension), m }));

    const linePath = smoothPath(actualPts);
    const conflictPath = smoothPath(conflictPts);
    const idealPath = smoothPath(idealPts);
    const baseLine = yFor(0);
    const areaPath = actualPts.length
      ? `${linePath} L ${actualPts[actualPts.length - 1].x.toFixed(1)} ${baseLine} L ${actualPts[0].x.toFixed(1)} ${baseLine} Z`
      : '';

    // Dead Zone shaded regions (category-specific label!)
    const zoneLabel = report.chartConfig?.zoneLabel || 'SLOW ZONE';
    const dzRects = (report.deadZoneRuns || []).map(([a, b]) => {
      const halfStep = metrics.length > 1 ? iw / (metrics.length - 1) / 2 : 30;
      const x1 = Math.max(pad.left, xFor(a) - halfStep * 0.65);
      const x2 = Math.min(W - pad.right, xFor(b) + halfStep * 0.65);
      return `<rect x="${x1.toFixed(1)}" y="${pad.top}" width="${Math.max(12, x2 - x1).toFixed(1)}" height="${ih}" rx="6" fill="rgba(56,189,248,0.11)" stroke="rgba(56,189,248,0.32)" stroke-dasharray="4 4"/>
              <text x="${((x1 + x2) / 2).toFixed(1)}" y="${pad.top + 13}" text-anchor="middle" fill="#7dd3fc" font-size="9" font-weight="700" letter-spacing="0.6">${esc(zoneLabel)}</text>`;
    }).join('');

    // Grid lines
    const grid = [0, 25, 50, 75, 100].map((val) => {
      const y = yFor(val);
      return `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="rgba(148,163,184,0.11)" stroke-width="1"/>
              <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" fill="#647087" font-size="10">${val}</text>`;
    }).join('');

    // X-axis labels
    const xLabels = metrics.map((m, i) => {
      const x = xFor(i);
      const isSel = i === selectedIdx;
      const shortAct = m.act === 'Midpoint' ? 'Mid' : m.act;
      return `<text x="${x.toFixed(1)}" y="${H - 22}" text-anchor="middle" fill="${isSel ? '#fbbf24' : '#9aa5b8'}" font-size="10.5" font-weight="${isSel ? '800' : '600'}">S${i + 1}</text>
              <text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#647087" font-size="8.5">${esc(shortAct)}</text>`;
    }).join('');

    // Dots
    const dots = actualPts.map((pt, i) => {
      const m = pt.m;
      const color = m.isDeadZone ? '#38bdf8' : m.isPeak ? '#10b981' : m.conflictScore < 42 ? '#f43f5e' : '#f59e0b';
      const isSel = i === selectedIdx;
      return `
        <g class="arc-node" data-scene="${i}" style="cursor:pointer;">
          ${isSel ? `<circle cx="${pt.x}" cy="${pt.y}" r="12" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="1.5"/>` : ''}
          ${m.isPeak ? `<text x="${pt.x}" y="${pt.y - 11}" text-anchor="middle" fill="#34d399" font-size="9" font-weight="800">PEAK</text>` : ''}
          <circle cx="${pt.x}" cy="${pt.y}" r="${isSel ? 6.5 : 5}" fill="${color}" stroke="#0b0d12" stroke-width="2"/>
          <rect x="${(pt.x - 18).toFixed(1)}" y="${pad.top}" width="36" height="${ih}" fill="transparent"/>
        </g>`;
    }).join('');

    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}">
        <defs>
          <linearGradient id="wai-tension-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${catColor}" stop-opacity="0.34"/>
            <stop offset="65%" stop-color="${catColor}" stop-opacity="0.09"/>
            <stop offset="100%" stop-color="${catColor}" stop-opacity="0.01"/>
          </linearGradient>
          <linearGradient id="wai-tension-stroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="${catColor}"/>
            <stop offset="55%" stop-color="#f43f5e"/>
            <stop offset="100%" stop-color="#10b981"/>
          </linearGradient>
        </defs>
        ${grid}
        ${dzRects}
        <path d="${idealPath}" fill="none" stroke="#818cf8" stroke-width="1.8" stroke-dasharray="5 5" opacity="0.8"/>
        <path d="${areaPath}" fill="url(#wai-tension-fill)"/>
        <path d="${conflictPath}" fill="none" stroke="#f43f5e" stroke-width="1.4" stroke-opacity="0.45"/>
        <path d="${linePath}" fill="none" stroke="url(#wai-tension-stroke)" stroke-width="3" stroke-linecap="round"/>
        ${xLabels}
        ${dots}
      </svg>
    `;

    container.querySelectorAll('.arc-node').forEach((el) => {
      const idx = Number(el.dataset.scene);
      const m = metrics[idx];
      el.addEventListener('mousemove', (e) => {
        showTooltip(e, `
          <div class="tt-title">Scene ${idx + 1}: ${esc(m.heading)}</div>
          <div class="tt-row"><span>Act Beat</span><strong>${esc(m.act)}</strong></div>
          <div class="tt-row"><span>Tension Arc</span><strong>${m.tensionScore}/100</strong></div>
          <div class="tt-row"><span>Conflict</span><strong style="color:#fb7185">${m.conflictScore}/100</strong></div>
          <div class="tt-row"><span>Lag Risk</span><strong style="color:#7dd3fc">${m.lagScore}%</strong></div>
          ${m.imagination ? `<div class="tt-row"><span>Mood</span><strong style="color:#fde68a">${esc(m.imagination.mood)}</strong></div><div class="tt-row"><span>Visual Feel</span><strong>${m.imagination.sensoryScore}/100</strong></div>` : ''}
          <div class="tt-row"><span>Issues</span><strong>${m.issueCount}</strong></div>
        `);
      });
      el.addEventListener('mouseleave', hideTooltip);
      el.addEventListener('click', () => {
        if (typeof onSelect === 'function') onSelect(idx);
      });
    });
  }

  // 3. PACING & LAG TIMELINE BAR CHART
  function renderPacingLagChart(container, report, opts = {}) {
    const metrics = report.sceneMetrics || [];
    const selectedIdx = opts.selectedSceneIndex ?? -1;
    const onSelect = opts.onSelectScene;
    const catColor = report.chartConfig?.color || '#f59e0b';

    const W = 440;
    const H = 278;
    const pad = { top: 24, right: 16, bottom: 44, left: 38 };
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;

    const slot = iw / Math.max(1, metrics.length);
    const bw = Math.min(38, slot * 0.62);
    const yFor = (v) => pad.top + ih - (v / 100) * ih;

    const grid = [0, 25, 50, 75, 100].map((v) => {
      const y = yFor(v);
      return `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="rgba(148,163,184,0.1)"/>
              <text x="${pad.left - 7}" y="${y + 4}" text-anchor="end" fill="#647087" font-size="9.5">${v}%</text>`;
    }).join('');

    // Threshold line at 58% lag
    const warnY = yFor(58);
    const threshLine = `<line x1="${pad.left}" y1="${warnY}" x2="${W - pad.right}" y2="${warnY}" stroke="#38bdf8" stroke-dasharray="4 3" stroke-opacity="0.55"/>
                        <text x="${W - pad.right - 2}" y="${warnY - 5}" text-anchor="end" fill="#7dd3fc" font-size="8.5" font-weight="700">LAG LIMIT</text>`;

    const bars = metrics.map((m, i) => {
      const x = pad.left + i * slot + (slot - bw) / 2;
      const y = yFor(m.lagScore);
      const h = Math.max(4, pad.top + ih - y);
      const color = m.isDeadZone ? '#f43f5e' : m.lagScore >= 58 ? '#38bdf8' : m.lagScore >= 40 ? '#f59e0b' : '#10b981';
      const isSel = i === selectedIdx;
      return `
        <g class="lag-bar" data-scene="${i}" style="cursor:pointer;">
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="5"
                fill="${color}" fill-opacity="${isSel ? '1' : '0.82'}" stroke="${isSel ? '#fff' : 'none'}" stroke-width="1.6"/>
          <text x="${(x + bw / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" fill="${color}" font-size="9.5" font-weight="700">${m.lagScore}</text>
          <text x="${(x + bw / 2).toFixed(1)}" y="${H - 22}" text-anchor="middle" fill="${isSel ? '#fbbf24' : '#9aa5b8'}" font-size="10.5" font-weight="700">S${i + 1}</text>
          <text x="${(x + bw / 2).toFixed(1)}" y="${H - 9}" text-anchor="middle" fill="#647087" font-size="8.5">${m.estMinutes}m</text>
        </g>`;
    }).join('');

    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${grid}${threshLine}${bars}</svg>`;

    container.querySelectorAll('.lag-bar').forEach((el) => {
      const idx = Number(el.dataset.scene);
      const m = metrics[idx];
      el.addEventListener('mousemove', (e) => {
        showTooltip(e, `
          <div class="tt-title">Scene ${idx + 1} Pacing</div>
          <div class="tt-row"><span>Lag Score</span><strong style="color:#7dd3fc">${m.lagScore}%</strong></div>
          <div class="tt-row"><span>Momentum</span><strong style="color:#34d399">${m.momentumScore}/100</strong></div>
          <div class="tt-row"><span>Est. Runtime</span><strong>${m.estMinutes} min</strong></div>
          <div class="tt-row"><span>Words</span><strong>${m.words}</strong></div>
          <div class="tt-row"><span>Status</span><strong>${m.isDeadZone ? 'Dead Zone' : m.lagScore >= 58 ? 'Lagging' : 'Crisp'}</strong></div>
        `);
      });
      el.addEventListener('mouseleave', hideTooltip);
      el.addEventListener('click', () => {
        if (typeof onSelect === 'function') onSelect(idx);
      });
    });
  }

  // 4. 6-DIMENSION RADAR CHART
  function renderRadarChart(container, report) {
    const dims = report.dimensions || [];
    const W = 320;
    const H = 264;
    const cx = 160;
    const cy = 132;
    const maxR = 88;
    const n = dims.length || 6;

    const ptAt = (i, val) => {
      const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
      const r = (val / 100) * maxR;
      return { x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) };
    };

    const rings = [25, 50, 75, 100].map((level) => {
      const pts = dims.map((_, i) => {
        const p = ptAt(i, level);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      }).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="rgba(148,163,184,0.14)" stroke-width="1"/>`;
    }).join('');

    const spokes = dims.map((d, i) => {
      const p = ptAt(i, 100);
      const lp = ptAt(i, 122);
      return `<line x1="${cx}" y1="${cy}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" stroke="rgba(148,163,184,0.12)"/>
              <text x="${lp.x.toFixed(1)}" y="${(lp.y + 3).toFixed(1)}" text-anchor="middle" fill="#cbd5e1" font-size="10.5" font-weight="700">${esc(d.label)}</text>
              <text x="${lp.x.toFixed(1)}" y="${(lp.y + 15).toFixed(1)}" text-anchor="middle" fill="#f59e0b" font-size="9.5" font-weight="800">${d.value}</text>`;
    }).join('');

    const targetPoly = dims.map((d, i) => {
      const p = ptAt(i, d.target || 80);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(' ');

    const actualPoly = dims.map((d, i) => {
      const p = ptAt(i, d.value);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(' ');

    const nodes = dims.map((d, i) => {
      const p = ptAt(i, d.value);
      return `<circle class="radar-pt" data-idx="${i}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#fbbf24" stroke="#0b0d12" stroke-width="1.8" style="cursor:pointer;"/>`;
    }).join('');

    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}">
        ${rings}
        ${spokes}
        <polygon points="${targetPoly}" fill="rgba(16,185,129,0.06)" stroke="#10b981" stroke-width="1.4" stroke-dasharray="4 4"/>
        <polygon points="${actualPoly}" fill="rgba(245,158,11,0.22)" stroke="#f59e0b" stroke-width="2.4"/>
        ${nodes}
      </svg>
    `;

    container.querySelectorAll('.radar-pt').forEach((el) => {
      const d = dims[Number(el.dataset.idx)];
      el.addEventListener('mousemove', (e) => {
        const diff = d.value - d.target;
        showTooltip(e, `
          <div class="tt-title">${esc(d.label)}</div>
          <div class="tt-row"><span>Your Score</span><strong>${d.value}/100</strong></div>
          <div class="tt-row"><span>Target</span><strong style="color:#34d399">${d.target}/100</strong></div>
          <div class="tt-row"><span>Gap</span><strong style="color:${diff >= 0 ? '#34d399' : '#fb7185'}">${diff >= 0 ? '+' : ''}${diff} pts</strong></div>
        `);
      });
      el.addEventListener('mouseleave', hideTooltip);
    });
  }

  // 5. FLAWS BREAKDOWN DONUT + RANKED LIST
  function renderFlawsDonut(container, report) {
    const t = report.totals;
    const segments = [
      { label: 'Conflict Issues', count: t.conflictIssueCount, color: '#f43f5e' },
      { label: 'Story Flaws', count: t.flawCount, color: '#a855f7' },
      { label: 'Pacing Lags', count: t.lagIssueCount, color: '#38bdf8' }
    ];
    const total = Math.max(1, segments.reduce((s, x) => s + x.count, 0));
    const hasAny = segments.some((s) => s.count > 0);
    const r = 56;
    const circ = 2 * Math.PI * r;
    let offset = 0;

    const arcs = hasAny ? segments.filter((s) => s.count > 0).map((s) => {
      const len = (s.count / total) * circ;
      const html = `<circle cx="76" cy="76" r="${r}" fill="none" stroke="${s.color}" stroke-width="18"
        stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"
        transform="rotate(-90 76 76)"/>`;
      offset += len;
      return html;
    }).join('') : `<circle cx="76" cy="76" r="${r}" fill="none" stroke="#10b981" stroke-width="18" opacity="0.6"/>`;

    const maxCat = Math.max(1, ...(report.flawBreakdown || []).map((b) => b.count));
    const dimColor = { conflict: '#f43f5e', flaw: '#a855f7', lag: '#38bdf8' };
    const topCats = (report.flawBreakdown || []).slice(0, 4).map((b) => `
      <div class="flaw-bar-row">
        <div class="flaw-bar-label"><span>${esc(b.category)}</span><strong>${b.count}</strong></div>
        <div class="flaw-bar-track"><div class="flaw-bar-fill" style="width:${(b.count / maxCat) * 100}%;background:${dimColor[b.dimension] || '#a855f7'}"></div></div>
      </div>
    `).join('');

    container.innerHTML = `
      <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;justify-content:center;">
        <svg viewBox="0 0 152 152" style="width:144px;height:144px;flex-shrink:0;">
          <circle cx="76" cy="76" r="${r}" fill="none" stroke="rgba(148,163,184,0.1)" stroke-width="18"/>
          ${arcs}
          <text x="76" y="72" text-anchor="middle" fill="#f1f5f9" font-family="Space Grotesk, sans-serif" font-size="26" font-weight="800">${t.issueCount}</text>
          <text x="76" y="89" text-anchor="middle" fill="#647087" font-size="9.5" font-weight="700" letter-spacing="0.8">${hasAny ? 'FLAGGED' : 'CLEAN'}</text>
        </svg>
        <div style="display:flex;flex-direction:column;gap:8px;min-width:110px;">
          ${segments.map((s) => `
            <div style="display:flex;align-items:center;gap:8px;font-size:12px;">
              <span style="width:10px;height:10px;border-radius:3px;background:${s.color};flex-shrink:0"></span>
              <span style="color:var(--text-secondary);flex:1">${esc(s.label)}</span>
              <strong class="tabular">${s.count}</strong>
            </div>
          `).join('')}
        </div>
      </div>
      <div class="flaw-bar-list" style="margin-top:12px;">
        ${topCats || '<div style="font-size:12px;color:#34d399;text-align:center;padding:8px">No major flaws detected — crisp draft!</div>'}
      </div>
    `;
  }

  // 6. CHARACTER PRESENCE & CONFLICT CHART
  function renderCharacterChart(container, report) {
    const chars = report.characters || [];
    if (!chars.length) {
      container.innerHTML = `<div style="color:var(--text-muted);font-size:12.5px;padding:30px 10px;text-align:center;">Add character dialogue blocks to see voice balance & conflict share.</div>`;
      return;
    }
    const maxWords = Math.max(1, ...chars.map((c) => c.words));
    const maxConflict = Math.max(1, ...chars.map((c) => c.conflictHits));
    const colors = ['#f59e0b', '#f43f5e', '#38bdf8', '#a855f7', '#10b981', '#818cf8', '#fb923c'];

    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:11px;padding-top:4px;">
        ${chars.map((c, idx) => {
          const shareW = Math.max(6, Math.round((c.words / maxWords) * 100));
          const confW = Math.round((c.conflictHits / maxConflict) * 100);
          const col = colors[idx % colors.length];
          return `
            <div style="display:flex;flex-direction:column;gap:4px;">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
                <span style="font-weight:700;color:var(--text-primary);letter-spacing:0.03em;">${esc(c.name)}</span>
                <span style="color:var(--text-muted);font-size:11px;" class="tabular">${c.lines} lines · ${c.sharePct}% · ${c.scenes} sc</span>
              </div>
              <div style="height:8px;border-radius:99px;background:rgba(255,255,255,0.06);overflow:hidden;">
                <div style="width:${shareW}%;height:100%;border-radius:99px;background:${col};transition:width 400ms ease;"></div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;font-size:10px;color:var(--text-muted);">
                <span>Tension heat</span>
                <div style="flex:1;height:3px;border-radius:99px;background:rgba(255,255,255,0.05);overflow:hidden;">
                  <div style="width:${confW}%;height:100%;background:#f43f5e;"></div>
                </div>
                <strong style="color:#fb7185">${c.conflictHits}</strong>
              </div>
            </div>`;
        }).join('')}
      </div>
    `;
  }

  // 7. SNAPSHOT COMPARISON CHART
  function renderSnapshotTrend(container, snapshots) {
    if (!snapshots || snapshots.length < 2) {
      container.innerHTML = `<div style="color:var(--text-muted);font-size:12.5px;padding:24px;text-align:center;">Analyze your screenplay after editing to compare Draft 1 vs Draft 2 progression here.</div>`;
      return;
    }
    const ordered = [...snapshots].reverse();
    const W = 720;
    const H = 200;
    const pad = { top: 22, right: 24, bottom: 34, left: 40 };
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;

    const xFor = (i) => pad.left + (i / (ordered.length - 1)) * iw;
    const yFor = (v) => pad.top + ih - (v / 100) * ih;

    const scorePts = ordered.map((s, i) => ({ x: xFor(i), y: yFor(s.overallScore), s }));
    const confPts = ordered.map((s, i) => ({ x: xFor(i), y: yFor(s.conflictScore), s }));
    const pacePts = ordered.map((s, i) => ({ x: xFor(i), y: yFor(100 - s.lagScore), s }));

    const grid = [0, 50, 100].map((v) => {
      const y = yFor(v);
      return `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="rgba(148,163,184,0.12)"/>
              <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" fill="#647087" font-size="10">${v}</text>`;
    }).join('');

    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}">
        ${grid}
        <path d="${smoothPath(confPts)}" fill="none" stroke="#f43f5e" stroke-width="1.8" stroke-dasharray="4 4" opacity="0.8"/>
        <path d="${smoothPath(pacePts)}" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="4 4" opacity="0.8"/>
        <path d="${smoothPath(scorePts)}" fill="none" stroke="#10b981" stroke-width="3"/>
        ${scorePts.map((pt, i) => `
          <circle cx="${pt.x}" cy="${pt.y}" r="5" fill="#10b981" stroke="#0b0d12" stroke-width="2"/>
          <text x="${pt.x}" y="${pt.y - 9}" text-anchor="middle" fill="#34d399" font-size="10.5" font-weight="800">${pt.s.overallScore}</text>
          <text x="${pt.x}" y="${H - 12}" text-anchor="middle" fill="#9aa5b8" font-size="10">Run ${i + 1}</text>
        `).join('')}
      </svg>
    `;
  }

  // 8. GENRE DNA MATCH CHART (Detected vs Selected Genres!)
  function renderGenreDNAChart(container, report) {
    const dna = report.genreDNA || [];
    const selectedKeys = new Set((report.selectedGenreScores || []).map((s) => s.mappedKey || s.selected));
    const rows = [...dna];

    // Ensure every user-selected genre appears in the chart even if its score is very low!
    (report.selectedGenreScores || []).forEach((s) => {
      const name = s.mappedKey || s.selected;
      if (!rows.some((r) => r.genre.toLowerCase() === name.toLowerCase())) {
        rows.push({ genre: s.selected, score: s.score, sigHits: s.sigHits, termHits: s.termHits, matchedTerms: s.matchedTerms || [] });
      }
    });

    if (!rows.length) {
      container.innerHTML = `<div style="color:var(--text-muted);font-size:12px;padding:24px;text-align:center;">No genre signals detected yet.</div>`;
      return;
    }

    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;padding-top:4px;">
        ${rows.slice(0, 7).map((r) => {
          const isSel = selectedKeys.has(r.genre) || (report.genres || []).some((g) => g.toLowerCase() === r.genre.toLowerCase());
          const col = isSel ? '#f59e0b' : '#818cf8';
          const tag = isSel
            ? '<span style="font-size:9.5px;font-weight:800;color:#fbbf24;margin-left:5px;">SELECTED</span>'
            : '';
          return `
            <div style="display:flex;flex-direction:column;gap:4px;">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
                <span style="font-weight:${isSel ? '800' : '600'};color:${isSel ? 'var(--text-primary)' : 'var(--text-secondary)'};">${esc(r.genre)}${tag}</span>
                <strong class="tabular" style="color:${col};font-size:12px;">${r.score}%</strong>
              </div>
              <div style="height:8px;border-radius:99px;background:rgba(255,255,255,0.06);overflow:hidden;">
                <div style="width:${Math.max(4, r.score)}%;height:100%;border-radius:99px;background:${col};opacity:${isSel ? '1' : '0.62'};transition:width 420ms ease;"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  global.WriterAI = global.WriterAI || {};
  global.WriterAI.Charts = {
    renderScoreGauge,
    renderTensionArc,
    renderPacingLagChart,
    renderRadarChart,
    renderFlawsDonut,
    renderCharacterChart,
    renderSnapshotTrend,
    renderGenreDNAChart
  };
})(window);
