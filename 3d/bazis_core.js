// N3D_CORE: Nurafshon 3D skriptining asosiy qismi. Uni bazis_script.js yuklab ishga tushiradi.
(function () {
    var MAX_HARDWARE_TRI = 60000;
    var MAX_BYTES = 19 * 1024 * 1024;
    var meshes = [], meshIndex = {}, hardwareCache = {};
    var stat = { parts: 0, blocks: 0, hidden: 0, hf: 0 };
    var mats = [], matIndex = {}, texPaths = [], texIndex = {}, dbg = { v: 9 };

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

    function putMesh(pos, idx, starts) {
        var key = pos.join(',') + '|' + idx.join(',') + '|' + (starts || '');
        if (meshIndex[key] === undefined) {
            meshIndex[key] = meshes.length;
            meshes.push(starts && starts.length > 1 ? [pos, idx, starts] : [pos, idx]);
        }
        return meshIndex[key];
    }

    function boxMesh(a, b) {
        var p = [], i;
        for (i = 0; i < 8; i++) {
            p.push(Math.round((i & 1 ? b.x : a.x) * 100), Math.round((i & 2 ? b.y : a.y) * 100), Math.round((i & 4 ? b.z : a.z) * 100));
        }
        return putMesh(p, [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]);
    }

    function hex(c) { // Delphi rangi: 0xBBGGRR
        c = Number(c) & 0xffffff;
        return '#' + ('000000' + (((c & 255) << 16) | (c & 0xff00) | (c >> 16)).toString(16)).slice(-6);
    }

    // Bazis materiali: rangi, shaffofligi va teksturasi
    function readMaterial(m) {
        if (!m) return -1;
        var name = String(attempt(function () { return m.MaterialName; }, '') || attempt(function () { return m.Name; }, ''));
        var color = attempt(function () { return m.DiffuseColor; }, null);
        var file = String(attempt(function () { return m.PathAbsolute(); }, '') || attempt(function () { return m.Path; }, '') || '');
        var tr = Number(attempt(function () { return m.TransparentValue; }, 0)) || 0;
        var key = [name, color, file, tr].join('|');
        if (matIndex[key] !== undefined) return matIndex[key];
        var o = { c: color === null ? '' : hex(color) };
        if (tr > 0 && tr < 1) o.o = num(1 - tr, 100);
        if (file) {
            if (texIndex[file] === undefined) { texIndex[file] = texPaths.length; texPaths.push(file); }
            o.x = texIndex[file];
        }
        matIndex[key] = mats.length;
        mats.push(o);
        if (mats.length <= 12) (dbg.mats = dbg.mats || []).push([name.slice(0, 40), color, file.split('\\').pop(), tr]);
        return matIndex[key];
    }

    // Tekstura panel yuzida qanday yotishi: u va v ning x, y bo'yicha o'zgarishi (1 mm ga)
    function uvGradient(v, tri) {
        var t = [tri.TexCoord1, tri.TexCoord2, tri.TexCoord3];
        var x1 = v[1].x - v[0].x, y1 = v[1].y - v[0].y, x2 = v[2].x - v[0].x, y2 = v[2].y - v[0].y, d = x1 * y2 - x2 * y1;
        if (Math.abs(d) < 400) return null;
        var out = [], q = ['x', 'y'], i;
        for (i = 0; i < 2; i++) {
            var a = t[1][q[i]] - t[0][q[i]], b = t[2][q[i]] - t[0][q[i]];
            out.push(num((a * y2 - b * y1) / d, 1e7), num((b * x1 - a * x2) / d, 1e7));
        }
        return out;
    }

    // Sirt uchburchaklari. Koordinatalar 0.01 mm aniqlikda butun son qilib yoziladi.
    function readMesh(obj, limit, wantUv) {
        var count = attempt(function () { return obj.TriListsCount; }, 0);
        if (!count) return null;
        var pos = [], seen = {}, total = 0, t, i, k, byMat = {}, order = [], uv = null;
        for (t = 0; t < count; t++) {
            var list = obj.TriLists[t], n = list.Count;
            total += n;
            if (limit && total > limit) return null;
            if (!n) continue;
            var mi = attempt(function () { return readMaterial(list.Material); }, -1);
            if (mi < 0) mi = attempt(function () { return readMaterial(obj.Material); }, -1);
            if (!byMat[mi]) { byMat[mi] = []; order.push(mi); }
            var idx = byMat[mi];
            for (i = 0; i < n; i++) {
                var tri = list.Triangles[i], vs = [tri.Vertex1, tri.Vertex2, tri.Vertex3], ids = [];
                if (wantUv && !uv) uv = attempt(function () { return uvGradient(vs, tri); }, null);
                for (k = 0; k < 3; k++) {
                    var x = Math.round(vs[k].x * 100), y = Math.round(vs[k].y * 100), z = Math.round(vs[k].z * 100);
                    var key = x + ',' + y + ',' + z;
                    if (seen[key] === undefined) { seen[key] = pos.length / 3; pos.push(x, y, z); }
                    ids.push(seen[key]);
                }
                if (ids[0] !== ids[1] && ids[1] !== ids[2] && ids[0] !== ids[2]) idx.push(ids[0], ids[1], ids[2]);
            }
        }
        if (total > 2000) (dbg.big = dbg.big || []).push([String(obj.Name).slice(0, 40), total]);
        var all = [], starts = [], gm = [];
        for (i = 0; i < order.length; i++) {
            if (!byMat[order[i]].length) continue;
            starts.push(all.length);
            gm.push(order[i]);
            all = all.concat(byMat[order[i]]);
        }
        return all.length ? { g: putMesh(pos, all, starts), gm: gm, uv: uv } : null;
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
                var row = [String(b.Material || '').split('\r')[0].split('\n')[0], num(b.Thickness, 100)];
                attempt(function () { // kromka qaysi tomonda: kontur elementining ikki uchi
                    var el = obj.Contour[b.ElemIndex];
                    row.push(num(el.Pos1.x, 10), num(el.Pos1.y, 10), num(el.Pos2.x, 10), num(el.Pos2.y, 10));
                    return 1;
                });
                out.push(row);
                return 1;
            });
        }
        return out;
    }

    // Kontur ichidagi aylanalarning Bazis'dagi aniq markazi va radiusi
    function readCircles(list, out, deep) {
        var n = list ? attempt(function () { return list.Count; }, 0) : 0, i;
        for (i = 0; i < n; i++) attempt(function () {
            var e = list[i];
            if (attempt(function () { return e.IsCircle(); }, false) === true || Number(attempt(function () { return e.ElType; }, 0)) === 3) {
                var c = attempt(function () { return e.CirRadius === undefined ? e.AsCircle() : e; }, e);
                out.push([num(c.Center.x, 100), num(c.Center.y, 100), num(c.CirRadius, 1000)]);
            } else if (deep < 4 && attempt(function () { return e.IsList(); }, false) === true) readCircles(attempt(function () { return e.AsList(); }, e), out, deep + 1);
            return 1;
        });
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
            mesh = attempt(function () { return readMesh(obj, 0, panel); }, null);
            if (mesh === null && !panel) return null; // o'lcham chizig'i, yordamchi chiziq va h.k.
        } else {
            var ck = [name, num(mn.x, 10), num(mn.y, 10), num(mn.z, 10), num(mx.x, 10), num(mx.y, 10), num(mx.z, 10)].join('|');
            if (hardwareCache[ck] === undefined) hardwareCache[ck] = attempt(function () { return readMesh(obj, MAX_HARDWARE_TRI); }, null);
            mesh = hardwareCache[ck];
        }
        if (mesh === null && hw) (function () { // nega asl shakli kelmaganini bilish uchun
            dbg.box = dbg.box || {};
            if (dbg.box[name]) return;
            var d = dbg.box[name] = [];
            try { d.push('lists=' + obj.TriListsCount); } catch (e) { d.push('listsErr=' + e.message); }
            try { d.push('tri=' + obj.TriCount()); } catch (e) { d.push('triErr=' + e.message); }
            try { var m = readMesh(obj, 0); d.push('read=' + (m ? 'ok' : m)); } catch (e) { d.push('readErr=' + e.message); }
            try { d.push('ctor=' + Object.prototype.toString.call(obj)); var ks = []; for (var w in obj) ks.push(w); d.push(ks.join(' ').slice(0, 1500)); } catch (e) { d.push('keysErr=' + e.message); }
        })();
        if (mesh === null) mesh = { g: boxMesh(mn, mx), gm: [attempt(function () { return readMaterial(obj.Material); }, -1)] };
        var o = {
            t: hw ? 'f' : (panel ? 'p' : 'b'),
            n: name,
            a: String(attempt(function () { return obj.ArtPos; }, '')),
            g: mesh.g,
            gm: mesh.gm,
            m: matrix(obj),
            b: [num(mn.x, 10), num(mn.y, 10), num(mn.z, 10), num(mx.x, 10), num(mx.y, 10), num(mx.z, 10)]
        };
        var mat = String(attempt(function () { return obj.MaterialName; }, '')).replace(/[\r\n]+/g, ' | ');
        if (mat) o.mat = mat;
        if (mesh.uv) o.uv = mesh.uv;
        if (panel) {
            o.s = [num(obj.ContourWidth, 10), num(obj.ContourHeight, 10), num(obj.Thickness, 10)];
            o.tx = Number(attempt(function () { return obj.TextureOrientation; }, 0)) || 0;
            var ci = readCircles(attempt(function () { return obj.Contour; }, null), [], 0);
            if (ci.length) o.ci = ci;
            var e = readEdges(obj);
            if (e.length) o.e = e;
        }
        if (hw) {
            var h = readHoles(obj);
            if (h.length) o.h = h;
        }
        return o;
    }

    // Yashirilgan shox ichida nechta mahkamlagich (teshigi chizmaga tushmaydi)
    function countFast(obj, deep) {
        if (is(obj, FastT)) return attempt(function () { return obj.Holes.Count; }, 0) > 0 ? 1 : 0;
        if (deep > 12 || attempt(function () { return obj.List; }, false) !== true) return 0;
        var n = 0, i;
        for (i = 0; i < obj.Count; i++) n += countFast(obj.Objects ? obj.Objects[i] : obj[i], deep + 1);
        return n;
    }

    function walk(list) {
        var out = [], n = list.Count, i;
        for (i = 0; i < n; i++) {
            var obj = list.Objects ? list.Objects[i] : list[i];
            if (!obj) continue;
            if (attempt(function () { return obj.Visible; }, true) === false) { stat.hidden++; stat.hf += attempt(function () { return countFast(obj, 0); }, 0); continue; }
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
                if (attempt(function () { return obj.HasAnimation(); }, false) === true) {
                    dbg.anim = (dbg.anim || 0) + 1;
                    if (!dbg.animKeys) {
                        dbg.animKeys = [];
                        attempt(function () { for (var w in obj.Animation) dbg.animKeys.push(w + '=' + String(attempt(function () { return obj.Animation[w]; }, '?')).slice(0, 40)); return 1; });
                        dbg.animKeys.push('name=' + obj.Name, 'AnimType=' + attempt(function () { return obj.AnimType; }, '?'), 'SalonType=' + attempt(function () { return obj.SalonType; }, '?'));
                    }
                }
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
    var fs = require('fs'), path = require('path');
    var dir = attempt(function () { return require('os').tmpdir(); }, '') || 'C:\\';

    // Teksturalarni Windows vositasi bilan 512 piksel JPG ga kichraytiramiz
    var tex = [];
    (function () {
        if (!texPaths.length) return;
        var i, lines = [], small = [], list = path.join(dir, 'nurafshon_tex.txt');
        for (i = 0; i < texPaths.length; i++) {
            small.push(path.join(dir, 'nurafshon_tex_' + i + '.jpg'));
            attempt(function () { fs.unlinkSync(small[i]); return 1; });
            lines.push(texPaths[i] + '|' + small[i]);
        }
        fs.writeFileSync(list, lines.join('\r\n'), 'utf8');
        var ps = "Add-Type -AssemblyName System.Drawing; $c = $null; try { $c = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1; " +
            "$e = New-Object System.Drawing.Imaging.EncoderParameters(1); $e.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]75) } catch { $c = $null }; " +
            "Get-Content -Encoding UTF8 -LiteralPath '" + list.replace(/'/g, "''") + "' | ForEach-Object { " +
            "$p = $_.Split('|'); try { $i = [System.Drawing.Image]::FromFile($p[0]); $m = $i.Width; if ($i.Height -gt $m) { $m = $i.Height }; $k = 1.0; if ($m -gt 512) { $k = 512.0 / $m }; " +
            "$w = [Math]::Max(1, [int]($i.Width * $k)); $h = [Math]::Max(1, [int]($i.Height * $k)); $b = New-Object System.Drawing.Bitmap($i, $w, $h); " +
            "if ($c) { $b.Save($p[1], $c, $e) } else { $b.Save($p[1], [System.Drawing.Imaging.ImageFormat]::Jpeg) }; $b.Dispose(); $i.Dispose() } catch { } }";
        try { require('child_process').execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 60000 }); }
        catch (e) { dbg.ps = String(e.message || e).slice(0, 120); }
        for (i = 0; i < texPaths.length; i++) {
            tex.push(attempt(function () {
                return 'data:image/jpeg;base64,' + fs.readFileSync(small[i]).toString('base64');
            }, null) || attempt(function () {
                var ext = (/\.(jpe?g|png)$/i.exec(texPaths[i]) || [])[1];
                if (!ext || fs.statSync(texPaths[i]).size > 300000) return '';
                return 'data:image/' + (/png/i.test(ext) ? 'png' : 'jpeg') + ';base64,' + fs.readFileSync(texPaths[i]).toString('base64');
            }, ''));
        }
        dbg.tex = tex.map(function (t) { return t.length; });
    })();

    var text = ascii(JSON.stringify(head)) + '\n' + ascii(JSON.stringify({ q: 100, hf: stat.hf, meshes: meshes, tree: tree, mats: mats, tex: tex, dbg: dbg }));
    var data = attempt(function () { return require('zlib').gzipSync(Buffer.from(text, 'utf8')); }, null);
    var out = path.join(dir, 'nurafshon_model.n3d');
    fs.writeFileSync(out, data || text);
    var note = stat.hidden ? '\nYashirilgan obyektlar yuborilmadi: ' + stat.hidden + ' ta.' +
        (stat.hf ? '\nDIQQAT: shulardan ' + stat.hf + ' tasi mahkamlagich, teshiklari chizmada chiqmaydi.' : '') : '';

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
// N3D_SIGN 9 RzWu0ngGP88AT7gaj3i2M6rhDK/z8Paxdb/VP4R1lWefbI68aLH439Cti7B0KJ4ZjdK1ImUon1hMCc8ldDzz/7BsJC2ctMXzTBL44OKYFZX5rf7kTGd2BGBu4YC5gbQmX90qoH6ZH0FZxTVYXrg8ykHVOZmlNXl83NwWyWTjiFo4vAJXHkmNvFXO2pJ4E6jDtVjO6BNlkjWLogNDrNx2pMMVpPh67dWiwpSHU5T3vqQARgC1sx7scyAzxEcNxfEkHKy7XjFYPJy9ZIlt11Z7LBtkwjmYrG/4N3Wr/ncmTc+e3pLWbFk8qmZaoCTp7F154AwLnvlqpisCuldk9bz3AISuLxvRTsDa/qLcfhox1aY8UdpaNX21V/d10batRR7rkD+KMLwm2xVajwkHWJgeQmKJ+kQiLW2ibNEtGQ3cjFPR7DI/aXmS4LoAiJTGIzNj6Y2OHRj0GdN26cacNbM064LJYFpT/yAqbTllmBbnuMRhooGU0tNf4ArpBpvfKEvn
