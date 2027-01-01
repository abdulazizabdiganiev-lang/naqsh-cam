// 3D yig'ish: modelni blokma-blok, detalma-detal yig'ib ko'rsatadi.
import * as THREE from 'three';
const V = THREE.Vector3, UP = new V(0, 1, 0), AX = ['x', 'y', 'z'], $ = (i) => document.getElementById(i);
const BX = /tandem|box|ящик|yashik|tortma/i, DRILL = /^\s*[\d.,]+\s*[xх×*]\s*[\d.,]+\s*$/i;
const ROLE = {
  bottom: [0, 'Pastki panel', 'Pastki panelni qo\'ying.'], left: [1, 'Chap yon', 'Chap yonni qo\'ying.'], right: [2, 'O\'ng yon', 'O\'ng yonni qo\'ying.'],
  top: [3, 'Ustki panel', 'Ustki panelni qo\'ying.'], part: [4, 'Ichki tik panel', 'Ichki tik panelni qo\'ying.'], plank: [5, 'Planka', 'Plankani qo\'ying.'],
  shelf: [6, 'Polka', 'Polkani qo\'ying.'], back: [7, 'Orqa devor', 'Orqa devorni qo\'ying.'], legs: [8, 'Oyoqlar', 'Oyoqlarni mahkamlang.'], plinth: [9, 'Tsokol', 'Tsokolni qo\'ying.'],
  hw: [10, 'Furnitura', 'Furniturani o\'rnating.'], drawer: [11, 'Tortma qutisi', 'Tortma qutisini yig\'ib, joyiga suring.'], fac: [12, 'Fasad', 'Fasadni o\'rnating.'], loose: [13, 'Joyiga qo\'yish', 'Bloklar o\'rnatilgach, shu detalni qo\'ying.'],
};
const thin = (b) => { const s = b.getSize(new V()); return s.x <= s.y && s.x <= s.z ? 'x' : s.y <= s.z ? 'y' : 'z'; };
const union = (L) => { const b = new THREE.Box3(); for (const l of L) b.union(l.box); return b; };
const nice = (n) => { n = (n || '').trim(); return n && n === n.toUpperCase() ? n[0] + n.slice(1).toLowerCase() : n && n[0].toUpperCase() + n.slice(1); };

