// Detal chizmasi: kontur, teshiklar, o'lchamlar, kromka
import { findCuts, snap } from './cuts.js';
const NS = 'http://www.w3.org/2000/svg', PAL = ['#c2410c', '#1d4ed8', '#0f766e', '#a21caf', '#a16207', '#be123c', '#0369a1', '#4d7c0f'];
const $ = (i) => document.getElementById(i), f1 = (v) => String(snap(v));
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
let D = null; // { leaf, list, holesOf, title, st }

export function openDrawing(leaf, list, holesOf, title, hf, onClose) {
  D = { hf, leaf, list, holesOf, title, onClose, chain: false, origin: 1, back: null, pick: null, zoom: 1, px: 0, py: 0 };
  $('dw').hidden = false; prepare(); render();
}
export const drawingOpen = () => !!D;
export function closeDrawing() { if (!D) return; const d = D; D = null; $('dw').hidden = true; d.onClose(d.leaf); }

function prepare() {
  const l = D.leaf, b = l.b, W = b[3] - b[0], H = b[4] - b[1], T = b[5] - b[2], seen = new Set(), types = new Map();
  D.W = W; D.H = H; D.zoom = 1; D.px = D.py = 0; D.pick = null; D.hs = [];
  for (const h of D.holesOf(l)) {
    const ax = Math.abs(h.q.z) > .9 ? 'z' : Math.abs(h.q.x) > .9 ? 'x' : Math.abs(h.q.y) > .9 ? 'y' : 'q';
    const thru = ax === 'z' && h.thru;
    const face = ax === 'z' ? (thru ? 'T' : h.q.z < 0 ? 'A' : 'B') : 'E';
    const x = h.a.x - b[0], y = h.a.y - b[1], k = [h.d, h.h, face, f1(x), f1(y), ax === 'z' ? '' : f1(h.a.z)].join();
    if (seen.has(k)) continue; seen.add(k);
    const tk = `${h.d}×${h.h}|${face}`;
    if (!types.has(tk)) types.set(tk, { k: tk, d: h.d, h: h.h, face, name: h.f || '', n: 0 });
    types.get(tk).n++;
    D.hs.push({ x, y, d: h.d, h: h.h, q: h.q, z: h.a.z - b[2], face, t: tk });
  }
  D.types = [...types.values()].sort((a, c) => c.d - a.d || c.h - a.h); D.types.forEach((t, i) => { t.c = PAL[i % PAL.length]; });
  const seenC = new Map(), cp = ['#7c2d12', '#155e75', '#3f6212', '#6b21a8', '#9f1239'], g = findCuts(l.triPos(), b, D.hs, l.ci, l.fine() ? .04 : .15); D.face = g.face;
  D.cuts = g.cuts; for (const c of D.cuts) { const k = [c.name, c.size, c.extra, c.face].join('|'); if (!seenC.has(k)) seenC.set(k, { k, name: c.name, size: c.size, extra: c.extra, face: c.face, n: 0, c: cp[seenC.size % cp.length] }); seenC.get(k).n++; c.t = k; }
  D.ctypes = [...seenC.values()];
  if (D.mode == null) D.mode = 'h';
  if (D.mode === 'h' && !D.hs.length && D.cuts.length) D.tab = 'r'; else D.tab = D.mode;
  const n = (f) => D.hs.filter((h) => h.face === f).length + D.cuts.filter((c) => c.face === f).length * 3; D.back = n('B') > n('A');
}

const FACE = { A: 'Old yuza', B: 'Orqa yuza', T: 'Teshib o\'tgan', E: 'Yon qirra' };
function svg(t, a, x) { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; return e; }

/** Yozuvlar ustma-ust tushmasligi uchun joylarini suradi */
function spread(p, gap) {
  const g = [];
  for (const v of p) {
    let c = { m: v, n: 1 };
    while (g.length && g[g.length - 1].m + g[g.length - 1].n * gap / 2 > c.m - c.n * gap / 2) { const q = g.pop(); c = { m: (q.m * q.n + c.m * c.n) / (q.n + c.n), n: q.n + c.n }; }
    g.push(c);
  }
  return g.flatMap((c) => Array.from({ length: c.n }, (_, i) => c.m + (i - (c.n - 1) / 2) * gap));
}

