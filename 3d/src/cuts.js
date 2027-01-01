// Panel sirtidan (uchburchaklardan) o'yiq, kesik va pazlarni topadi
/** Chizmadagi son: butun songa 0.1 mm gacha yaqin bo'lsa butun qilib ko'rsatiladi (14.9 -> 15) */
export const snap = (v) => { const n = Math.round(v); return Math.abs(v - n) < .105 ? n : Math.round(v * 10) / 10; };
const R1 = (v) => Math.round(v * 20) / 20;

function loops(tris) { // chegara qirralaridan yopiq konturlar
  const E = new Map(), key = (p) => R1(p[0]) + ',' + R1(p[1]);
  for (const t of tris) for (let i = 0; i < 3; i++) {
    const a = t[i], b = t[(i + 1) % 3], k = key(a) + '|' + key(b), r = key(b) + '|' + key(a);
    if (key(a) === key(b)) continue; if (E.has(r)) E.delete(r); else E.set(k, [a, b]);
  }
  const from = new Map(); for (const [, e] of E) { const k = key(e[0]); (from.get(k) || from.set(k, []).get(k)).push(e); }
  const out = [];
  for (const L of from.values()) while (L.length) {
    let e = L.pop(); const s = key(e[0]), pts = [e[0]]; let ok = false;
    for (let n = 0; n < 20000; n++) { const k = key(e[1]); if (k === s) { ok = true; break; } pts.push(e[1]); const q = from.get(k); if (!q || !q.length) break; e = q.pop(); }
    if (ok && pts.length > 2) out.push(simple(pts));
  }
  return out.filter((p) => p.length > 2 && Math.abs(area(p)) > 1);
}
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
function simple(p) { // bir chiziqdagi ortiqcha nuqtalarni olib tashlaydi
  let q = p; for (let again = true; again && q.length > 3;) {
    again = false; q = q.filter((b, i) => {
      const a = q[(i + q.length - 1) % q.length], c = q[(i + 1) % q.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      const off = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l, dot = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]);
      if (!again && off < .01 && dot >= 0) { again = true; return false; } return true;
    });
  }
  return q;
}
const box = (p) => { const x = p.map((a) => a[0]), y = p.map((a) => a[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
function circle(a, b, c) {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])); if (Math.abs(d) < 1e-6) return null;
  const s = (p) => p[0] ** 2 + p[1] ** 2, x = (s(a) * (b[1] - c[1]) + s(b) * (c[1] - a[1]) + s(c) * (a[1] - b[1])) / d, y = (s(a) * (c[0] - b[0]) + s(b) * (a[0] - c[0]) + s(c) * (b[0] - a[0])) / d;
  return { x, y, r: Math.hypot(a[0] - x, a[1] - y) };
}
/** Barcha nuqtalar bo'yicha eng mos aylana (0.1 mm yaxlitlash xatosini yo'qotadi) */
function fit(p) {
  const n = p.length, mx = p.reduce((s, q) => s + q[0], 0) / n, my = p.reduce((s, q) => s + q[1], 0) / n;
  let uu = 0, vv = 0, uv = 0, a = 0, b = 0;
  for (const q of p) { const u = q[0] - mx, v = q[1] - my, w = u * u + v * v; uu += u * u; vv += v * v; uv += u * v; a += u * w / 2; b += v * w / 2; }
  const d = uu * vv - uv * uv; if (Math.abs(d) < 1e-9) return null;
  const x = (a * vv - b * uv) / d, y = (b * uu - a * uv) / d; return { x: x + mx, y: y + my, r: Math.sqrt(x * x + y * y + (uu + vv) / n) };
}
/** Kontur nuqtalari: burchaklar (key) va yoylar. Butun aylana bo'lsa - full */
function shape(p, closed = true) {
  const n = p.length, sm = p.map((b, i) => {
    if (!closed && (i === 0 || i === n - 1)) return false;
    const a = p[(i + n - 1) % n], c = p[(i + 1) % n], t = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))) * 180 / Math.PI;
    return t > .8 && t < 35;
  });
  if (closed && sm.every(Boolean) && n > 7) { const c = fit(p); if (c && p.every((q) => Math.abs(Math.hypot(q[0] - c.x, q[1] - c.y) - c.r) < .5)) return { full: c, key: [[c.x, c.y]], arcs: [] }; }
  const key = [], arcs = [], st = closed ? Math.max(0, sm.indexOf(false)) : 0;
  for (let j = 0; j < n; j++) {
    const i = (st + j) % n; if (!sm[i]) { key.push(p[i]); continue; }
    const run = []; while (j < n && sm[(st + j) % n]) { run.push(p[(st + j) % n]); j++; } j--;
    const prev = p[(st + j - run.length + n) % n], next = p[(st + j + 1) % n], all = [prev, ...run, next];
    const c = all.length > 3 ? circle(run[0], run[Math.floor(run.length / 2)], run.length > 2 ? run[run.length - 1] : next) : null;
    if (c && c.r < 5000) { arcs.push(c); key.push(run[0], run[run.length - 1]); } else key.push(...run);
  }
  return { key, arcs };
}

