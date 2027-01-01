// Panel sirtidan (uchburchaklardan) o'yiq, kesik va pazlarni topadi
/** Chizmadagi son: butun songa 0.1 mm gacha yaqin bo'lsa butun qilib ko'rsatiladi (14.9 -> 15) */
export const snap = (v) => { const n = Math.round(v); return Math.abs(v - n) < .105 ? n : Math.round(v * 10) / 10; };
const key = (p) => Math.round(p[0] * 20) + ',' + Math.round(p[1] * 20);
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const box = (p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return [a, b, c, d]; };
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const turn = (a, b, c) => Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) * 180 / Math.PI;

/** Chegara qirralaridan yopiq konturlar: tashqi kontur musbat, ichki teshik manfiy yuzali */
function loops(tris) {
  const cancel = (L) => { const E = new Map(); for (const [a, b] of L) { const k = key(a), m = key(b); if (k === m) continue; const r = m + '|' + k, v = E.get(r); if (v && v.length) v.pop(); else (E.get(k + '|' + m) || E.set(k + '|' + m, []).get(k + '|' + m)).push([a, b]); } return [...E.values()].flat(); };
  let E = cancel(tris.flatMap((t) => [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]));
  // qo'shni uchburchaklar qirrasi turlicha bo'lingan bo'lsa, qirrani shu nuqtalarda bo'lamiz
  const V = [...new Map(E.flat().map((p) => [key(p), p])).values()];
  E = cancel(E.flatMap(([a, b]) => {
    const l = len(a, b), on = []; for (const p of V) { const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l; if (t > .06 && t < l - .06 && Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / l < .012) on.push([t, p]); }
    const q = [a, ...on.sort((x, y) => x[0] - y[0]).map((x) => x[1]), b]; return q.slice(1).map((p, i) => [q[i], p]);
  }));
  const from = new Map(); for (const e of E) { const k = key(e[0]); (from.get(k) || from.set(k, []).get(k)).push(e); }
  const out = [];
  for (const L of from.values()) while (L.length) {
    let e = L.pop(); const s = key(e[0]), pts = [e[0]]; let ok = false;
    for (let n = 0; n < 50000; n++) {
      const k = key(e[1]); if (k === s) { ok = true; break; } pts.push(e[1]); const q = from.get(k); if (!q || !q.length) break;
      let j = q.length - 1; if (q.length > 1) { let m = -999; q.forEach((c, i) => { const t = turn(e[0], e[1], c[1]); if (t > m) { m = t; j = i; } }); } // tutashgan burchakda alohida konturlarga ajratadi
      e = q.splice(j, 1)[0];
    }
    if (ok && pts.length > 2) { const p = simple(pts); if (p.length > 2 && Math.abs(area(p)) > .5) out.push(p); }
  }
  return out;
}
function simple(p) { // bir chiziqdagi ortiqcha nuqtalarni olib tashlaydi
  let q = p; for (let i = 0, same = 0; q.length > 3 && same < q.length;) {
    const n = q.length, a = q[(i + n - 1) % n], b = q[i % n], c = q[(i + 1) % n], l = len(a, c) || 1;
    const off = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l;
    if (off < .008 && Math.abs(turn(a, b, c)) < 90) { q = q.filter((_, k) => k !== i % n); i = Math.max(0, i % n - 1); same = 0; } else { i = (i + 1) % n; same++; }
  }
  return q;
}
/** Nuqtalarga eng mos aylana */
function fit(p) {
  const n = p.length, mx = p.reduce((s, q) => s + q[0], 0) / n, my = p.reduce((s, q) => s + q[1], 0) / n;
  let uu = 0, vv = 0, uv = 0, a = 0, b = 0;
  for (const q of p) { const u = q[0] - mx, v = q[1] - my, w = u * u + v * v; uu += u * u; vv += v * v; uv += u * v; a += u * w / 2; b += v * w / 2; }
  const d = uu * vv - uv * uv; if (Math.abs(d) < 1e-9) return null;
  const x = (a * vv - b * uv) / d, y = (b * uu - a * uv) / d, r = Math.sqrt(x * x + y * y + (uu + vv) / n); return { x: x + mx, y: y + my, r, err: Math.max(...p.map((q) => Math.abs(len(q, [x + mx, y + my]) - r))) };
}
/** Kontur nuqtalari: burchaklar (key) va yoylar. Butun aylana bo'lsa - full */
function shape(p, closed, tol) {
  const n = p.length;
  if (closed && n >= 8) { const c = fit(p), L = p.map((a, i) => len(a, p[(i + 1) % n])); if (c && c.err < tol && Math.max(...L) < Math.min(...L) * 2.5 + .2) return { full: c, key: [[c.x, c.y]], arcs: [] }; }
  let q = p; if (closed) { let m = 0; p.forEach((a, i) => { if (len(a, p[(i + 1) % n]) > len(p[m], p[(m + 1) % n])) m = i; }); q = [...p.slice(m + 1), ...p.slice(0, m + 1)]; } // eng uzun qirradan keyin boshlaymiz
  const at = (i) => closed ? q[(i + n) % n] : q[i], T = (i) => at(i - 1) && at(i + 1) ? turn(at(i - 1), at(i), at(i + 1)) : null;
  const key = [], arcs = [];
  for (let i = 0; i < n;) {
    let j = i + 1, best = null; const sg = i + 2 < n ? Math.sign(T(i + 1)) : 0;
    while (j + 1 < n) { // yoyni nuqtama-nuqta cho'zamiz
      const t = T(j), a = len(at(j - 1), at(j)), b = len(at(j), at(j + 1)); if (!sg || Math.sign(t) !== sg || Math.abs(t) > 46 || Math.max(a, b) > Math.min(a, b) * 1.7 + .1) break;
      const pts = q.slice(i, j + 2), c = fit(pts); if (!c || c.err > tol || c.r > 20000) break; j++; best = { c, j };
    }
    if (best) {
      const k = best.j - i + 1, mid = Math.abs(T(i + 1)), e0 = T(i), e1 = T(best.j), L = [len(at(i), at(i + 1)), len(at(i + 1), at(i + 2))];
      // uch nuqtali yoyga faqat ikki yoni urinma bo'lsa ishonamiz (aks holda bu oddiy siniq chiziq)
      const smooth = (e) => e == null || Math.abs(Math.abs(e) - mid / 2) < mid * .2 + .5;
      if (k >= 4 && mid < 36 || k === 3 && Math.max(...L) < Math.min(...L) * 1.06 + .03 && smooth(e0) && smooth(e1)) { arcs.push(best.c); key.push(at(i), at(best.j)); i = best.j; if (i >= n - 1) break; continue; }
    }
    key.push(at(i)); i++;
  }
  return { key: [...new Map(key.map((a) => [a.map((v) => Math.round(v * 10)).join(), a])).values()], arcs };
}

