// Nurafshon 3D - Bazis-Mebelshchik modelini botga yuborish skripti.
// Bu faylda sizning shaxsiy kalitingiz bor: uni boshqalarga bermang.
var N3D_URL = '__URL__';
var N3D_KEY = '__KEY__';

(function () {
    var MAX_HARDWARE_TRI = 3000;
    var MAX_BYTES = 19 * 1024 * 1024;
    var meshes = [], meshIndex = {}, hardwareCache = {};
    var stat = { parts: 0, blocks: 0, hidden: 0 };

    function attempt(fn, def) {
        try { var v = fn(); return (v === undefined || v === null) ? def : v; } catch (e) { return def; }
    }
    function num(v, k) { var n = Math.round(Number(v) * k) / k; return isFinite(n) ? n : 0; }
    function is(obj, type) {
        try { return !!type && obj instanceof type; } catch (e) { return false; }
    }
    var PanelT = attempt(function () { return TFurnPanel; }, null);
    var FastT = attempt(function () { return TFastener; }, null);
    var BlockT = attempt(function () { return TFurnBlock; }, null);
    var AsmT = attempt(function () { return TFurnAsm; }, null);

    function vec(x, y, z) { return NewVector(x, y, z); }

    // Obyektning global matritsasi: 3 ta o'q va boshlang'ich nuqta
    function matrix(obj) {
        var o = obj.ToGlobal(vec(0, 0, 0));
        var x = obj.NToGlobal(vec(1, 0, 0)), y = obj.NToGlobal(vec(0, 1, 0)), z = obj.NToGlobal(vec(0, 0, 1));
        return [num(x.x, 1e5), num(x.y, 1e5), num(x.z, 1e5), num(y.x, 1e5), num(y.y, 1e5), num(y.z, 1e5),
            num(z.x, 1e5), num(z.y, 1e5), num(z.z, 1e5), num(o.x, 100), num(o.y, 100), num(o.z, 100)];
    }

    function putMesh(pos, idx) {
        var key = pos.join(',') + '|' + idx.join(',');
        if (meshIndex[key] === undefined) {
            meshIndex[key] = meshes.length;
            meshes.push([pos, idx]);
        }
        return meshIndex[key];
    }

    function boxMesh(a, b) {
        var p = [], i;
        for (i = 0; i < 8; i++) {
            p.push(Math.round((i & 1 ? b.x : a.x) * 10), Math.round((i & 2 ? b.y : a.y) * 10), Math.round((i & 4 ? b.z : a.z) * 10));
        }
        return putMesh(p, [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]);
    }

    // Sirt uchburchaklari. Koordinatalar 0.1 mm aniqlikda butun son qilib yoziladi.
    function readMesh(obj, limit) {
        var count = attempt(function () { return obj.TriListsCount; }, 0);
        if (!count) return null;
        var pos = [], idx = [], seen = {}, total = 0, t, i, k;
        for (t = 0; t < count; t++) {
            var list = obj.TriLists[t], n = list.Count;
            total += n;
            if (limit && total > limit) return null;
            for (i = 0; i < n; i++) {
                var tri = list.Triangles[i], vs = [tri.Vertex1, tri.Vertex2, tri.Vertex3], ids = [];
                for (k = 0; k < 3; k++) {
                    var x = Math.round(vs[k].x * 10), y = Math.round(vs[k].y * 10), z = Math.round(vs[k].z * 10);
                    var key = x + ',' + y + ',' + z;
                    if (seen[key] === undefined) { seen[key] = pos.length / 3; pos.push(x, y, z); }
                    ids.push(seen[key]);
                }
                if (ids[0] !== ids[1] && ids[1] !== ids[2] && ids[0] !== ids[2]) idx.push(ids[0], ids[1], ids[2]);
            }
        }
        return idx.length ? putMesh(pos, idx) : null;
    }

    function readHoles(obj) {
        var holes = attempt(function () { return obj.Holes; }, null), out = [], i;
        var n = holes ? attempt(function () { return holes.Count; }, 0) : 0;
        for (i = 0; i < n; i++) {
            attempt(function () {
                var h = holes[i], p = obj.ToGlobal(h.Position), d = obj.NToGlobal(h.Direction);
                var dia = num(h.Diameter, 10);
                if (dia > 0) out.push([num(p.x, 10), num(p.y, 10), num(p.z, 10), num(d.x, 1e4), num(d.y, 1e4), num(d.z, 1e4), dia, num(h.Depth, 10)]);
                return 1;
            });
        }
        return out;
    }

    function readEdges(obj) {
        var out = [], butts = attempt(function () { return obj.Butts; }, null), i;
        var n = butts ? attempt(function () { return butts.Count; }, 0) : 0;
        for (i = 0; i < n; i++) {
            attempt(function () {
                var b = butts[i] || butts.Butts[i];
                out.push([String(b.Material || '').split('\r')[0].split('\n')[0], num(b.Thickness, 100)]);
                return 1;
            });
        }
        return out;
    }

    function leaf(obj) {
        var hw = is(obj, FastT), panel = is(obj, PanelT);
        // '~$$$...' materialli obyektlar Bazis'ning yordamchi qutilari (gabarit ramkasi), mebel emas
        if (String(attempt(function () { return obj.MaterialName; }, '')).indexOf('~$$$') === 0) return null;
        var mn = attempt(function () { return obj.GMin; }, null), mx = attempt(function () { return obj.GMax; }, null);
        if (!mn || !mx) return null;
        var name = String(attempt(function () { return obj.Name; }, '')), mesh = null;
        if (panel || !hw) {
            mesh = attempt(function () { return readMesh(obj, 0); }, null);
            if (mesh === null && !panel) return null; // o'lcham chizig'i, yordamchi chiziq va h.k.
        } else {
            var ck = [name, num(mn.x, 10), num(mn.y, 10), num(mn.z, 10), num(mx.x, 10), num(mx.y, 10), num(mx.z, 10)].join('|');
            if (hardwareCache[ck] === undefined) hardwareCache[ck] = attempt(function () { return readMesh(obj, MAX_HARDWARE_TRI); }, null);
            mesh = hardwareCache[ck];
        }
        if (mesh === null) mesh = boxMesh(mn, mx);
        var o = {
            t: hw ? 'f' : (panel ? 'p' : 'b'),
            n: name,
            a: String(attempt(function () { return obj.ArtPos; }, '')),
            g: mesh,
            m: matrix(obj),
            b: [num(mn.x, 10), num(mn.y, 10), num(mn.z, 10), num(mx.x, 10), num(mx.y, 10), num(mx.z, 10)]
        };
        var mat = String(attempt(function () { return obj.MaterialName; }, '')).replace(/[\r\n]+/g, ' | ');
        if (mat) o.mat = mat;
        if (panel) {
            o.s = [num(obj.ContourWidth, 10), num(obj.ContourHeight, 10), num(obj.Thickness, 10)];
            o.tx = Number(attempt(function () { return obj.TextureOrientation; }, 0)) || 0;
            var e = readEdges(obj);
            if (e.length) o.e = e;
        }
        if (hw) {
            var h = readHoles(obj);
            if (h.length) o.h = h;
        }
        return o;
    }

    function walk(list) {
        var out = [], n = list.Count, i;
        for (i = 0; i < n; i++) {
            var obj = list.Objects ? list.Objects[i] : list[i];
            if (!obj) continue;
            if (attempt(function () { return obj.Visible; }, true) === false) { stat.hidden++; continue; }
            if (attempt(function () { return obj.List; }, false)) {
                var kids = walk(obj);
                if (!kids.length) continue;
                var isBlock = is(obj, BlockT) || is(obj, AsmT);
                if (!isBlock) { out = out.concat(kids); continue; } // qatlam (layer): ichidagilarni yuqoriga chiqaramiz
                var hwBlock = attempt(function () { return obj.IsFastener(); }, false) === true ||
                    Number(attempt(function () { return obj.DatumMode; }, 0)) === 7;
                var node = {
                    t: 'g', n: String(attempt(function () { return obj.Name; }, '')),
                    a: String(attempt(function () { return obj.ArtPos; }, '')), c: kids
                };
                if (hwBlock) node.hw = 1;
                var an = Number(attempt(function () { return obj.AnimType; }, 0)) || 0;
                if (an > 1) {
                    node.an = an;
                    node.ang = num(attempt(function () { return obj.DoorAngle; }, 0), 10);
                }
                out.push(node);
            } else {
                var l = attempt(function () { return leaf(obj); }, null);
                if (l) out.push(l);
            }
        }
        return out;
    }

    // Kirill harflari kodlashda buzilmasligi uchun faqat ASCII yozamiz
    function ascii(s) {
        return s.replace(/[\u007f-\uffff]/g, function (c) { return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4); });
    }

    function modelName() {
        var file = String(attempt(function () { return Action.ModelFilename; }, '') || '');
        var base = file.split('\\').pop().split('/').pop().replace(/\.[^.]*$/, '');
        return base || String(attempt(function () { return Article.Name; }, '') || '') || 'Model';
    }

    var tree = walk(Model);
    // Detal = panel. Blok = modelning eng yuqori qavatidagi, ichida paneli bor blok.
    function panels(list) {
        var n = 0, i;
        for (i = 0; i < list.length; i++) n += list[i].t === 'g' ? panels(list[i].c) : (list[i].t === 'p' ? 1 : 0);
        return n;
    }
    stat.parts = panels(tree);
    for (var q = 0; q < tree.length; q++) if (tree[q].t === 'g' && panels(tree[q].c)) stat.blocks++;
    if (!stat.parts) { alert('Modelda ko\'rinib turgan detal topilmadi.'); return; }

    var name = modelName();
    var head = { n3d: 1, name: name, parts: stat.parts, blocks: stat.blocks };
    var text = ascii(JSON.stringify(head)) + '\n' + ascii(JSON.stringify({ meshes: meshes, tree: tree }));

    var fs = require('fs'), path = require('path');
    var dir = attempt(function () { return require('os').tmpdir(); }, '') || 'C:\\';
    var data = attempt(function () { return require('zlib').gzipSync(Buffer.from(text, 'utf8')); }, null);
    var out = path.join(dir, 'nurafshon_model.n3d');
    fs.writeFileSync(out, data || text);
    var note = stat.hidden ? '\nYashirilgan obyektlar yuborilmadi: ' + stat.hidden + ' ta.' : '';

    function manual(reason) {
        var to = attempt(function () { return system.askFileNameSave('n3d'); }, '');
        if (to) {
            if (!/\.n3d$/i.test(to)) to += '.n3d';
            fs.writeFileSync(to, data || text);
            alert('Botga o\'zi yubora olmadi (' + reason + ').\nFayl saqlandi:\n' + to + '\nShu faylni Telegramda botga yuboring.');
        } else alert('Yuborilmadi: ' + reason);
    }

    if (fs.statSync(out).size > MAX_BYTES) { alert('Model juda katta (19 MB dan oshdi). Uni qismlarga bo\'lib yuboring.'); return; }

    var answer = '';
    try {
        answer = String(require('child_process').execFileSync('curl.exe', ['-sS', '-m', '120', '-X', 'POST',
            '-H', 'x-key: ' + N3D_KEY, '-H', 'content-type: application/octet-stream',
            '--data-binary', '@' + out, N3D_URL + '?upload=1'], { windowsHide: true }));
    } catch (e) {
        manual('internet yoki curl xatosi');
        return;
    }
    var res = attempt(function () { return JSON.parse(answer); }, null);
    if (res && res.ok) {
        alert('Model botga yuborildi: ' + name + '\nDetallar: ' + stat.parts + ', bloklar: ' + stat.blocks + note);
    } else manual(res && res.error ? res.error : 'server javob bermadi');
})();