function render(again) {
  const { leaf: l, W, H } = D, box = $('dwc'), s = $('dws'); s.textContent = '';
  const bw = box.clientWidth, bh = box.clientHeight, mL = 64, mR = 46, mT = 130, mB = 40;
  const k = Math.min((bw - mL - mR) / W, (bh - mT - mB) / H) * D.zoom, w = W * k, h = H * k;
  const ox = mL + (bw - mL - mR - w) / 2 + D.px, oy = mT + (bh - mT - mB - h) / 2 + D.py;
  s.setAttribute('viewBox', `0 0 ${bw} ${bh}`);
  D.flip = D.back !== !!l.mirror; // ko'zgudek nusxa detal teskari tomondan ko'rinadi
  D.view = { bw, bh, mL, mR, mT, mB, ox, oy };
  const X = (x) => ox + (D.flip ? W - x : x) * k, Y = (y) => oy + (H - y) * k;
  const add = (t, a, x) => s.appendChild(svg(t, a, x));
  const b = l.b, e = l.line.userData.flat || (l.line.userData.flat = l.edgePos());
  // kontur, kesiklar va pazlar
  const ring = (p, open) => 'M' + p.map((q) => `${X(q[0]).toFixed(1)} ${Y(q[1]).toFixed(1)}`).join('L') + (open ? '' : 'Z');
  if (D.face) add('path', { d: D.face.map((p) => ring(p)).join(''), 'fill-rule': 'evenodd', fill: '#f6ece0' });
  else add('rect', { x: ox, y: oy, width: w, height: h, fill: '#f6ece0' });
  let d = ''; for (let i = 0; i < e.length; i += 6) { if (Math.hypot(e[i] - e[i + 3], e[i + 1] - e[i + 4]) < .05) continue; d += `M${X(e[i] - b[0]).toFixed(1)} ${Y(e[i + 1] - b[1]).toFixed(1)}L${X(e[i + 3] - b[0]).toFixed(1)} ${Y(e[i + 4] - b[1]).toFixed(1)}`; }
  add('path', { d, stroke: '#24403d', 'stroke-width': 1.4, fill: 'none', 'stroke-linecap': 'round' });
  // kromka
  const mats = [...new Set((l.e || []).map((q) => q[0] + '|' + q[1]))];
  for (const q of l.e || []) if (q.length >= 6) add('line', { x1: X(q[2] - b[0]), y1: Y(q[3] - b[1]), x2: X(q[4] - b[0]), y2: Y(q[5] - b[1]), stroke: ['#d97706', '#7c3aed', '#059669'][mats.indexOf(q[0] + '|' + q[1]) % 3], 'stroke-width': 5, opacity: .55 });
  // o'yiq, kesik va pazlar
  for (const c of D.cuts) {
    const t = D.ctypes.find((z) => z.k === c.t), dim = D.tab === 'h' || D.pick && c.t !== D.pick, far = c.face === (D.back ? 'A' : 'B');
    const q = add('path', { d: ring(c.poly, c.open), fill: c.open ? 'none' : t.c, 'fill-opacity': c.face === 'T' ? .06 : .2, stroke: t.c, 'stroke-width': D.tab === 'h' ? 1.4 : 2.4, opacity: D.tab === 'h' ? .45 : dim ? .2 : 1, ...(far ? { 'stroke-dasharray': '6 3' } : {}) });
    const hit = add('path', { d: ring(c.poly, c.open), fill: 'none', stroke: 'transparent', 'stroke-width': 22, 'pointer-events': 'stroke' });
    for (const z of [q, hit]) { z.style.cursor = 'pointer'; z.addEventListener('click', () => { D.pick = D.pick === c.t ? null : c.t; D.tab = D.mode = 'r'; render(); }); }
  }
  const cutPts = D.cuts.filter((c) => D.tab === 'r' && !D.pick || c.t === D.pick).filter((c) => !D.pick || c.t === D.pick).flatMap((c) => c.pts.map((q) => ({ x: q[0], y: q[1] })));
  // teshiklar
  const on = D.tab === 'r' ? [] : D.hs.filter((q) => !D.pick || q.t === D.pick);
  for (const q of D.hs) {
    const t = D.types.find((z) => z.k === q.t), dim = D.tab === 'r' || D.pick && q.t !== D.pick, far = q.face === (D.back ? 'A' : 'B');
    const a = { stroke: t.c, 'stroke-width': 1.5, fill: far ? 'none' : t.c, 'fill-opacity': .35, opacity: dim ? .2 : 1, ...(far ? { 'stroke-dasharray': '3 2' } : {}) };
    let g;
    if (q.face === 'E') {
      const x2 = q.x + q.q.x * q.h, y2 = q.y + q.q.y * q.h, r = q.d / 2, vx = Math.abs(q.q.x) > .5;
      const xs = [X(q.x - (vx ? 0 : r)), X(x2 + (vx ? 0 : r))], ys = [Y(q.y - (vx ? r : 0)), Y(y2 + (vx ? r : 0))];
      g = add('rect', { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(3, Math.abs(xs[1] - xs[0])), height: Math.max(3, Math.abs(ys[1] - ys[0])), ...a });
    } else g = add('circle', { cx: X(q.x), cy: Y(q.y), r: Math.max(2.5, q.d / 2 * k), ...a });
    const hit = add('circle', { cx: X(q.x), cy: Y(q.y), r: Math.max(16, q.d / 2 * k), fill: 'transparent' });
    hit.style.cursor = 'pointer'; hit.addEventListener('click', () => { D.pick = D.pick === q.t ? null : q.t; D.tab = D.mode = 'h'; render(); });
  }
  // sanoq boshi: 0 chap-past, 1 chap-tepa, 2 o'ng-tepa, 3 o'ng-past (ko'rinib turgan tomonda)
  const right = D.origin >= 2, top = D.origin === 1 || D.origin === 2;
  const val = (q) => { const vx = D.flip ? W - q.x : q.x; return [right ? W - vx : vx, top ? H - q.y : q.y]; };
  D.val = val;
  const full = [W, H], uniq = (i) => [...new Set([...on.map((q) => f1(val(q)[i])), ...cutPts.map((q) => f1(val(q)[i])).filter((v) => Math.abs(v - full[i]) > .15)])].map(Number).filter((v) => v > .05).sort((a, c) => a - c);
  const ink = { stroke: '#7d908d', 'stroke-width': .8 }, tx = { 'font-size': 12.5, fill: '#1c2b2a' };
  const SX = (v) => ox + (right ? W - v : v) * k, SY = (v) => (top ? oy + v * k : oy + h - v * k);
  const notes = [];
  const axis = (vals, S, hor) => {
    if (!vals.length) return;
    const step = vals.length > 6 ? vals[1] - vals[0] : 0; // bir xil qadamli qator: birinchisi, oxirgisi va qadami
    if (step && vals.every((v, i) => !i || Math.abs(v - vals[i - 1] - step) < .15)) { notes.push(`${hor ? 'X' : 'Y'}: ${vals.length} qator, qadami ${f1(step)}`); vals = [vals[0], vals[1], vals[vals.length - 1]]; }
    const all = [0, ...vals], max = Math.max(8, Math.floor((hor ? bw - 30 : bh - 60) / 14));
    if (all.length > max) { notes.push(`${hor ? 'X' : 'Y'} o'lchamlari ko'p: ${D.pick ? "aniq joylari pastdagi ro'yxatda" : 'pastdan turini tanlang'}`); return; }
    const marks = D.chain ? vals.map((v, i) => [(v + all[i]) / 2, v - all[i]]) : all.map((v) => [v, v]);
    marks.sort((a, c) => S(a[0]) - S(c[0]));
    const pos = marks.map((m) => S(m[0])), lab = spread(pos, 14), base = hor ? oy - 10 : ox - 10;
    for (const v of all) hor ? add('line', { x1: S(v), x2: S(v), y1: base - 4, y2: oy + 1, ...ink }) : add('line', { x1: base - 4, x2: ox + 1, y1: S(v), y2: S(v), ...ink });
    hor ? add('line', { x1: S(0), x2: S(vals[vals.length - 1]), y1: base, y2: base, ...ink }) : add('line', { x1: base, x2: base, y1: S(0), y2: S(vals[vals.length - 1]), ...ink });
    marks.forEach((m, i) => {
      if (hor) { add('path', { d: `M${pos[i]} ${base - 4}L${lab[i]} ${base - 14}`, fill: 'none', ...ink }); add('text', { transform: `translate(${lab[i] + 4} ${base - 17}) rotate(-90)`, ...tx }, f1(m[1])); }
      else { add('path', { d: `M${base - 4} ${pos[i]}L${base - 14} ${lab[i]}`, fill: 'none', ...ink }); add('text', { x: base - 17, y: lab[i] + 4, 'text-anchor': 'end', ...tx }, f1(m[1])); }
    });
  };
  axis(uniq(0), SX, true); axis(uniq(1), SY, false);
  notes.forEach((t, i) => add('text', { x: bw - 10, y: 24 + i * 17, 'font-size': 12.5, fill: '#8a3a12', 'text-anchor': 'end' }, t));
  // umumiy o'lchamlar
  const g = { stroke: '#0f766e', 'stroke-width': 1.3 }, bt = { 'font-size': 15, 'font-weight': 700, fill: '#0b5750', 'text-anchor': 'middle' };
  add('path', { d: `M${ox} ${oy + h + 14}H${ox + w}M${ox} ${oy + h + 9}v10M${ox + w} ${oy + h + 9}v10M${ox + w + 14} ${oy}V${oy + h}M${ox + w + 9} ${oy}h10M${ox + w + 9} ${oy + h}h10`, fill: 'none', ...g });
  add('text', { x: ox + w / 2, y: oy + h + 31, ...bt }, f1(W)); add('text', { transform: `translate(${ox + w + 31} ${oy + h / 2}) rotate(-90)`, ...bt }, f1(H));
  const cx = SX(0), cy = SY(0); add('circle', { cx, cy, r: 5, fill: '#c2410c', stroke: '#fff', 'stroke-width': 1.5 });
  panel(mats);
  if (!again && box.clientHeight !== bh) render(true); // pastki oyna balandligi o'zgardi
}