/** Xona ichidagi bloklar: bir nechta mustaqil shkafdan iborat guruh ichiga kiriladi */
function units(root) {
  const U = [], loose = [], pn = (n) => n.leaves.filter((l) => l.t === 'p').length;
  const box = (n) => union(n.leaves.filter((l) => l.t === 'p'));
  const apart = (G) => G.every((a, i) => G.every((b, j) => { if (j <= i) return true; const x = box(a).intersect(box(b)); if (x.isEmpty()) return true; const s = x.getSize(new V()); return Math.min(s.x, s.y, s.z) < 20; }));
  const many = (n) => { const g = n.c.filter((c) => !(c.t === 'g' && c.hw) && c.t !== 'f' && c.t !== 'b'); return g.length > 1 && g.every((c) => c.t === 'g' && pn(c) >= 3) && apart(g); };
  (function f(n, top) {
    for (const c of n.c) if (c.t === 'g' && !c.hw && pn(c) >= 3) { if (many(c)) f(c); else U.push(c); } else loose.push(...(c.t === 'g' ? c.leaves : [c]));
  })(root, 1);
  return [U, loose];
}
/** Blokning old tomoni: fasadlariga qarab */
function facing(L) {
  const fs = L.filter((l) => l.t === 'p' && l.fac), all = union(L.filter((l) => l.t === 'p')), c = all.getCenter(new V()), s = all.getSize(new V()), k = { x: 0, z: 0 };
  for (const l of fs) { const t = thin(l.box), q = l.box.getSize(new V()); if (t !== 'y') k[t] += q.x * q.y + q.y * q.z + q.x * q.z; }
  const d = k.x || k.z ? (k.x > k.z ? 'x' : 'z') : s.x < s.z * .7 ? 'x' : 'z', main = fs.filter((l) => thin(l.box) === d);
  let m = 0; for (const l of main) m += l.box.getCenter(new V())[d] - c[d];
  return new V()[d === 'x' ? 'setX' : 'setZ'](m < 0 ? -1 : 1);
}
/** Mahkamlagich va furnituralarni dona qilib ajratadi: [{ls, name, kind, hs}] */
function items(L, top, kindOf) {
  const out = [], by = new Map(), solid = (n) => n.leaves.some((l) => !l.fake);
  for (const l of L) {
    if (!l.hwIn) continue;
    let g = null;
    for (let n = l.up; n && n !== top && n.hw; n = n.up) if (solid(n) && union(n.leaves).getSize(new V()).length() < 320) g = n;
    const k = g || l; if (!by.has(k)) { by.set(k, { ls: [], top: k }); out.push(by.get(k)); } by.get(k).ls.push(l);
  }
  for (const o of out) {
    o.hs = o.ls.flatMap((l) => l.h || []);
    let path = ''; for (let n = o.top; n && n !== top; n = n.up) path += ' ' + (n.n || '');
    const d = Math.max(0, ...o.hs.map((h) => h[6])), k = o.ls.length === 1 && o.ls[0].h ? kindOf(o.ls[0]) : null;
    if (/no[jz]h?k|oyoq|нож|опор|\bleg/i.test(path)) o.kind = 'legs', o.name = 'Oyoq';
    else if (d >= 26 && d <= 40 || /petl|петл/i.test(path)) o.name = 'Petlya';
    else if (/naves|навес/i.test(path)) o.name = 'Navesa';
    else if (k && k.n !== 'Boshqa') o.name = k.n === 'Evrovint' ? 'Evrovint' + ((/\d+\s*[xх×]\s*\d+/i.exec(o.ls[0].n) || [''])[0] && ' ' + /\d+\s*[xх×]\s*\d+/i.exec(o.ls[0].n)[0].replace(/[^\d]+/, '×')) : k.n;
    else o.name = DRILL.test(o.top.n || '') ? '' : nice(o.top.n) || 'Furnitura';
    o.color = k ? k.c : '#64748b';
  }
  return out;
}
const hits = (o, P, clip) => P.filter((l) => o.hs.some((h) => {
  const inv = l.inv || (l.inv = l.M.clone().invert());
  return clip(new V(h[0], h[1], h[2]).applyMatrix4(inv).toArray(), new V(h[3], h[4], h[5]).transformDirection(inv).toArray(), h[7], l.b);
}));
function roleOf(l, U) {
  if (l.fac) return 'fac';
  if (/tsok|цокол|plint|плинт|sokol/i.test(l.n)) return 'plinth';
  const { b, s, d, w, f, hz } = U, t = thin(l.box), c = l.box.getCenter(new V()), q = l.box.getSize(new V());
  if (t === 'y') {
    if (q[d] < s[d] * .45 && q[d] < 200 || q[w] < s[w] * .25 && q[d] < s[d] * .45) return 'plank';
    if (q[w] > s[w] * .6) { if (l === hz[0] && c.y < b.min.y + s.y * .4) return 'bottom'; if (l === hz[hz.length - 1] && c.y > b.min.y + s.y * .6) return 'top'; }
    return 'shelf';
  }
  if (t === w) {
    const p = (c[w] - b.min[w]) / s[w], lo = U.r[w] > 0 ? 'left' : 'right';
    return q.y < s.y * .4 && p > .12 && p < .88 ? 'plank' : p < .12 ? lo : p > .88 ? (lo === 'left' ? 'right' : 'left') : 'part';
  }
  const p = f[d] > 0 ? (c[d] - b.min[d]) / s[d] : (b.max[d] - c[d]) / s[d];
  return q.y < 200 && q.y < s.y * .4 ? 'plank' : p < .35 ? 'back' : 'part';
}
/** Butun reja: [{u, role, title, name, text, ls, its}] */
export function makePlan(x) {
  const [US, loose] = units(x.root), steps = [], blocks = [];
  const ctr = (n) => union(n.leaves.filter((l) => l.t === 'p')), low = ctr(x.root).min.y;
  const info = US.map((n) => { const b = ctr(n), c = b.getCenter(new V()); return { n, L: n.leaves, b, up: b.min.y > low + 700, k: c.x + c.z * .6 }; }).sort((a, b) => a.up - b.up || a.k - b.k);
  const used = new Map();
  for (const U of info) {
    const P = U.L.filter((l) => l.t === 'p' && !l.hwIn), f = facing(U.L), core = P.filter((l) => !l.fac); if (!P.length) continue;
    U.f = f; U.r = new V().crossVectors(UP, f); U.d = f.x ? 'x' : 'z'; U.w = f.x ? 'z' : 'x'; U.b = union(core.length ? core : P); U.s = U.b.getSize(new V()); U.all = union(P); U.i = blocks.length;
    U.hz = core.filter((l) => thin(l.box) === 'y' && l.box.getSize(new V())[U.w] > U.s[U.w] * .6 && l.box.getSize(new V())[U.d] > U.s[U.d] * .45).sort((a, b) => a.box.min.y - b.box.min.y);
    U.name = x.title(U.n); if (/^[\d.,\s]+$/.test(U.name)) U.name = `«${U.name.trim()}»`; used.set(U.name, (used.get(U.name) || 0) + 1); if (used.get(U.name) > 1) U.name += ` (${used.get(U.name)})`;
    blocks.push(U); U.at = steps.length; const my = [], drawers = new Map();
    for (const l of P) {
      let g = null; if (!l.fac) { for (let n = l.up; n && n !== U.n; n = n.up) if (BX.test(n.n)) { g = n; break; } if (!g && l.chain.length && l.chain[0].an === 8) g = l.chain[0]; }
      if (g) { if (!drawers.has(g)) { const o = { u: U, role: 'drawer', ls: [], its: [], P: [] }; drawers.set(g, o); my.push(o); } const o = drawers.get(g); o.ls.push(l); o.P.push(l); }
      else my.push({ u: U, role: roleOf(l, U), ls: [l], its: [], P: [l] });
    }
    my.forEach((o) => { const b = union(o.ls); o.y = b.min.y; o.k = b.getCenter(new V()).dot(U.r); });
    my.sort((a, b) => ROLE[a.role][0] - ROLE[b.role][0] || (Math.abs(a.y - b.y) > 30 ? a.y - b.y : a.k - b.k));
    const where = new Map(); my.forEach((o, i) => o.P.forEach((l) => where.set(l, i)));
    const legs = { u: U, role: 'legs', ls: [], its: [] }, rest = new Map();
    for (const o of items(U.L, U.n, x.kindOf)) {
      if (o.kind === 'legs') { legs.its.push(o); continue; }
      const t = hits(o, P, x.clip).map((l) => where.get(l)); let at = t.length ? Math.max(...t) : -1;
      if (at < 0) { // teshigi yo'q furnitura: o'zi bilan yuradigan eshik yoki tortmaga, bo'lmasa alohida bosqichga
        const ch = o.ls.map((l) => l.chain[0]).find(Boolean); at = ch ? my.findIndex((m) => m.P.some((l) => l.chain[0] === ch)) : -1;
        for (const [g, m] of drawers) if (at < 0 && g.leaves && o.ls.some((l) => g.leaves.includes(l))) at = my.indexOf(m);
      }
      if (at >= 0) my[at].its.push(o); else if (o.name) { if (!rest.has(o.name)) rest.set(o.name, { u: U, role: 'hw', ls: [], its: [], name: o.name }); rest.get(o.name).its.push(o); }
    }
    const add = (o) => { const i = my.findIndex((m) => ROLE[m.role][0] > ROLE[o.role][0]); my.splice(i < 0 ? my.length : i, 0, o); };
    if (legs.its.length) add(legs); for (const o of rest.values()) add(o);
    steps.push({ u: U, role: 'intro', ls: [], its: my.flatMap((m) => m.its), n: P.length }, ...my);
  }
  const LP = loose.filter((l) => l.t === 'p' && !l.hwIn);
  if (LP.length) {
    const U = { name: blocks.length ? 'Ustanovka' : x.title(x.root), i: blocks.length, at: steps.length, last: true, L: loose, all: union(x.root.leaves.filter((l) => l.t === 'p')) };
    U.f = facing(x.root.leaves); U.r = new V().crossVectors(UP, U.f); U.w = U.f.x ? 'z' : 'x'; U.d = U.f.x ? 'x' : 'z'; blocks.push(U);
    const my = LP.map((l) => ({ u: U, role: 'loose', ls: [l], its: [], P: [l], k: l.box.getCenter(new V()).dot(U.r) })).sort((a, b) => a.k - b.k);
    for (const o of items(loose, x.root, x.kindOf)) { const t = hits(o, LP, x.clip).map((l) => my.findIndex((m) => m.ls[0] === l)); if (t.length) my[Math.max(...t)].its.push(o); else if (o.name) my[my.length - 1].its.push(o); }
    steps.push(...my);
  }
  steps.push({ u: blocks[blocks.length - 1], role: 'end', ls: [], its: [] });
  for (const s of steps) {
    const g = new Map(); for (const o of s.its) if (o.name) { const e = g.get(o.name) || { n: 0, c: o.color }; e.n++; g.set(o.name, e); } s.sum = [...g].map(([name, e]) => ({ name, n: e.n, c: e.c }));
    const l = s.ls[0], R = ROLE[s.role], z = s.u.all.getSize(new V()), q = (v) => Math.round(v);
    if (s.role === 'intro') { s.title = `${s.u.i + 1}-blok: ${s.u.name}`; s.sub = `Eni ${q(z[s.u.w])} · Bo'yi ${q(z.y)} · Chuqurligi ${q(z[s.u.d])} mm`; s.text = `Shu blok yig'iladi: ${s.n} ta detal. Kerakli furnitura pastda.`; }
    else if (s.role === 'end') { s.title = 'Tayyor'; s.sub = ''; s.text = `Hammasi yig'ildi: ${blocks.filter((b) => !b.last).length} ta blok.`; }
    else { s.title = s.role === 'hw' ? s.name : R[1]; s.sub = l && s.role !== 'drawer' ? `${l.a ? l.a + ' · ' : ''}${nice(x.title(l))} · ${x.dims(l)}` : s.role === 'drawer' ? `${s.ls.length} ta detal` : ''; s.text = R[2]; }
  }
  return { steps, blocks };
}