/** pos: uchburchak nuqtalari, b: panel gabariti, holes: parmalangan teshiklar, exact: Bazis konturidagi aylanalar.
 *  Uchburchak yo'nalishiga ishonmaydi: yuza va chuqurlik qaysi tomondan ochiqligiga qarab aniqlanadi. */
export function findCuts(pos, b, holes, exact, tol = .04) {
  const W = b[3] - b[0], H = b[4] - b[1], T = b[5] - b[2], planes = [];
  for (let i = 0; i < pos.length; i += 9) {
    const z = pos[i + 2] - b[2]; if (Math.abs(pos[i + 5] - b[2] - z) > .03 || Math.abs(pos[i + 8] - b[2] - z) > .03) continue;
    const t = [0, 3, 6].map((k) => [pos[i + k] - b[0], pos[i + k + 1] - b[1]]), a = area(t); if (Math.abs(a) < 1e-5) continue;
    if (a < 0) t.reverse(); t.bb = box(t);
    let p = planes.find((q) => Math.abs(q.z - z) < .06); if (!p) planes.push(p = { z, u: [], d: [] }); (a > 0 ? p.u : p.d).push(t);
  }
  const has = (L, x, y) => L.some((t) => { const q = t.bb; if (x < q[0] - .01 || x > q[2] + .01 || y < q[1] - .01 || y > q[3] + .01) return false; for (let i = 0; i < 3; i++) { const a = t[i], c = t[(i + 1) % 3]; if ((c[0] - a[0]) * (y - a[1]) - (c[1] - a[1]) * (x - a[0]) < -1e-4 * len(a, c)) return false; } return true; });
  const face = (z) => { const p = planes.find((q) => Math.abs(q.z - z) < .06); return p ? [...p.u, ...p.d] : []; }, Ft = face(T), Bt = face(0), F = loops(Ft), B = loops(Bt);
  const f = snap, out = [], rad = (s) => [...new Set(s.arcs.map((a) => f(a.r)))].map((r) => 'R' + r).join(', ');
  const sh = (p) => { const s = shape(p, true, tol), c = s.full && (exact || []).find((q) => Math.hypot(q[0] - b[0] - s.full.x, q[1] - b[1] - s.full.y) < 1 && Math.abs(q[2] - s.full.r) < 1); if (c) { s.full = { x: c[0] - b[0], y: c[1] - b[1], r: c[2] }; s.key = [[s.full.x, s.full.y]]; } return s; };
  const isHole = (s) => s.full && holes.some((h) => Math.abs(h.x - s.full.x) < .6 && Math.abs(h.y - s.full.y) < .6 && Math.abs(h.d / 2 - s.full.r) < .6);
  const add = (name, face, p, s, size, extra, open) => out.push({ name, face, poly: p, box: box(p), pts: s.key, size, extra: [extra, rad(s)].filter(Boolean).join(' · '), open });
  const near = (p, q, e = .3) => box(p).every((v, i) => Math.abs(v - box(q)[i]) < e), within = (p, q) => { const a = box(p), c = box(q); return a[0] > c[0] - .3 && a[1] > c[1] - .3 && a[2] < c[2] + .3 && a[3] < c[3] + .3; };

  // 1. tubi bor joylar: paz va chuqurchalar
  const floors = [], pick = (p, L) => { for (const t of L) { const x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3; if (inside(p, x, y)) return [x, y]; } const q = box(p); return [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]; };
  for (const pl of planes) {
    if (pl.z < .06 || pl.z > T - .06) continue;
    let U = loops(pl.u), D = loops(pl.d); // qatlamlar chegarasida bir xil konturlar ikki tomondan uchraydi: ular paz emas
    U = U.filter((p) => { const i = D.findIndex((q) => near(p, q)); if (i < 0) return true; D.splice(i, 1); return false; });
    const all = [...pl.u, ...pl.d];
    for (const p of [...U, ...D]) {
      const c = pick(p, all), a = !has(Ft, ...c), d = !has(Bt, ...c); if (a === d) continue;
      floors.push({ p, face: a ? 'A' : 'B', dep: a ? T - pl.z : pl.z, t: all.filter((t) => inside(p, (t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3)) });
    }
  }
  const Lt = floors.flatMap((q) => q.t), solid = (x, y) => has(Ft, x, y) || has(Bt, x, y) || has(Lt, x, y);
  // qirra ortida (material tashqarisida) hech narsa bo'lmasa - bu joy teshib o'tgan
  const gone = (a, c) => { const l = len(a, c), x = (c[1] - a[1]) / l * .3, y = -(c[0] - a[0]) / l * .3; return [.25, .5, .75].filter((k) => !solid(a[0] + (c[0] - a[0]) * k + x, a[1] + (c[1] - a[1]) * k + y)).length >= 2; };

  // 2. tashqi kontur: o'yiq, qiya kesim, yumaloq burchak. Ikkala yuzadan qidiramiz, takrorini tashlaymiz
  const e = tol > .1 ? .06 : .02, on = (a, c) => [[0, 0], [0, W], [1, 0], [1, H]].some(([i, v]) => Math.abs(a[i] - v) < e && Math.abs(c[i] - v) < e), found = [];
  for (const S of [F, B]) for (const o of S) {
    const n = o.length;
    if (area(o) > 0) {
      const flat = o.map((a, i) => on(a, o[(i + 1) % n]) || !gone(a, o[(i + 1) % n])), st = flat.indexOf(true);
      if (st < 0) { found.push({ k: 'shape', p: o }); continue; }
      for (let j = 1; j <= n; j++) {
        if (flat[(st + j) % n]) continue;
        const ch = [o[(st + j) % n]]; while (!flat[(st + j) % n]) { ch.push(o[(st + j + 1) % n]); j++; if (ch.length > n) break; }
        found.push({ k: 'chain', p: ch });
      }
    } else {
      const g = o.map((a, i) => gone(a, o[(i + 1) % n])), c = g.filter(Boolean).length, L = (k) => o.reduce((s, a, i) => s + (g[i] || k ? len(a, o[(i + 1) % n]) : 0), 0);
      if (L(false) > L(true) * .97) found.push({ k: 'cut', p: o }); else if (c) found.push({ k: 'part', p: o.filter((_, i) => g[i] || g[(i + n - 1) % n]) });
    }
  }
  const rank = { cut: 0, shape: 0, chain: 1, part: 2 }, ext = (p) => { const q = box(p); return (q[2] - q[0]) + (q[3] - q[1]); };
  found.sort((x, y) => rank[x.k] - rank[y.k] || ext(y.p) - ext(x.p)); const kept = [];
  for (const q of found) if (!kept.some((c) => near(q.p, c.p) || (q.k === 'chain' && c.k !== 'shape' || q.k === 'part') && within(q.p, c.p))) kept.push(q);
  for (const { k, p } of kept) {
    const q = box(p), w = q[2] - q[0], h = q[3] - q[1];
    if (k === 'chain') {
      const s = shape(p, false, tol), c = s.arcs[0], round = s.arcs.length === 1 && s.key.length <= 3 && [w, h].every((v) => Math.abs(v - c.r) < 1 + c.r * .06) ;
      if (round) s.key = [[f(c.x), c.y > H / 2 ? H : 0], [c.x > W / 2 ? W : 0, f(c.y)]];
      if (Math.max(w, h) < .2) continue;
      if (round) add('Yumaloq burchak', 'T', p, { key: s.key, arcs: [] }, 'R' + f(c.r), '', true); else add(p.length === 2 ? 'Qiya kesim' : s.arcs.length === 1 && s.key.length === 2 ? 'Yoy kesim' : "O'yiq", 'T', p, s, `${f(w)} × ${f(h)}`, '', true);
    } else {
      const s = sh(p); if (isHole(s)) continue;
      const size = s.full ? 'Ø' + f(s.full.r * 2) : `${f(w)} × ${f(h)}`;
      if (k === 'shape') add(s.full ? 'Doira' : 'Shakl', 'T', p, s, size); else add('Kesik', 'T', p, s, size, k === 'part' ? "paz bilan kesishgan, Bazis'da tekshiring" : "teshib o'tgan", k === 'part');
    }
  }
  for (const q of floors) { const s = sh(q.p), c = box(q.p), w = c[2] - c[0], h = c[3] - c[1]; if (isHole(s) || Math.min(w, h) < .5) continue; add('Paz', q.face, q.p, s, s.full ? 'Ø' + f(s.full.r * 2) : `${f(Math.max(w, h))} × ${f(Math.min(w, h))}`, `chuqurligi ${f(q.dep)}`); }
  return { cuts: out, face: F.length ? F : null };
}
function inside(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
