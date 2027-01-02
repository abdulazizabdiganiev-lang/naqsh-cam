// Belgilar: har biri oddiy bo'laklarga (yo'l, matn, rasm) aylanadi. Ekran ham, PDF ham shu bo'laklardan chiziladi, shuning uchun ikkalasi bir xil chiqadi
// O'lchov: sahifaning asl ko'rinishidagi nuqta (1/72 dyuym), y pastga
var SH = (function () {
  var cx = document.createElement('canvas').getContext('2d'), K = 0.5523;
  function en(s, fs, b, fn) { cx.font = (b ? '700 ' : '') + '100px ' + (fn || 'DJ'); try { cx.fontKerning = 'none'; } catch (e) { } return cx.measureText(s).width * fs / 100; }
  function mt(a) { var q = (a.q || 0) * Math.PI / 180, c = Math.cos(q), s = Math.sin(q); return [c, s, -s, c, a.x, a.y]; }
  function ap(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  function sil(m, dx, dy) { return m.slice(0, 4).concat(ap(m, dx, dy)); }
  function qut(m, x, y, w, h, r) { r = r || 0; var P = function (a, b) { return ap(m, a, b); }, k = r * (1 - K); if (!r) return [['M'].concat(P(x, y)), ['L'].concat(P(x + w, y)), ['L'].concat(P(x + w, y + h)), ['L'].concat(P(x, y + h)), ['Z']];
    return [['M'].concat(P(x + r, y)), ['L'].concat(P(x + w - r, y)), ['C'].concat(P(x + w - k, y), P(x + w, y + k), P(x + w, y + r)), ['L'].concat(P(x + w, y + h - r)), ['C'].concat(P(x + w, y + h - k), P(x + w - k, y + h), P(x + w - r, y + h)), ['L'].concat(P(x + r, y + h)), ['C'].concat(P(x + k, y + h), P(x, y + h - k), P(x, y + h - r)), ['L'].concat(P(x, y + r)), ['C'].concat(P(x, y + k), P(x + k, y), P(x + r, y)), ['Z']]; }
  function egri(p) { // qalam izi silliqlanadi
    var o = [['M', p[0][0], p[0][1]]], i, a = p[0], b, c, e; if (p.length < 3) { b = p[p.length - 1]; o.push(['L', b[0] + (p.length === 1 ? 0.01 : 0), b[1]]); return o; }
    for (i = 1; i < p.length; i++) { c = p[i]; e = i === p.length - 1 ? c : [(c[0] + p[i + 1][0]) / 2, (c[1] + p[i + 1][1]) / 2]; o.push(['C', a[0] + (c[0] - a[0]) * 2 / 3, a[1] + (c[1] - a[1]) * 2 / 3, e[0] + (c[0] - e[0]) * 2 / 3, e[1] + (c[1] - e[1]) * 2 / 3, e[0], e[1]]); a = e; } return o; }
  function uch(x1, y1, x2, y2, w) { var d = Math.hypot(x2 - x1, y2 - y1) || 1, u = [(x2 - x1) / d, (y2 - y1) / d], L = Math.min(Math.max(7, w * 4.2), d * 0.6), h = L * 0.38; return { t: 'yol', d: [['M', x2, y2], ['L', x2 - u[0] * L - u[1] * h, y2 - u[1] * L + u[0] * h], ['L', x2 - u[0] * L + u[1] * h, y2 - u[1] * L - u[0] * h], ['Z']], L: L, u: u }; }
  var ASC = 0.93, LH = 1.25;
  function satr(a) { return String(a.s).split('\n'); }
  // jadval: a.k — kataklar, a.w — eni, a.hd — birinchi qatori sarlavha. Ustun eni matniga qarab, sig'magan matn pastga tushadi
  var JK = new Map(); function sonmi(s) { return /^[-+]?[\d\s.,\u00a0]*\d\s*(%|so'm|som|ta|m²|m2|m|mm|sm|kg|dona)?$/i.test(String(s).trim()); }
  function kat1(a, r, u) { var z = a.s && a.s[r] && a.s[r][u] || {}, b = z.b == null ? a.hd && !r ? 1 : 0 : z.b; return { f: z.f || a.fs, b: b, l: z.l || (!(a.hd && !r) && sonmi(a.k[r][u]) ? 'r' : 'l') }; } // katak ko'rinishi: a.s — alohida berilgan kattalik, qalinlik, tekislash
  function jad(a) { var kl = JSON.stringify([a.k, a.w, a.fs, a.fn, a.hd, a.s]), j = JK.get(kl); if (j) return j; var P = a.fs * 0.45, n = a.k[0].length, N = [], W, u = 0, i, Y = [0], R;
    for (i = 0; i < n; i++) { var m = a.fs * 1.6, sz = m; a.k.forEach(function (q, r) { var z = kat1(a, r, i), t = String(q[i]); t.split('\n').forEach(function (x) { m = Math.max(m, en(x, z.f, z.b, a.fn)); }); (sonmi(t) || /^[\d.,]+\s*[×xX*]\s*[\d.,]+(\s*[×xX*]\s*[\d.,]+)?(\s*\S{1,3})?$/.test(t) ? [t] : t.split(/\s+/)).forEach(function (x) { sz = Math.max(sz, en(x, z.f, z.b, a.fn)); }); }); N.push([m + 2 * P + 0.5, sz + 2 * P + 0.5]); u += N[i][0]; }
    if (u <= a.w) W = N.map(function (q) { return q[0] * a.w / u; }); else { var kam = N.reduce(function (q, z) { return q + z[1]; }, 0); W = kam >= a.w ? N.map(function (q) { return q[1] * a.w / kam; }) : N.map(function (q) { return q[1] + (q[0] - q[1]) * (a.w - kam) / (u - kam); }); }
    function bol(s, w, z0) { var o = [], f = z0.f, b = z0.b; String(s).split('\n').forEach(function (L) { var q = ''; L.split(' ').forEach(function (z) { var t = q ? q + ' ' + z : z; if (en(t, f, b, a.fn) <= w) { q = t; return; } if (q) o.push(q); while (z.length > 1 && en(z, f, b, a.fn) > w) { var k = z.length - 1; while (k > 1 && en(z.slice(0, k), f, b, a.fn) > w) k--; o.push(z.slice(0, k)); z = z.slice(k); } q = z; }); o.push(q); }); return o; }
    R = a.k.map(function (q, r) { var h = 0, c = q.map(function (s, i) { var z = kat1(a, r, i); z.L = bol(s, W[i] - 2 * P + 0.01, z); h = Math.max(h, z.L.length * z.f * 1.25); return z; }); Y.push(Y[Y.length - 1] + h + P * 1.3); return c; });
    j = { W: W, Y: Y, R: R, P: P, h: Y[Y.length - 1] }; if (JK.size > 60) JK.clear(); JK.set(kl, j); return j; }
  function olch(a) { // qutisimon belgining eni va bo'yi
    if (a.t === 'img') return [a.w, a.h]; if (a.t === 'izoh') return [20, 20]; if (a.t === 'jad') return [a.w, jad(a).h]; if (a.t === 'stamp') return [en(a.s, a.fs, 1) + a.fs * 1.4, a.fs * 2]; var L = satr(a), w = Math.max.apply(null, L.map(function (s) { return en(s, a.fs, a.b, a.fn); })), h = L.length * a.fs * LH; if (a.bg && a.bg !== 'yoq') { w = Math.max(w, a.cw); h = Math.max(h, a.ch); } return [Math.max(w, 4), h]; }
  function uzun(a, N) { return Math.hypot(a.x2 - a.x1, a.y2 - a.y1) * 25.4 / 72 * (a.N || N); } // a.N: shu sahifaning masshtabi
  function bolak(a, N) { N = a.N || N;
    var o = [], c = a.c, w = a.w, op = a.o == null ? 1 : a.o, m, z, X, Y, W, H;
    if (a.t === 'pen' || a.t === 'mark') return [{ t: 'yol', d: egri(a.p), s: c, w: w, o: op, mul: a.t === 'mark' }];
    if (a.t === 'line') return [{ t: 'yol', d: [['M', a.x1, a.y1], ['L', a.x2, a.y2]], s: c, w: w, o: op }];
    if (a.t === 'arrow' || a.t === 'dim') {
      var e = uch(a.x1, a.y1, a.x2, a.y2, w), ik = a.t === 'dim', b = ik && uch(a.x2, a.y2, a.x1, a.y1, w), k = e.L * 0.7; e.f = c; e.o = op; if (b) { b.f = c; b.o = op; }
      o.push({ t: 'yol', d: [['M', a.x1 + (ik ? e.u[0] * k : 0), a.y1 + (ik ? e.u[1] * k : 0)], ['L', a.x2 - e.u[0] * k, a.y2 - e.u[1] * k]], s: c, w: w, o: op }, e); if (b) { o.push(b);
        var h = Math.max(5, w * 3), nx = -e.u[1], ny = e.u[0]; [[a.x1, a.y1], [a.x2, a.y2]].forEach(function (p) { o.push({ t: 'yol', d: [['M', p[0] - nx * h, p[1] - ny * h], ['L', p[0] + nx * h, p[1] + ny * h]], s: c, w: Math.max(0.5, w * 0.6), o: op }); });
        var s = uzun(a, N || 1); s = String(s >= 100 ? Math.round(s) : Math.round(s * 10) / 10); var g = Math.atan2(e.u[1], e.u[0]) * 180 / Math.PI + (a.q || 0); g = ((g + 180) % 360 + 360) % 360 - 180; if (g > 90 || g <= -90) g += 180; g -= (a.q || 0); m = mt({ x: (a.x1 + a.x2) / 2, y: (a.y1 + a.y2) / 2, q: g }); var tw = en(s, a.fs, 0); o.push({ t: 'mat', m: sil(m, -tw / 2, -w / 2 - a.fs * 0.3), s: s, fs: a.fs, c: c, o: op }); }
      return o; }
    X = Math.min(a.x1, a.x2); Y = Math.min(a.y1, a.y2); W = Math.abs(a.x2 - a.x1); H = Math.abs(a.y2 - a.y1); var I = [1, 0, 0, 1, 0, 0];
    if (a.t === 'rect') return [{ t: 'yol', d: qut(I, X, Y, W, H), s: c, w: w, f: a.f ? c : '', fo: 0.22, o: op }];
    if (a.t === 'yuza') { var ko = 25.4 / 72 * (N || 1), yz = W * ko * H * ko / 1e6, yo = function (v) { return String(v >= 100 ? Math.round(v) : Math.round(v * 10) / 10); }, S2 = [yo(W * ko) + ' × ' + yo(H * ko), (yz >= 0.01 ? Math.round(yz * 1000) / 1000 + ' m²' : Math.round(yz * 1e6) / 100 + ' sm²').replace('.', ',')]; o.push({ t: 'yol', d: qut(I, X, Y, W, H), s: c, w: w, f: c, fo: 0.12, o: op }); m = mt({ x: X + W / 2, y: Y + H / 2, q: a.q ? -a.q : 0 }); S2.forEach(function (s, i) { o.push({ t: 'mat', m: sil(m, -en(s, a.fs, 0) / 2, (i ? 1.05 : -0.2) * a.fs), s: s, fs: a.fs, c: c, o: op }); }); return o; }
    if (a.t === 'hide') return [{ t: 'yol', d: qut(I, X, Y, W, H), f: '#000000', o: 1 }];
    if (a.t === 'oval') { var rx = W / 2, ry = H / 2, x0 = X + rx, y0 = Y + ry; return [{ t: 'yol', d: [['M', x0 + rx, y0], ['C', x0 + rx, y0 + ry * K, x0 + rx * K, y0 + ry, x0, y0 + ry], ['C', x0 - rx * K, y0 + ry, x0 - rx, y0 + ry * K, x0 - rx, y0], ['C', x0 - rx, y0 - ry * K, x0 - rx * K, y0 - ry, x0, y0 - ry], ['C', x0 + rx * K, y0 - ry, x0 + rx, y0 - ry * K, x0 + rx, y0], ['Z']], s: c, w: w, f: a.f ? c : '', fo: 0.22, o: op }]; }
    m = mt(a); z = olch(a);
    if (a.t === 'img') return [{ t: 'ras', m: m, w: a.w, h: a.h, i: a.i, o: op, tar: a.tar }];
    if (a.t === 'izoh') return [{ t: 'yol', d: [['M'].concat(ap(m, 1, 1)), ['L'].concat(ap(m, 19, 1)), ['L'].concat(ap(m, 19, 14)), ['L'].concat(ap(m, 10, 14)), ['L'].concat(ap(m, 5, 19)), ['L'].concat(ap(m, 5, 14)), ['L'].concat(ap(m, 1, 14)), ['Z']], s: '#8a6a00', w: 1, f: '#ffd84d', o: 1 }].concat([5, 8, 11].map(function (y) { return { t: 'yol', d: [['M'].concat(ap(m, 4, y)), ['L'].concat(ap(m, 16, y))], s: '#8a6a00', w: 0.9, o: 1 }; }));
    if (a.t === 'jad') { var j = jad(a), x0 = 0, lw = Math.max(0.4, a.fs * 0.06); o.push({ t: 'yol', d: qut(m, 0, 0, a.w, j.h), f: '#ffffff', o: 1 }); if (a.hd) o.push({ t: 'yol', d: qut(m, 0, 0, a.w, j.Y[1]), f: '#e6e9ec', o: 1 }); var C = []; j.Y.forEach(function (y) { C.push(['M'].concat(ap(m, 0, y)), ['L'].concat(ap(m, a.w, y))); }); C.push(['M'].concat(ap(m, 0, 0)), ['L'].concat(ap(m, 0, j.h))); j.W.forEach(function (w1, i) { j.R.forEach(function (q, r) { var z = q[i], bo = (j.Y[r + 1] - j.Y[r] - z.L.length * z.f * 1.25) / 2; z.L.forEach(function (s, l) { if (!s) return; var e = en(s, z.f, z.b, a.fn); o.push({ t: 'mat', m: sil(m, z.l === 'r' ? x0 + w1 - j.P - e : z.l === 'c' ? x0 + (w1 - e) / 2 : x0 + j.P, j.Y[r] + bo + z.f * 0.97 + l * z.f * 1.25), s: s, fs: z.f, c: c, b: z.b, fn: a.fn, o: 1 }); }); }); x0 += w1; C.push(['M'].concat(ap(m, x0, 0)), ['L'].concat(ap(m, x0, j.h))); }); o.splice(a.hd ? 2 : 1, 0, { t: 'yol', d: C, s: c, w: lw, o: 1 }); return o; }
    if (a.t === 'stamp') { var f = a.fs; return [{ t: 'yol', d: qut(m, 0, 0, z[0], z[1], f * 0.35), s: c, w: f * 0.13, f: '#ffffff', fo: 0.6, o: 1 }, { t: 'yol', d: qut(m, f * 0.2, f * 0.2, z[0] - f * 0.4, z[1] - f * 0.4, f * 0.2), s: c, w: f * 0.045, o: 1 }, { t: 'mat', m: sil(m, f * 0.7, f * 1.36), s: a.s, fs: f, c: c, b: 1, o: 1 }]; }
    if (a.bg && a.bg !== 'yoq') o.push({ t: 'yol', d: qut(m, 0, 0, a.cw, a.ch), f: a.bg, o: 1 });
    satr(a).forEach(function (s, i) { if (s) o.push({ t: 'mat', m: sil(m, 0, (a.by || a.fs * ASC) + i * a.fs * LH), s: s, fs: a.fs, c: c, b: a.b, fn: a.fn, o: op }); }); return o;
  }
  function kes(p, a, b) { var d = [b[0] - a[0], b[1] - a[1]], l = d[0] * d[0] + d[1] * d[1], t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l)) : 0; return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t); }
  function ich(a, p) { var q = (a.q || 0) * Math.PI / 180, x = p[0] - a.x, y = p[1] - a.y; return [x * Math.cos(q) + y * Math.sin(q), -x * Math.sin(q) + y * Math.cos(q)]; }
  function QU(a) { return /^(text|img|stamp|izoh|jad)$/.test(a.t); }
  function tegdi(a, p, e) {
    if (a.p) { e += a.w / 2; if (a.p.length === 1) return Math.hypot(p[0] - a.p[0][0], p[1] - a.p[0][1]) < e; for (var i = 1; i < a.p.length; i++) if (kes(p, a.p[i - 1], a.p[i]) < e) return true; return false; }
    if (QU(a)) { var z = olch(a), l = ich(a, p); return l[0] > -e / 2 && l[1] > -e / 2 && l[0] < z[0] + e / 2 && l[1] < z[1] + e / 2; }
    if (/^(line|arrow|dim)$/.test(a.t)) return kes(p, [a.x1, a.y1], [a.x2, a.y2]) < e + a.w / 2 + (a.t === 'dim' ? a.fs / 2 : 0);
    return p[0] > Math.min(a.x1, a.x2) - e && p[0] < Math.max(a.x1, a.x2) + e && p[1] > Math.min(a.y1, a.y2) - e && p[1] < Math.max(a.y1, a.y2) + e; }
  function sur(a, dx, dy) { if (a.p) a.p = a.p.map(function (q) { return [q[0] + dx, q[1] + dy]; }); else if (QU(a)) { a.x += dx; a.y += dy; } else { a.x1 += dx; a.x2 += dx; a.y1 += dy; a.y2 += dy; } }
  function tut(a) { // ushlagichlar: [nomi, x, y]
    if (a.p || a.t === 'izoh') return []; if (QU(a)) { var z = olch(a), m = mt(a); return [['br'].concat(ap(m, z[0], z[1]))]; } if (/^(line|arrow|dim)$/.test(a.t)) return [['1', a.x1, a.y1], ['2', a.x2, a.y2]]; return [['11', a.x1, a.y1], ['21', a.x2, a.y1], ['12', a.x1, a.y2], ['22', a.x2, a.y2]]; }
  function ramka(a) { if (a.p) { var x = a.p.map(function (q) { return q[0]; }), y = a.p.map(function (q) { return q[1]; }), k = a.w / 2 + 2, X = Math.min.apply(null, x) - k, Y = Math.min.apply(null, y) - k; return qut([1, 0, 0, 1, 0, 0], X, Y, Math.max.apply(null, x) + k - X, Math.max.apply(null, y) + k - Y); } if (QU(a)) { var z = olch(a); return qut(mt(a), 0, 0, z[0], z[1]); } if (/^(line|arrow|dim)$/.test(a.t)) return null; return qut([1, 0, 0, 1, 0, 0], Math.min(a.x1, a.x2), Math.min(a.y1, a.y2), Math.abs(a.x2 - a.x1), Math.abs(a.y2 - a.y1)); }
  return { jad: jad, sonmi: sonmi, en: en, olch: olch, bolak: bolak, tegdi: tegdi, sur: sur, tut: tut, ramka: ramka, ich: ich, QU: QU, uzun: uzun, ASC: ASC, LH: LH, d: function (D) { return D.map(function (c) { return c[0] + c.slice(1).map(function (v) { return Math.round(v * 100) / 100; }).join(' '); }).join(''); } };
})();