function panel(mats) {
  const p = $('dwp'), l = D.leaf, i = D.list.indexOf(l), keep = p.scrollTop; p.textContent = '';
  const btn = (t, fn, o = {}) => { const e = el('button', 'b' + (o.c ? ' ' + o.c : ''), t); if (o.l) e.setAttribute('aria-label', o.l); if (o.p != null) e.setAttribute('aria-pressed', o.p); e.onclick = fn; return e; };
  const go = (n) => { D.leaf = D.list[(i + n + D.list.length) % D.list.length]; prepare(); render(); $('dwp').scrollTop = 0; };
  const r1 = el('div', 'row'), t = el('div', 'dt'); t.append(el('b', '', (l.a ? l.a + ' · ' : '') + D.title(l)), el('span', 'mut', `${f1(D.W)} × ${f1(D.H)} × ${l.s ? f1(l.s[2]) : f1(l.b[5] - l.b[2])} mm · ${i + 1}/${D.list.length}`));
  r1.append(btn('‹', () => go(-1), { l: 'Oldingi detal' }), t, btn('›', () => go(1), { l: 'Keyingi detal' })); p.append(r1);
  const r2 = el('div', 'row wr'), seg = el('div', 'seg');
  for (const [n, v] of [['Bazadan', false], ['Zanjir', true]]) { const e = el('button', '', n); e.setAttribute('aria-pressed', D.chain === v); e.onclick = () => { D.chain = v; render(); }; seg.append(e); }
  r2.append(seg, btn('0 burchagi', () => { D.origin = (D.origin + 1) % 4; render(); }, { l: "Sanoq boshini boshqa burchakka ko'chirish" }), btn(D.back ? "Ag'darish: orqa yuza" : "Ag'darish: old yuza", () => { D.back = !D.back; render(); }, { l: 'Detalni ag\'darish' }),
    btn('+', () => zoomBy(1.4), { l: 'Kattalashtirish' }), btn('−', () => zoomBy(1 / 1.4), { l: 'Kichraytirish' }), btn('Butun', () => { D.zoom = 1; D.px = D.py = 0; render(); }));
  p.append(r2);
  if (l.mat) p.append(el('div', 'mut ln2', l.mat));
  if (l.e) { const c = {}; for (const q of l.e) { const n = q[0] + '|' + q[1]; c[n] = (c[n] || 0) + 1; } mats.forEach((m, j) => { const r = el('div', 'hr'), dot = el('i', 'bar'); dot.style.background = ['#d97706', '#7c3aed', '#059669'][j % 3]; const [n, th] = m.split('|'); r.append(dot, el('b', '', 'Kromka'), el('span', 'mut', `${n} ${th} mm`), el('em', '', `${c[m]} tomon`)); p.append(r); }); }
  const tabs = el('div', 'seg tabs');
  for (const [k, n] of [['h', `Teshiklar (${D.hs.length})`], ['r', `Rover (${D.cuts.length})`]]) { const e = el('button', '', n); e.setAttribute('aria-pressed', D.tab === k); e.onclick = () => { D.tab = D.mode = k; D.pick = null; render(); }; tabs.append(e); }
  p.append(tabs);
  if (D.tab === 'h' && D.hf) p.append(el('div', 'mut ln2 warn', `Diqqat: Bazis'da ${D.hf} ta mahkamlagich yashirilgan edi, ularning teshigi chizmada yo'q.`));
  if (l.mirror) p.append(el('div', 'mut ln2', "Ko'zgudek nusxa detal: haqiqiy ko'rinishida chizilgan."));
  if (D.tab === 'r' && !D.cuts.length) p.append(el('div', 'mut ln2', "Bu detalda rover ishi yo'q: o'yiq, kesik yoki paz topilmadi."));
  if (D.tab === 'r') for (const z of D.ctypes) {
    const r = el('button', 'hr'), dot = el('i', 'sq'); dot.style.background = z.c; r.setAttribute('aria-pressed', D.pick === z.k);
    r.append(dot, el('b', '', z.name), el('span', 'mut', `${z.size}${z.size[0] === 'R' || z.size[0] === 'Ø' ? '' : ' mm'}${z.extra ? ' · ' + z.extra : ''}${z.face === 'A' ? ' · Old yuza' : z.face === 'B' ? ' · Orqa yuza' : ''}`), el('em', '', z.n + ' ta'));
    r.onclick = () => { D.pick = D.pick === z.k ? null : z.k; render(); }; p.append(r);
    if (D.pick === z.k) D.cuts.filter((c) => c.t === z.k).forEach((c, j) => {
      const a = D.val({ x: c.box[0], y: c.box[1] }), b = D.val({ x: c.box[2], y: c.box[3] }), m = (i) => `${f1(Math.min(a[i], b[i]))} dan ${f1(Math.max(a[i], b[i]))} gacha`;
      p.append(el('div', 'hc', `${j + 1}.   X ${m(0)}\n      Y ${m(1)}`));
    });
  }
  if (D.tab === 'h' && !D.types.length) p.append(el('div', 'mut ln2', 'Bu detalda teshik yo\'q.'));
  if (D.tab === 'h') for (const z of D.types) {
    const r = el('button', 'hr'), dot = el('i'); dot.style.background = z.c; r.setAttribute('aria-pressed', D.pick === z.k);
    r.append(dot, el('b', '', `Ø${z.d}×${z.h}`), el('span', 'mut', FACE[z.face] + (z.d >= 26 && z.d <= 40 ? ' · Petlya' : z.name ? ' · ' + z.name : '')), el('em', '', z.n + ' ta'));
    r.onclick = () => { D.pick = D.pick === z.k ? null : z.k; render(); }; p.append(r);
    if (D.pick === z.k) D.hs.filter((q) => q.t === z.k).map((q) => [...D.val(q), q]).sort((a, c) => a[0] - c[0] || a[1] - c[1]).forEach(([x, y, q], j) => p.append(el('div', 'hc', `${j + 1}.   X ${f1(x)}   Y ${f1(y)}` + (q.face === 'E' ? `   old yuzadan ${f1(l.b[5] - l.b[2] - q.z)}` : ''))));
  }
  p.scrollTop = keep;
}
function zoomBy(f, cx, cy) { // barmoq (yoki sichqoncha) ostidagi nuqta joyida qoladi
  const z = Math.min(30, Math.max(.6, D.zoom * f)), v = D.view; f = z / D.zoom; if (cx == null) { cx = v.bw / 2; cy = v.bh / 2; }
  const k = Math.min((v.bw - v.mL - v.mR) / D.W, (v.bh - v.mT - v.mB) / D.H) * z;
  D.px = cx - (cx - v.ox) * f - v.mL - (v.bw - v.mL - v.mR - D.W * k) / 2; D.py = cy - (cy - v.oy) * f - v.mT - (v.bh - v.mT - v.mB - D.H * k) / 2; D.zoom = z; render();
}

export function initDrawing() {
  const s = $('dws'), pt = new Map(); let gap = 0;
  s.addEventListener('pointerdown', (e) => pt.set(e.pointerId, [e.clientX, e.clientY]));
  addEventListener('pointermove', (e) => {
    const p = pt.get(e.pointerId); if (!p || !D) return; const dx = e.clientX - p[0], dy = e.clientY - p[1];
    if (pt.size === 1 && Math.hypot(dx, dy) < 4) return;
    pt.set(e.pointerId, [e.clientX, e.clientY]);
    if (pt.size === 1) { D.px += dx; D.py += dy; render(); } else { const [a, b] = [...pt.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) { const r = s.getBoundingClientRect(); zoomBy(g / gap, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); } gap = g; }
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { pt.delete(e.pointerId); gap = 0; });
  s.addEventListener('wheel', (e) => { e.preventDefault(); if (D) zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.offsetX, e.offsetY); }, { passive: false });
  addEventListener('resize', () => D && render());
}
