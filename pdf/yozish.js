// PDF yig'ish. Belgilar vektor va haqiqiy matn bo'lib yoziladi. «Yashirish» bor sahifa rasmga aylantiriladi: ostidagi matn faylda qolmaydi
var YOZ = (function () {
  var L = PDFLib, FB = {};
  // «Yashirish»gacha qo'yilgan hamma belgi sahifa rasmiga qo'shib yuboriladi: ostida hech narsa qolmasin. Javob: rasmga kiradigan belgilar soni
  function PISH(p, hamma) { if (hamma) return p.a.length; for (var i = p.a.length - 1; i >= 0; i--) if (p.a[i].t === 'hide') return i + 1; return 0; }
  function rgb(h) { h = parseInt(h.slice(1), 16); return [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; }
  function bayt(u) { return fetch(u).then(function (r) { if (!r.ok) throw Error(u); return r.arrayBuffer(); }); }
  function teskari(m) { var d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; }
  async function bayt0(m) { return m.b instanceof Blob ? new Uint8Array(await m.b.arrayBuffer()) : m.b.slice(); } // manbaning to'liq baytlari: katta fayl diskda turadi, faqat kerak bo'lganda o'qiladi
  async function lib(m) { // manbaning tahrirlanadigan nusxasi; o'qib bo'lmasa null
    if (!m.rasm && !m.lib) try { m.lib = await L.PDFDocument.load(await bayt0(m), { updateMetadata: false, parseSpeed: 3000 }); if (m.lib.getPageCount() !== m.n) throw 0; } catch (e) { m.rasm = 1; m.lib = null; } return m.rasm ? null : m.lib; }
  async function birS(m, i, e, yas, B) { // bitta sahifali hujjat: e — tahrir, yas — izoh va formalar ham tarkibga qo'shiladi
    var l = await lib(m); if (!l) throw Error('himoyalangan'); var d = await L.PDFDocument.create(), C = L.PDFObjectCopier.for(l.context, d.context), n = C.copy(l.getPage(i).node), pg = L.PDFPage.of(n, d.context.register(n), d), oc = l.catalog.get(L.PDFName.of('OCProperties')); if (oc) d.catalog.set(L.PDFName.of('OCProperties'), C.copy(oc)); d.addPage(pg);
    var yo = TAR.qatlam(l, l.getPage(i)), faq = e && e.f; if (!TAR.bosh(e) || B || yo.length) { var T = TAR.tahlil(d.context, pg); e = TAR.qirq(T, e, { B: B, yo: yo }); TAR.qoy(d, pg, T, TAR.qayta(T, e)); if (faq) pg.node.delete(L.PDFName.of('Annots')); else TAR.izohKes(d, pg, e.k); } if (yas) { TAR.yopish(d, pg, B); pg.node.delete(L.PDFName.of('Annots')); } await d.flush(); TAR.axlat(d); return d; }
  // pages: sahifalar, M: manbalar, IMG: rasmlar, N: masshtab, rasmga(p): sahifa rasmi (JPEG bayt)
  async function yig(pages, M, IMG, N, rasmga, qadam, hammaR) {
    var out = null, joy = [], i, p, m, fnt = {}, img = {}, gs = {}, kerakR = pages.map(function (q) { return !!(hammaR || q.s && M[q.s].rasm || PISH(q)); });
    for (i = 0; i < pages.length; i++) { m = pages[i].s && M[pages[i].s]; if (m) await lib(m); if (m && m.rasm) kerakR[i] = true; }
    var bir = pages[0].s, asl = bir && !kerakR.some(Boolean) && pages.length === M[bir].n && pages.every(function (q, j) { return q.s === bir && q.i === j; });
    if (asl) { out = await L.PDFDocument.load(await bayt0(M[bir]), { updateMetadata: false, parseSpeed: 3000 }); joy = out.getPages(); } // tartib o'zgarmagan: mundarija, havola va formalar ham saqlanadi
    else {
      out = await L.PDFDocument.create(); var guruh = {}; pages.forEach(function (q, j) { if (!q.s || kerakR[j]) return; var k = 0; while (guruh[q.s + '|' + k] && guruh[q.s + '|' + k].some(function (g) { return g[0] === q.i; })) k++; (guruh[q.s + '|' + k] = guruh[q.s + '|' + k] || []).push([q.i, j]); });
      for (var g in guruh) { var C = await out.copyPages(M[g.split('|')[0]].lib, guruh[g].map(function (x) { return x[0]; })); guruh[g].forEach(function (x, j) { joy[x[1]] = C[j]; }); }
      for (i = 0; i < pages.length; i++) { p = pages[i]; if (joy[i]) { out.addPage(joy[i]); continue; } joy[i] = out.addPage([p.w, p.h]); if (kerakR[i]) { if (qadam) qadam(i); var J = await out.embedJpg(await rasmga(p)); joy[i].drawImage(J, { x: 0, y: 0, width: p.w, height: p.h }); } }
    }
    var tahr = 0; for (i = 0; i < pages.length; i++) { p = pages[i]; if (!p.s || kerakR[i]) continue; var yoq = asl ? [] : TAR.qatlam(M[p.s].lib, M[p.s].lib.getPage(p.i)); if (TAR.bosh(p.e) && !yoq.length) continue; tahr = 1; var T = TAR.tahlil(out.context, joy[i]); TAR.qoy(out, joy[i], T, TAR.qayta(T, TAR.qirq(T, p.e, { yo: yoq }))); joy[i].node.delete(L.PDFName.of('Thumb')); if (p.e && p.e.f) joy[i].node.delete(L.PDFName.of('Annots')); else if (p.e) TAR.izohKes(out, joy[i], p.e.k); }
    var tk = {}; async function tarF(t) { var k = JSON.stringify([t.s, t.i, t.e, t.v, t.yas]); if (!tk[k]) { var tv = teskari(t.vt), X = [[t.v[0], t.v[1]], [t.v[0] + t.v[2], t.v[1] + t.v[3]]].map(function (q) { return TAR.nq(tv, q[0], q[1]); }), d = await birS(M[t.s], t.i, t.e, t.yas, [Math.min(X[0][0], X[1][0]), Math.min(X[0][1], X[1][1]), Math.max(X[0][0], X[1][0]), Math.max(X[0][1], X[1][1])]), P = d.getPages()[0]; if (!P.node.get(L.PDFName.of('Contents'))) P.pushOperators(L.pushGraphicsState(), L.popGraphicsState()); tk[k] = await out.embedPage(P, { left: Math.min(X[0][0], X[1][0]), right: Math.max(X[0][0], X[1][0]), bottom: Math.min(X[0][1], X[1][1]), top: Math.max(X[0][1], X[1][1]) }, [1, 0, 0, 1, 0, 0]); } return tk[k]; }
    function izoh(pg, a, tv) { var z = SH.olch(a), A1 = TAR.nq(tv, a.x, a.y), A2 = TAR.nq(tv, a.x + z[0], a.y + z[1]), A = [Math.min(A1[0], A2[0]), Math.max(A1[1], A2[1])], cx = out.context, mt = function (s) { return L.PDFHexString.fromText(s); }, q = '1 .85 .3 rg .54 .42 0 RG 1 w 1 19 m 19 19 l 19 6 l 10 6 l 5 1 l 5 6 l 1 6 l h B .9 w 4 15 m 16 15 l 4 12 m 16 12 l 4 9 m 16 9 l S', f = cx.register(cx.flateStream(q, { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 20, 20] })); pg.node.addAnnot(cx.register(cx.obj({ Type: 'Annot', Subtype: 'Text', Rect: [A[0], A[1] - z[1], A[0] + z[0], A[1]], Contents: mt(a.s), T: mt('Nurafshon PDF'), M: L.PDFString.fromDate(new Date()), Name: 'Comment', C: [1, 0.85, 0.3], F: 28, AP: { N: f } }))); }
    out.registerFontkit(fontkit); out.setProducer('Nurafshon PDF'); out.setModificationDate(new Date());
    var FN = { DJ: ['DejaVuSans', 'DejaVuSans-Bold'], LS: ['LiberationSans-Regular', 'LiberationSans-Bold'], LT: ['LiberationSerif-Regular', 'LiberationSerif-Bold'] };
    async function shrift(b, fn) { fn = FN[fn] ? fn : 'DJ'; var k = fn + (b ? 'B' : 'R'); if (!fnt[k]) { FB[k] = FB[k] || await bayt('l/' + FN[fn][b ? 1 : 0] + '.ttf'); fnt[k] = await out.embedFont(FB[k], { subset: true }); } return fnt[k]; }
    async function rasm(id) { if (!img[id]) { var u = IMG[id], b = await bayt(u); img[id] = /^data:image\/png/.test(u) ? await out.embedPng(b) : await out.embedJpg(b); } return img[id]; }
    function holat(pg, o, mul) { var k = Math.round(o * 100) + (mul ? 'm' : ''); if (!gs[k]) gs[k] = out.context.register(out.context.obj({ Type: 'ExtGState', ca: o, CA: o, BM: mul ? 'Multiply' : 'Normal' })); pg.node.setExtGState(L.PDFName.of('NG' + k), gs[k]); return L.setGraphicsState('NG' + k); }
    for (i = 0; i < pages.length; i++) {
      p = pages[i]; var pg = joy[i], r = kerakR[i] || !p.s, vt = r ? [1, 0, 0, -1, 0, p.h] : p.vt, ops = [L.pushGraphicsState(), L.concatTransformationMatrix.apply(null, teskari(vt)), L.setLineCap(1), L.setLineJoin(1)], bor = 0; pg.setRotation(L.degrees(((r ? 0 : p.ir) + p.r) % 360));
      p.a.forEach(function (a, j) { if (a.t === 'izoh' && !p.a.slice(j).some(function (h) { return h.t === 'hide' && SH.tegdi(h, [a.x + 10, a.y + 10], 10); })) izoh(pg, a, teskari(vt)); });
      for (var a of p.a.slice(kerakR[i] ? PISH(p, hammaR) : 0)) { if (a.t === 'izoh') continue; for (var b of SH.bolak(a, N)) { bor = 1;
        if (b.t === 'yol') { var yol = function () { b.d.forEach(function (c) { ops.push(c[0] === 'M' ? L.moveTo(c[1], c[2]) : c[0] === 'L' ? L.lineTo(c[1], c[2]) : c[0] === 'C' ? L.appendBezierCurve(c[1], c[2], c[3], c[4], c[5], c[6]) : L.closePath()); }); };
          if (b.f) { ops.push(holat(pg, (b.fo || 1) * b.o), L.setFillingRgbColor.apply(null, rgb(b.f))); yol(); ops.push(L.fill()); } if (b.s) { ops.push(holat(pg, b.o, b.mul), L.setStrokingRgbColor.apply(null, rgb(b.s)), L.setLineWidth(b.w)); yol(); ops.push(L.stroke()); } }
        else if (b.t === 'mat') { var F = await shrift(b.b, b.fn), nm = 'NF' + (b.fn || 'DJ') + (b.b ? 'B' : 'R'), t = b.m; pg.node.setFontDictionary(L.PDFName.of(nm), F.ref); ops.push(holat(pg, b.o), L.setFillingRgbColor.apply(null, rgb(b.c)), L.beginText(), L.setFontAndSize(nm, b.fs), L.setTextMatrix(t[0], t[1], -t[2], -t[3], t[4], t[5]), L.showText(F.encodeText(b.s)), L.endText()); }
        else if (b.tar) { var tf = await tarF(b.tar), tn = 'NT' + tf.ref.tag.replace(/\W/g, ''), tg = b.tar.v, tq = b.m; pg.node.setXObject(L.PDFName.of(tn), tf.ref); ops.push(L.pushGraphicsState(), holat(pg, b.o), L.concatTransformationMatrix.apply(null, tq), L.concatTransformationMatrix(b.w / tg[2], 0, 0, b.h / tg[3], 0, 0), L.concatTransformationMatrix(1, 0, 0, 1, -tg[0], -tg[1]), L.concatTransformationMatrix.apply(null, b.tar.vt), L.drawObject(tn), L.popGraphicsState()); }
        else { var I = await rasm(b.i), xn = 'NI' + String(b.i).replace(/\W/g, ''), q = b.m; pg.node.setXObject(L.PDFName.of(xn), I.ref); ops.push(L.pushGraphicsState(), holat(pg, b.o), L.concatTransformationMatrix(b.w * q[0], b.w * q[1], -b.h * q[2], -b.h * q[3], q[4] + b.h * q[2], q[5] + b.h * q[3]), L.drawObject(xn), L.popGraphicsState()); } } }
      ops.push(L.popGraphicsState()); if (bor) pg.pushOperators.apply(pg, ops);
    }
    if (tahr) { await out.flush(); TAR.axlat(out); } return out.save({ objectsPerTick: 3000 });
  }
  return { yig: yig, PISH: PISH, lib: lib, bir: birS };
})();
