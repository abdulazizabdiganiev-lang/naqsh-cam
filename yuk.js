// Dasturni yuklash, kod bilan ochish va qurilmaga joylash
var YUK = (function () {
  var ROOT = new URL('./', document.currentScript.src).href;
  function kv(k, v) { return new Promise(function (ok, no) { var r = indexedDB.open('studio-qobiq', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onerror = function () { no(r.error); }; r.onsuccess = function () { var d = r.result, t = d.transaction('kv', v === undefined ? 'readonly' : 'readwrite'), s = t.objectStore('kv'), q = v === undefined ? s.get(k) : s.put(v, k); t.oncomplete = function () { d.close(); ok(q.result); }; t.onerror = function () { d.close(); no(t.error); }; }; }); }
  function net(u) { return fetch(ROOT + u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw Error('net'); return r; }, function () { throw Error('net'); }); }
  function key(kod) { return crypto.subtle.importKey('raw', new TextEncoder().encode(kod), 'PBKDF2', false, ['deriveKey']).then(function (k) { return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('nurafshon-studio'), iterations: 310000 }, k, { name: 'AES-GCM', length: 256 }, false, ['decrypt']); }); }
  function yoz(v, u) { // ochilgan fayllar keshga
    var n = new DataView(u.buffer, u.byteOffset).getUint32(0), h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))), o = 4 + n;
    return caches.open('dastur-' + v).then(function (c) { return Promise.all(h.map(function (f) { var d = u.slice(o, o += f.n); return c.put(ROOT + 's/' + f.p, new Response(d, { headers: { 'Content-Type': f.t } })); })); });
  }
  function ol(kod) { return net('versiya.json').then(function (r) { return r.json(); }).then(function (o) { return Promise.all([net('dastur-' + o.v + '.bin').then(function (r) { return r.arrayBuffer(); }), key(kod)]).then(function (a) { var b = new Uint8Array(a[0]); return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, a[1], b.subarray(12)).catch(function () { throw Error('kod'); }); }).then(function (d) { return yoz(o.v, new Uint8Array(d)); }).then(function () { return o.v; }); }); }
  function almash(v) { return kv('v', v).then(function () { return kv('keyin', ''); }).then(function () { return caches.keys(); }).then(function (L) { return Promise.all(L.filter(function (n) { return n.indexOf('dastur-') === 0 && n !== 'dastur-' + v; }).map(function (n) { return caches.delete(n); })); }); }
  return {
    ROOT: ROOT, kv: kv, almash: almash,
    holat: function () { return Promise.all([kv('kod'), kv('v'), kv('keyin')]).then(function (r) { var v = r[2] || r[1]; return (v ? caches.open('dastur-' + v).then(function (c) { return c.match(ROOT + 's/index.html'); }) : Promise.resolve()).then(function (m) { if (r[2] && m) return almash(v).then(function () { return m; }); return m; }).then(function (m) { return { kod: r[0], v: v, bor: !!m }; }); }); },
    ornat: function (kod) { return ol(kod).then(function (v) { return kv('kod', kod).then(function () { return almash(v); }); }); },
    yangi: function () { return Promise.all([kv('kod'), kv('v'), kv('keyin'), net('versiya.json').then(function (r) { return r.json(); })]).then(function (r) { if (r[3].v === r[1]) return false; if (r[3].v === r[2]) return true; return ol(r[0]).then(function (v) { return kv('keyin', v); }).then(function () { return true; }); }); },
    xato: function (e) { var m = e && e.message; return m === 'kod' ? 'Kod noto\'g\'ri. Harf va raqamlarni tekshiring.' : m === 'net' ? 'Internet yo\'q yoki juda sekin. Ulanib, qayta urinib ko\'ring.' : 'Ochilmadi: ' + (m || e); }
  };
})();
