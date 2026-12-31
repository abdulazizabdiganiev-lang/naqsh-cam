// PDF yig'ish. Belgilar vektor va haqiqiy matn bo'lib yoziladi. «Yashirish» bor sahifa rasmga aylantiriladi: ostidagi matn faylda qolmaydi
var YOZ = (function () {
  var L = PDFLib, FB = {};
  // «Yashirish»gacha qo'yilgan hamma belgi sahifa rasmiga qo'shib yuboriladi: ostida hech narsa qolmasin. Javob: rasmga kiradigan belgilar soni
  function PISH(p, hamma) { if (hamma) return p.a.length; for (var i = p.a.length - 1; i >= 0; i--) if (p.a[i].t === 'hide') return i + 1; return 0; }
  function rgb(h) { h = parseInt(h.slice(1), 16); return [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; }
  function bayt(u) { return fetch(u).then(function (r) { if (!r.ok) throw Error(u); return r.arrayBuffer(); }); }
  function teskari(m) { var d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; }
  // pages: sahifalar, M: manbalar, IMG: rasmlar, N: masshtab, rasmga(p): sahifa rasmi (JPEG bayt)
  async function yig(pages, M, IMG, N, rasmga, qadam, hammaR) {
    var out = null, joy = [], i, p, m, fnt = {}, img = {}, gs = {}, kerakR = pages.map(function (q) { return !!(hammaR || q.s && M[q.s].rasm || PISH(q)); });
    for (i = 0; i < pages.length; i++) { m = pages[i].s && M[pages[i].s]; if (m && !m.rasm && !m.lib) try { m.lib = await L.PDFDocument.load(m.b.slice(), { updateMetadata: false }); if (m.lib.getPageCount() !== m.n) throw 0; } catch (e) { m.rasm = 1; m.lib = null; } if (m && m.rasm) kerakR[i] = true; }
    var bir = pages[0].s, asl = bir && !kerakR.some(Boolean) && pages.length === M[bir].n && pages.every(function (q, j) { return q.s === bir && q.i === j; });
    if (asl) { out = await L.PDFDocument.load(M[bir].b.slice(), { updateMetadata: false }); joy = out.getPages(); } // tartib o'zgarmagan: mundarija, havola va formalar ham saqlanadi
    else {
      out = await L.PDFDocument.create(); var guruh = {}; pages.forEach(function (q, j) { if (!q.s || kerakR[j]) return; var k = 0; while (guruh[q.s + '|' + k] && guruh[q.s + '|' + k].some(function (g) { return g[0] === q.i; })) k++; (guruh[q.s + '|' + k] = guruh[q.s + '|' + k] || []).push([q.i, j]); });
      for (var g in guruh) { var C = await out.copyPages(M[g.split('|')[0]].lib, guruh[g].map(function (x) { return x[0]; })); guruh[g].forEach(function (x, j) { joy[x[1]] = C[j]; }); }
      for (i = 0; i < pages.length; i++) { p = pages[i]; if (joy[i]) { out.addPage(joy[i]); continue; } joy[i] = out.addPage([p.w, p.h]); if (kerakR[i]) { if (qadam) qadam(i); var J = await out.embedJpg(await rasmga(p)); joy[i].drawImage(J, { x: 0, y: 0, width: p.w, height: p.h }); } }
    }
    out.registerFontkit(fontkit); out.setProducer('Nurafshon PDF'); out.setModificationDate(new Date());
    var FN = { DJ: ['DejaVuSans', 'DejaVuSans-Bold'], LS: ['LiberationSans-Regular', 'LiberationSans-Bold'], LT: ['LiberationSerif-Regular', 'LiberationSerif-Bold'] };
    async function shrift(b, fn) { fn = FN[fn] ? fn : 'DJ'; var k = fn + (b ? 'B' : 'R'); if (!fnt[k]) { FB[k] = FB[k] || await bayt('l/' + FN[fn][b ? 1 : 0] + '.ttf'); fnt[k] = await out.embedFont(FB[k], { subset: true }); } return fnt[k]; }
    async function rasm(id) { if (!img[id]) { var u = IMG[id], b = await bayt(u); img[id] = /^data:image\/png/.test(u) ? await out.embedPng(b) : await out.embedJpg(b); } return img[id]; }
    function holat(pg, o, mul) { var k = Math.round(o * 100) + (mul ? 'm' : ''); if (!gs[k]) gs[k] = out.context.register(out.context.obj({ Type: 'ExtGState', ca: o, CA: o, BM: mul ? 'Multiply' : 'Normal' })); pg.node.setExtGState(L.PDFName.of('NG' + k), gs[k]); return L.setGraphicsState('NG' + k); }
    for (i = 0; i < pages.length; i++) {
      p = pages[i]; var pg = joy[i], r = kerakR[i] || !p.s, vt = r ? [1, 0, 0, -1, 0, p.h] : p.vt, ops = [L.pushGraphicsState(), L.concatTransformationMatrix.apply(null, teskari(vt)), L.setLineCap(1), L.setLineJoin(1)], bor = 0; pg.setRotation(L.degrees(((r ? 0 : p.ir) + p.r) % 360));
      for (var a of p.a.slice(kerakR[i] ? PISH(p, hammaR) : 0)) { for (var b of SH.bolak(a, N)) { bor = 1;
        if (b.t === 'yol') { var yol = function () { b.d.forEach(function (c) { ops.push(c[0] === 'M' ? L.moveTo(c[1], c[2]) : c[0] === 'L' ? L.lineTo(c[1], c[2]) : c[0] === 'C' ? L.appendBezierCurve(c[1], c[2], c[3], c[4], c[5], c[6]) : L.closePath()); }); };
          if (b.f) { ops.push(holat(pg, (b.fo || 1) * b.o), L.setFillingRgbColor.apply(null, rgb(b.f))); yol(); ops.push(L.fill()); } if (b.s) { ops.push(holat(pg, b.o, b.mul), L.setStrokingRgbColor.apply(null, rgb(b.s)), L.setLineWidth(b.w)); yol(); ops.push(L.stroke()); } }
        else if (b.t === 'mat') { var F = await shrift(b.b, b.fn), nm = 'NF' + (b.fn || 'DJ') + (b.b ? 'B' : 'R'), t = b.m; pg.node.setFontDictionary(L.PDFName.of(nm), F.ref); ops.push(holat(pg, b.o), L.setFillingRgbColor.apply(null, rgb(b.c)), L.beginText(), L.setFontAndSize(nm, b.fs), L.setTextMatrix(t[0], t[1], -t[2], -t[3], t[4], t[5]), L.showText(F.encodeText(b.s)), L.endText()); }
        else { var I = await rasm(b.i), xn = 'NI' + String(b.i).replace(/\W/g, ''), q = b.m; pg.node.setXObject(L.PDFName.of(xn), I.ref); ops.push(L.pushGraphicsState(), holat(pg, b.o), L.concatTransformationMatrix(b.w * q[0], b.w * q[1], -b.h * q[2], -b.h * q[3], q[4] + b.h * q[2], q[5] + b.h * q[3]), L.drawObject(xn), L.popGraphicsState()); } } }
      ops.push(L.popGraphicsState()); if (bor) pg.pushOperators.apply(pg, ops);
    }
    return out.save();
  }
  return { yig: yig, PISH: PISH };
})();