/** pos: uchburchak nuqtalari (x,y,z ketma-ket), b: panel gabariti. Koordinatalar panel burchagidan boshlanadi. */
export function findCuts(pos, b, holes, exact) {
  const W = b[3] - b[0], H = b[4] - b[1], T = b[5] - b[2], up = new Map(), dn = new Map(), put = (m, z, t) => (m.get(z) || m.set(z, []).get(z)).push(t);
  for (let i = 0; i < pos.length; i += 9) {
    const z = pos[i + 2] - b[2]; if (Math.abs(pos[i + 5] - b[2] - z) > .02 || Math.abs(pos[i + 8] - b[2] - z) > .02) continue;
    const t = [0, 3, 6].map((k) => [pos[i + k] - b[0], pos[i + k + 1] - b[1]]), a = area(t); if (Math.abs(a) < 1e-4) continue;
    if (a < 0) t.reverse(); put(a > 0 ? up : dn, Math.round(z * 20) / 20, t);
  }
  const at = (m, z) => { const o = []; for (const [k, t] of m) if (Math.abs(k - z) < .06) o.push(...t); return loops(o); };
  let F = at(up, T), B = at(dn, 0);
  if (!F.length) F = at(dn, T); if (!B.length) B = at(up, 0);
  const big = (L) => L.reduce((m, p) => Math.abs(area(p)) > Math.abs(area(m)) ? p : m, L[0]), out = [], f = snap;
  const same = (p, q) => box(p).every((v, i) => Math.abs(v - box(q)[i]) < .3);
  const isHole = (s) => s.full && holes.some((h) => Math.abs(h.x - s.full.x) < .6 && Math.abs(h.y - s.full.y) < .6 && Math.abs(h.d / 2 - s.full.r) < .6);
  const rad = (s) => [...new Set(s.arcs.map((a) => f(a.r)))].map((r) => 'R' + r).join(', ');
  // aylana bo'lsa, o'lchamni Bazis konturidagi aniq aylanadan olamiz
  const sh = shape; const shapeX = (p) => { const s = sh(p), c = s.full && (exact || []).find((q) => Math.hypot(q[0] - b[0] - s.full.x, q[1] - b[1] - s.full.y) < 1 && Math.abs(q[2] - s.full.r) < 1); if (c) { s.full = { x: c[0] - b[0], y: c[1] - b[1], r: c[2] }; s.key = [[s.full.x, s.full.y]]; } return s; };
  const add = (name, face, p, s, size, extra) => out.push({ name, face, poly: p, box: box(p), pts: s.key, size, extra: [extra, rad(s)].filter(Boolean).join(' · ') });
  const outer = F.length ? big(F) : null;
  // tashqi kontur: chetga yotmagan qismlar = o'yiq, qiya kesim yoki yumaloq burchak
  if (outer) {
    const n = outer.length, e = .06, on = (a, c) => (Math.abs(a[0]) < e && Math.abs(c[0]) < e) || (Math.abs(a[0] - W) < e && Math.abs(c[0] - W) < e) || (Math.abs(a[1]) < e && Math.abs(c[1]) < e) || (Math.abs(a[1] - H) < e && Math.abs(c[1] - H) < e);
    const flat = outer.map((a, i) => on(a, outer[(i + 1) % n])), st = flat.indexOf(true);
    if (st < 0) { const s = shape(outer); add(s.full ? 'Doira' : 'Shakl', 'T', outer, s, s.full ? 'Ø' + f(s.full.r * 2) : `${f(W)} × ${f(H)}`); }
    else for (let j = 1; j <= n; j++) {
      let i = (st + j) % n; if (flat[i]) continue;
      const ch = [outer[i]]; while (!flat[(st + j) % n]) { ch.push(outer[(st + j + 1) % n]); j++; if (ch.length > n) break; }
      const s = shape(ch, false), q = box(ch), w = f(q[2] - q[0]), h = f(q[3] - q[1]);
      const round = s.arcs.length === 1 && s.key.length <= 4 && Math.abs(w - s.arcs[0].r) < 1 + s.arcs[0].r * .06 && Math.abs(h - s.arcs[0].r) < 1 + s.arcs[0].r * .06;
      if (round) { const c = s.arcs[0]; s.key = [[f(c.x), c.y > H / 2 ? H : 0], [c.x > W / 2 ? W : 0, f(c.y)]]; }
      add(round ? 'Yumaloq burchak' : ch.length === 2 ? 'Qiya kesim' : "O'yiq", 'T', ch, round ? { key: s.key, arcs: [] } : s, round ? 'R' + f(s.arcs[0].r) : `${w} × ${h}`);
      out[out.length - 1].open = true;
    }
  }
  const inF = F.filter((p) => p !== outer), outB = B.length ? big(B) : null, inB = B.filter((p) => p !== outB);
  for (const p of inF) if (inB.some((q) => same(p, q))) { const s = shapeX(p), q = box(p); if (!isHole(s)) add('Kesik', 'T', p, s, s.full ? 'Ø' + f(s.full.r * 2) : `${f(q[2] - q[0])} × ${f(q[3] - q[1])}`, 'teshib o\'tgan'); }
  // tubi bor joylar = paz yoki chuqurcha
  for (const [m, other, face, dep] of [[up, dn, 'A', (z) => T - z], [dn, up, 'B', (z) => z]]) for (const z of m.keys()) {
    if (z < .06 || z > T - .06 || [...other.keys()].some((k) => Math.abs(k - z) < .06)) continue;
    for (const p of loops(m.get(z))) { if (area(p) < 0) continue; const s = shape(p), q = box(p), w = q[2] - q[0], h = q[3] - q[1]; if (isHole(s) || Math.min(w, h) < .5) continue; add('Paz', face, p, s, s.full ? 'Ø' + f(s.full.r * 2) : `${f(Math.max(w, h))} × ${f(Math.min(w, h))}`, `chuqurligi ${f(dep(z))}`); }
  }
  return { cuts: out, face: F.length ? F : null };
}