/* ---------- ko'rsatish ---------- */
let A = null, x = null;
export const asmOpen = () => !!A;
const THRU = new Map();
const thru = (c) => { if (!THRU.has(c)) THRU.set(c, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: .92 })); return THRU.get(c); };
let ring = null;
/** Vint va shkant kiradigan nuqtalar: ekranda doim bir xil kattalikdagi halqa */
function rings(s) {
  if (ring) { x.scene.remove(ring); ring.geometry.dispose(); ring = null; } if (!s || s.role === 'intro') return;
  const p = [], c = []; for (const o of s.its) if (o.ls[0].fake && o.name && o.hs[0]) { p.push(...o.hs[0].slice(0, 3)); const k = new THREE.Color(o.color); c.push(k.r, k.g, k.b); } if (!p.length) return;
  if (!rings.m) { const v = document.createElement('canvas'); v.width = v.height = 64; const g = v.getContext('2d'); g.lineWidth = 9; g.strokeStyle = '#fff'; g.beginPath(); g.arc(32, 32, 25, 0, 7); g.stroke(); rings.m = new THREE.PointsMaterial({ size: 20 * Math.min(devicePixelRatio, 2), sizeAttenuation: false, map: new THREE.CanvasTexture(v), vertexColors: true, transparent: true, depthTest: false }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); ring = new THREE.Points(g, rings.m); ring.renderOrder = 9; ring.raycast = () => {}; ring.visible = false; x.scene.add(ring);
}
const memo = (v) => { try { if (v === undefined) return +localStorage.getItem('asm:' + x.id) || 0; localStorage.setItem('asm:' + x.id, v); } catch { return 0; } };

export function initAsm(ctx) {
  x = ctx; $('asx').onclick = () => history.back();
  $('asp').onclick = () => { stop(); go(A.i - 1); }; $('asn').onclick = () => { stop(); go(A.i + 1); };
  $('asl').onclick = () => { if (A.play) return stop(); A.play = true; icon(); if (A.i >= A.steps.length - 1) go(0); else if (A.done) go(A.i + 1); };
  $('asr').oninput = (e) => { stop(); go(+e.target.value, true); };
  $('asb').onchange = (e) => { stop(); go(A.blocks[+e.target.value].at); };
  x.ctl.addEventListener('start', () => { if (A) { A.free = true; A.cam = null; } });
}
export function openAsm(unit) {
  const p = x.plan || (x.plan = makePlan(x)); A = { ...p, i: -1, free: false, play: false };
  const L = new Set(); for (const s of p.steps) { for (const l of s.ls) L.add(l); for (const o of s.its) for (const l of o.ls) L.add(l); } A.mine = L;
  const b = $('asb'); b.textContent = ''; p.blocks.forEach((u, i) => { const o = document.createElement('option'); o.value = i; o.textContent = u.last ? u.name : `${i + 1}. ${u.name}`; b.append(o); });
  $('asr').max = p.steps.length - 1; $('as').hidden = false; icon();
  const u = unit && p.blocks.find((k) => k.n === unit || k.n && within(k.n, unit)), m = memo();
  go(u ? u.at : m > 0 && m < p.steps.length - 1 ? m : 0);
}
const within = (n, t) => { for (; n; n = n.up) if (n === t) return true; return false; };
export function closeAsm() {
  if (!A) return; cancelAnimationFrame(A.raf); clearTimeout(A.t); A = null; rings(); $('as').hidden = true;
  x.cam.clearViewOffset(); for (const l of x.leaves) { l.mesh.renderOrder = 0; l.mesh.position.set(0, 0, 0); } x.pose(); x.refresh(); x.fit();
}
function stop() { if (!A) return; A.play = false; clearTimeout(A.t); icon(); }
const icon = () => { $('asl').innerHTML = A.play ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>' : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'; $('asl').setAttribute('aria-label', A.play ? "To'xtatish" : "O'zi yursin"); };
function card(s) {
  $('ast').textContent = s.title; $('ass').textContent = s.sub; $('ass').hidden = !s.sub; $('asd').textContent = s.text; $('asc').textContent = `${A.i + 1} / ${A.steps.length}`;
  $('asr').value = A.i; $('asb').value = s.u.i; $('asp').disabled = A.i === 0; $('asn').disabled = A.i === A.steps.length - 1;
  const h = $('ash'); h.textContent = ''; for (const k of s.sum) { const e = document.createElement('span'), i = document.createElement('i'), b = document.createElement('b'); i.style.background = k.c; b.textContent = `${k.n} ta`; e.append(i, k.name + ' ', b); h.append(e); } h.hidden = !s.sum.length; h.scrollLeft = 0;
}
function go(i, quick) {
  i = Math.max(0, Math.min(A.steps.length - 1, i)); if (i === A.i) return;
  const s = A.steps[i], old = A.steps[A.i]; if (!old || old.u !== s.u || s.role === 'end' || s.role === 'intro') A.free = false;
  A.i = i; A.done = false; memo(i); cancelAnimationFrame(A.raf); clearTimeout(A.t); card(s); rings(s); paint(s, i); aim(s, !old || quick); fly(s, quick);
}
/** Qaysi detal ko'rinadi: yig'ilgani, hozirgisi va hali qo'yilmagani (xira) */
function paint(s, i) {
  const st = new Map(), room = s.role === 'intro' || s.role === 'end' || s.u.last;
  A.steps.forEach((q, j) => { const v = j < i ? 'done' : j === i ? 'now' : 'todo'; for (const l of q.ls) st.set(l, [v, q]); if (q.role !== 'intro') for (const o of q.its) for (const l of o.ls) st.set(l, [v, q, o]); });
  for (const l of x.leaves) {
    const e = st.get(l), m = l.mesh, same = e && e[1].u === s.u; let v = e ? e[0] : 'none';
    if (s.role === 'intro' && same) v = 'now'; if (s.role === 'end' && e) v = 'done';
    let show = v !== 'none' && (room || same); const bolt = l.fake || e && e[2] && !l.h === false && l.small && l.t === 'f' && l.fake;
    if (bolt) show = show && v === 'now' && s.role !== 'intro' && !!e[2].name;
    if (v === 'todo' && (l.hwIn || /fac|drawer/.test(e[1].role) && !room)) show = false;
    if (v === 'todo' && room && l.hwIn) show = false;
    m.visible = show; if (!show) continue;
    const k = x.material(l); m.renderOrder = bolt ? 6 : 0;
    m.material = v === 'todo' ? x.GHOST : bolt ? thru(e[2].color) : k.n;
    l.line.material = v === 'todo' ? x.LINE_G : v === 'now' && !l.hwIn && s.role !== 'end' ? x.LINE_S : x.LINE;
    l.line.visible = !bolt && (!l.hwIn || l.big); if (l.dots) l.dots.visible = v !== 'todo';
    m.matrix.copy(l.M); m.matrixWorldNeedsUpdate = true;
  }
}
const SIDE = { left: [-1, .45, .9], right: [1, .45, .9], back: [-.55, .45, -1], legs: [-.5, -.22, 1], bottom: [-.55, .7, 1], top: [-.5, .75, 1], shelf: [-.35, .5, 1], intro: [-.35, .3, 1], end: [-.4, .32, 1], loose: [-.3, .25, 1] };
function aim(s, now) {
  const w = innerWidth, h = innerHeight, top = $('asq').getBoundingClientRect().bottom, bot = h - $('asf').getBoundingClientRect().top;
  x.cam.setViewOffset(w, h, 0, (bot - top) / 2, w, h); if (A.free) return x.draw();
  const u = s.u, k = SIDE[s.role] || [-.5, .42, 1], dir = new V().addScaledVector(u.r, k[0]).addScaledVector(UP, k[1]).addScaledVector(u.f, k[2]).normalize();
  let b = s.role === 'end' || u.last ? x.room().clone() : u.all.clone();
  if (s.role === 'intro') { const z = Math.max(...b.getSize(new V()).toArray()) * .35; b.expandByScalar(z); } else if (s.role !== 'end' && !u.last) b.expandByScalar(70);
  const side = new V().crossVectors(UP, dir).normalize(), y = new V().crossVectors(dir, side), ty = Math.tan(THREE.MathUtils.degToRad(x.cam.fov / 2)), tx = ty * w / h, use = Math.max(.3, (h - top - bot) / h), c = b.getCenter(new V()); let d = 0;
  for (let i = 0; i < 8; i++) { const p = new V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c); d = Math.max(d, p.dot(dir) + Math.abs(p.dot(side)) / tx, p.dot(dir) + Math.abs(p.dot(y)) / (ty * use)); }
  d *= 1.06; const all = x.room().getSize(new V()).length(); x.cam.near = Math.max(5, d / 200); x.cam.far = d * 4 + all * 3; x.cam.updateProjectionMatrix();
  const p0 = x.cam.position.clone().sub(x.ctl.target), g0 = x.ctl.target.clone(), l0 = p0.length();
  A.cam = (e) => { // burilib yaqinlashadi
    const q = new THREE.Quaternion().setFromUnitVectors(p0.clone().normalize(), dir), z = new THREE.Quaternion().slerp(q, e), v = e >= 1 ? dir.clone() : p0.clone().normalize().applyQuaternion(z);
    v.y = THREE.MathUtils.lerp(p0.y / l0, dir.y, e); v.normalize(); x.ctl.target.lerpVectors(g0, c, e); x.cam.position.copy(x.ctl.target).addScaledVector(v, THREE.MathUtils.lerp(l0, d, e)); x.ctl.update();
  };
  if (now) { A.cam(1); A.cam = null; }
}
/** Detal tashqaridan uchib kelib o'rnashadi, keyin mahkamlagichlari kiradi */
function fly(s, quick) {
  const calm = quick || matchMedia('(prefers-reduced-motion: reduce)').matches, u = s.u, far = Math.min(900, Math.max(220, Math.max(...u.all.getSize(new V()).toArray()) * .45)), mv = [];
  const way = { left: [-1, 0, 0], right: [1, 0, 0], bottom: [0, -.6, .6], top: [0, 1, 0], back: [0, 0, -1], part: [0, .2, 1], plank: [0, .3, 1], shelf: [0, 0, 1], plinth: [0, 0, 1], drawer: [0, 0, 1], fac: [0, 0, 1], loose: [0, 0, 1], legs: [0, -1, 0], hw: [0, .5, 1] }[s.role];
  if (way) {
    const d = new V().addScaledVector(u.r, way[0]).addScaledVector(UP, way[1]).addScaledVector(u.f, way[2]), n = s.ls.length;
    s.ls.forEach((l, i) => mv.push([l, d.clone().multiplyScalar(far), 0, 750, i && 0]));
    const t0 = n ? 800 : 0; s.its.forEach((o, i) => { const late = t0 + Math.min(i * 70, 700), h = o.hs[0];
      for (const l of o.ls) { const bolt = l.fake; mv.push([l, bolt && h ? new V(h[3], h[4], h[5]).multiplyScalar(-140) : d.clone().multiplyScalar(s.role === 'legs' || !n ? far * .5 : 160), late, 520, bolt]); } });
  }
  const end = Math.max(700, ...mv.map((m) => m[2] + m[3])), t0 = performance.now(), T = new THREE.Matrix4();
  const put = (t) => { if (ring) ring.visible = t > (s.ls.length ? 800 : 0); for (const [l, d, a, len, hide] of mv) { const k = Math.min(1, Math.max(0, (t - a) / len)), e = 1 - (1 - k) ** 3; l.mesh.matrix.copy(T.makeTranslation(d.x * (1 - e), d.y * (1 - e), d.z * (1 - e)).multiply(l.M)); l.mesh.matrixWorldNeedsUpdate = true; if (hide) l.mesh.visible = k > 0; } };
  const fin = () => { if (!A) return; A.done = true; if (A.play) { if (A.i >= A.steps.length - 1) return stop(); A.t = setTimeout(() => A && A.play && go(A.i + 1), s.role === 'intro' ? 1800 : 900 + s.sum.length * 350); } };
  if (calm) { put(1e9); if (A.cam) { A.cam(1); A.cam = null; } x.draw(); return fin(); }
  const see = mv.filter((m) => m[0].mesh.visible); mv.length = 0; mv.push(...see);
  (function f(now) {
    const t = now - t0; put(t); if (A.cam) { const k = Math.min(1, Math.max(0, t / 700)), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; A.cam(e); if (k >= 1) A.cam = null; }
    x.draw(); if (t < end) A.raf = requestAnimationFrame(f); else fin();
  })(t0);
}
export function resizeAsm() { if (A) { A.free = false; aim(A.steps[A.i], true); } }
