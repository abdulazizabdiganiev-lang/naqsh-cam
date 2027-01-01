import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { openDrawing, closeDrawing, drawingOpen, initDrawing } from './draw.js';
import { initAsm, openAsm, closeAsm, asmOpen, resizeAsm, makePlan } from './asm.js';
import { initDims, setDims, placeDims, between } from './dims.js';
import { findCuts, snap } from './cuts.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const DATA = 'https://oykcqchchsrhtcnjobnv.supabase.co/storage/v1/object/public/n3d/';
const $ = (i) => document.getElementById(i);
const fail = (t) => { $('msg').hidden = false; $('mt').textContent = t; $('bar').hidden = true; };

/* ---------- yuklash ---------- */
/** Havola: .../#kod yoki nurafshondoors.uz/oshxona-kod */
function modelId() {
  let h = location.hash.slice(1).split('&')[0]; try { h = decodeURIComponent(h); } catch { /* buzuq havola */ }
  if (h && h !== 'info') return h; const p = location.pathname.split('/').pop(); return /-[a-z0-9]{10,20}$/.test(p) ? p.split('-').pop() : '';
}
async function load() {
  const id = modelId();
  if (!id) return fail("Havolada model yo'q. Uni botdan oching.");
  if (id !== 'demo' && !/^[a-z0-9]{10,20}$/.test(id)) return fail("Havola noto'g'ri. Uni botdan qayta oching.");
  let r;
  try { r = await fetch(id === 'demo' ? 'demo.n3d' : DATA + id + '.n3d'); } catch { return fail("Internet yo'q yoki uzildi. Sahifani yangilang."); }
  if (!r.ok) return fail("Model topilmadi. U o'chirilgan bo'lishi mumkin.");
  const size = +r.headers.get('content-length') || 0, rd = r.body.getReader(), ch = [];
  let got = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    ch.push(value); got += value.length;
    if (size) $('bar').firstChild.style.width = Math.min(100, got / size * 100) + '%';
  }
  const blob = new Blob(ch), sig = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  const text = sig[0] === 0x1f && sig[1] === 0x8b
    ? await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text() : await blob.text();
  const nl = text.indexOf('\n');
  start(JSON.parse(text.slice(0, nl)), JSON.parse(text.slice(nl + 1)));
}

/* ---------- materiallar ---------- */
const TONES = [
  [/бел|oq\b|white|крем|ваниль|vanil/i, '#f1efea', 0], [/ч[её]рн|qora|black|антрацит|antra/i, '#3b3d40', 0],
  [/графит|т[её]мно-сер|grafit/i, '#5b6065', 0], [/сер|kulrang|gr[ea]y|бетон|beton/i, '#a9adb0', 0],
  [/беж|beige|капучино|кашемир|kashemir|мокко/i, '#e3d9cd', 0], [/венге|venge|wenge/i, '#54403a', 1],
  [/орех|yong|walnut/i, '#94694a', 1], [/сонома|sonoma|молоч|ясень|shimo/i, '#d4bf9f', 1],
  [/дуб|oak|dub|eman|бук|ольха|вишн|груш|дерев|вотан|крафт/i, '#cfa172', 1],
  [/коричн|brown|jigar/i, '#8a5f40', 1],
  [/двп|хдф|hdf|dvp|фанер/i, '#c9ae8a', 0], [/стекл|glass|oyna|зеркал/i, '#b9d3d8', 0], [/металл|алюм|хром|metal|alum/i, '#b6bcc2', 0],
];
const SOFT = ['#d9cdb9', '#c5cec6', '#cfc6cc', '#c3ccd6', '#dcc9b6', '#cdd0bd'];
function tone(n) {
  for (const [re, c, w] of TONES) if (re.test(n)) return [c, w];
  let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return [SOFT[h % SOFT.length], 0];
}
function grain(color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 512, 256);
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    const y = rnd() * 256, k = Math.round(rnd() * 2) + 1, a = 2 + rnd() * 4;
    g.strokeStyle = rnd() > .5 ? `rgba(70,35,10,${.05 + rnd() * .1})` : `rgba(255,240,215,${.05 + rnd() * .1})`;
    g.lineWidth = .6 + rnd() * 2.2; g.beginPath();
    for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + Math.sin(x / 512 * Math.PI * 2 * k) * a);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const mats = new Map(), texs = new Map(), real = { mats: [], tex: [], q: 10 };
const OFF = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide };
const TINT = new THREE.Color('#f59e0b');
function pair(color, map, opacity) {
  const o = { map: map || null, ...OFF, ...(opacity ? { transparent: true, opacity, depthWrite: false } : {}) }, c = new THREE.Color(map ? '#fff' : color);
  return { n: new THREE.MeshLambertMaterial({ color: c, ...o }), s: new THREE.MeshLambertMaterial({ color: c.clone().lerp(TINT, map ? .4 : .3), ...o }) };
}
function photo(i) {
  const url = real.tex[i]; if (!url) return null;
  if (!texs.has(i)) {
    const t = new THREE.Texture(), im = new Image(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    im.onload = () => { t.image = im; t.needsUpdate = true; draw(); }; im.src = url; texs.set(i, t);
  }
  return texs.get(i);
}
function guess(leaf) { // Bazis rangi kelmagan eski modellar uchun nomiga qarab
  const name = leaf.t === 'f' ? '\0hw' : (leaf.mat || leaf.n || '');
  if (!mats.has(name)) {
    const [c, w] = leaf.t === 'f' ? ['#8b9198', 0] : tone(name);
    if (w && !texs.has(c)) texs.set(c, grain(c));
    mats.set(name, pair(c, w ? texs.get(c) : null));
  }
  return mats.get(name);
}
function material(leaf) {
  if (leaf.look) return leaf.look;
  const one = (i) => {
    const m = real.mats[i]; if (!m || (!m.c && !real.tex[m.x])) return guess(leaf);
    if (!mats.has(i)) mats.set(i, pair(m.c || '#ccc', photo(m.x), m.o));
    return mats.get(i);
  };
  const L = (leaf.gm && leaf.gm.length ? leaf.gm : [-1]).map(one);
  return leaf.look = L.length === 1 ? L[0] : { n: L.map((x) => x.n), s: L.map((x) => x.s) };
}
const GHOST = new THREE.MeshLambertMaterial({ color: '#c3cccf', transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide });
const XRAY = new THREE.MeshLambertMaterial({ color: '#7fb0c8', transparent: true, opacity: .09, depthWrite: false, side: THREE.DoubleSide });
const XLINE = new THREE.LineBasicMaterial({ color: '#1f5673', transparent: true, opacity: .6, depthWrite: false });
// Mahkamlagich turlari: rentgenda rangidan ajraladi
const KINDS = [['Petlya', '#a21caf', (d, n) => d >= 26 && d <= 40 || /petl|петл/i.test(n)], ['Eksentrik', '#1d4ed8', (d, n) => d === 15 || d === 25 || /e[kx]s?[zc]?entri|эксцентр/i.test(n)],
  ['Evrovint', '#e0662a', (d, n) => /e[vw]?ro|евро|konfirmat|конфирмат|7x50/i.test(n)], ['Shkant', '#b7791f', (d, n) => /shkant|шкант/i.test(n)], ['Boshqa', '#64748b', () => true]]
  .map(([n, c, f]) => ({ n, c, f, m: new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }) }));
const kindOf = (l) => l.kind || (l.kind = KINDS.find((k) => k.f(Math.max(0, ...(l.h || []).map((h) => h[6])), l.n)));
const cyl = new Map();
/** Bazis'da 3D shakli yo'q mahkamlagich: teshiklari bo'yicha silindrlar (lokal koordinatada) */
function holeBody(l) {
  const inv = l.M.clone().invert(), hs = l.h.map((h) => { const a = new V(h[0], h[1], h[2]).applyMatrix4(inv), q = new V(h[3], h[4], h[5]).transformDirection(inv); return [a, q, h[6], h[7]]; });
  const key = hs.map(([a, q, d, h]) => [...a.toArray(), ...q.toArray(), d, h].map((x) => Math.round(x * 10)).join()).join('|');
  if (cyl.has(key)) return cyl.get(key);
  const pos = [], nor = [];
  for (const [a, q, d, h] of hs) {
    const g = new THREE.CylinderGeometry(d / 2, d / 2, h, 20).toNonIndexed();
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, q)).translate(...a.clone().addScaledVector(q, h / 2).toArray());
    for (const v of g.attributes.position.array) pos.push(v); for (const v of g.attributes.normal.array) nor.push(v);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  const o = { g, e: new THREE.BufferGeometry() }; cyl.set(key, o); return o;
}
const LINE = new THREE.LineBasicMaterial({ color: '#33403f' });
const LINE_S = new THREE.LineBasicMaterial({ color: '#c2410c' });
const LINE_G = new THREE.LineBasicMaterial({ color: '#7c8a8c', transparent: true, opacity: .3, depthWrite: false });

/* ---------- geometriya ---------- */
const geos = new Map();
function geometry(meshes, leaf) {
  const vert = leaf.tx === 2 || (!leaf.tx && leaf.b[4] - leaf.b[1] > leaf.b[3] - leaf.b[0]);
  const q = leaf.uv, per = (a, b) => { const l = Math.hypot(a, b); return l > 5e-5 && l < .03; };
  const G = real.mats.length ? (q && per(q[0], q[1]) && per(q[2], q[3]) ? q : vert ? [.001, 0, 0, .001] : [0, .001, .001, 0]) : null;
  const key = leaf.g + (G ? G.join() : vert ? 'v' : 'h');
  if (geos.has(key)) return geos.get(key);
  const [p, ix, st] = meshes[leaf.g], n = ix.length, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = p[ix[i] * 3 + k] / real.q;
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals();
  const nr = g.attributes.normal.array, L = vert ? 1 : 0, W = 1 - L;
  for (let i = 0; i < n; i++) {
    const a = [Math.abs(nr[i * 3]), Math.abs(nr[i * 3 + 1]), Math.abs(nr[i * 3 + 2])];
    const d = a[0] > a[1] ? (a[0] > a[2] ? 0 : 2) : (a[1] > a[2] ? 1 : 2);
    if (G) {
      const x = pos[i * 3 + (d === 0 ? 2 : 0)], y = pos[i * 3 + (d === 1 ? 2 : 1)];
      uv[i * 2] = G[0] * x + G[1] * y; uv[i * 2 + 1] = G[2] * x + G[3] * y; continue;
    }
    const u = d === L ? W : L, v = d === 2 ? W : (d === L ? 2 : 2);
    uv[i * 2] = pos[i * 3 + u] / 900; uv[i * 2 + 1] = pos[i * 3 + v] / 420;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (leaf.t !== 'p' || n > 180) g = toCreasedNormals(g, leaf.t === 'p' ? .6 : .9); // yumaloq yuzalar silliq ko'rinsin
  if (st) st.forEach((s, i) => g.addGroup(s, (st[i + 1] ?? n) - s, i));
  const o = { g, e: new THREE.EdgesGeometry(g, leaf.t === 'p' ? 28 : 50) };
  geos.set(key, o);
  return o;
}

/* ---------- sahna ---------- */
const FAC = /фасад|fasad|facade|двер|eshik|dver|door/i;
const V = THREE.Vector3, UP = new V(0, 1, 0);
let R, scene, cam, ctl, root, head;
const leaves = [], holes = [], anims = [];
const S = { at: null, sel: null, block: true, fac: false, hw: false, hidden: [] };
const marks = new THREE.Group();

function start(h, data) {
  head = h; document.title = h.name + ' · Nurafshon 3D';
  scene = new THREE.Scene(); scene.background = new THREE.Color('#e9ecef');
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9b4ab', 2.3));
  const sun = new THREE.DirectionalLight('#fff', 1.5); sun.position.set(.45, .8, 1); scene.add(sun);
  cam = new THREE.PerspectiveCamera(38, 1, 10, 100000); ctl = new OrbitControls(cam);
  ctl.enableDamping = false; ctl.zoomToCursor = true; ctl.addEventListener('change', draw); scene.add(marks);

  // Bazis'ning yordamchi obyektlari (gabarit ramkasi va h.k.) mebel emas
  real.hf = data.hf || 0; real.q = data.q || 10; real.mats = data.mats || []; real.tex = data.tex || [];
  const keep = (n) => !/^~\$\$\$/.test(n.mat || '') && !/^габаритная рамка$/i.test(n.n || '');
  // Blok ichida yagona blok bo'lsa, ortiqcha qavat qoldirmaymiz. Ichida panel yo'q blok = furnitura.
  const clean = (L) => L.filter((n) => {
    n.n = (n.n || '').split(/[\r\n]/)[0];
    if (n.t !== 'g') return keep(n);
    n.c = clean(n.c);
    while (n.c.length === 1 && n.c[0].t === 'g') { const k = n.c[0]; n.an = n.an || k.an; n.ang = n.ang || k.ang; n.c = k.c; }
    n.hw = !n.c.some((c) => c.t === 'p' || (c.t === 'g' && !c.hw));
    return n.c.length;
  });
  root = { t: 'g', n: h.name, c: clean(data.tree), up: null };
  if (!root.c.length) return fail("Modelda detal topilmadi.");
  (function walk(n, up, fac, hw, chain) {
    n.up = up; n.fac = fac || FAC.test(n.n || '') && n.t !== 'g' || (n.an >= 2 && n.an <= 7) || n.an === 11;
    n.hwIn = hw || !!n.hw || n.t === 'f';
    if (n.an >= 2 && n.an <= 8) { chain = [...chain, n]; anims.push(n); }
    if (n.t === 'g') {
      n.leaves = [];
      for (const c of n.c) { walk(c, n, n.fac, n.hwIn, chain); n.leaves.push(...(c.t === 'g' ? c.leaves : [c])); }
      n.count = n.leaves.filter((l) => !l.hwIn).length;
    } else {
      const m = n.m;
      n.M = new THREE.Matrix4().set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1);
      n.box = new THREE.Box3(new V(n.b[0], n.b[1], n.b[2]), new V(n.b[3], n.b[4], n.b[5])).applyMatrix4(n.M);
      n.chain = chain;
      const raw = data.meshes[n.g]; n.fake = n.t === 'f' && !!n.h && raw[0].length === 24 && raw[1].length === 36; // quti = asl shakli kelmagan
      const g = n.fake ? holeBody(n) : geometry(data.meshes, n), me = new THREE.Mesh(g.g, material(n).n), ln = new THREE.LineSegments(g.e, LINE);
      me.matrixAutoUpdate = ln.matrixAutoUpdate = false; me.matrix.copy(n.M); ln.raycast = () => {};
      me.add(ln); me.userData.n = n; n.mesh = me; n.line = ln; scene.add(me); leaves.push(n);
      n.small = n.fake || n.t === 'f' && n.box.getSize(new V()).length() < 70;
      n.big = n.box.getSize(new V()).length() > 250;
      for (const o of n.h || []) { o.f = (n.n || '').split(/[\r\n]/)[0]; holes.push(o); }
      n.mirror = n.M.determinant() < 0; n.fine = () => real.q >= 100; n.triPos = () => g.g.attributes.position.array; n.edgePos = () => g.e.attributes.position.array; n.plain = Math.abs((n.b[3] - n.b[0]) * (n.b[4] - n.b[1])) > 0;
    }
  })(root, null, false, false, []);
  hinges(); dots();
  anims.forEach(prepAnim);
  if (location.hash.includes('&info')) return info(h, data);
  try { R = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true }); } catch { return fail("Bu brauzer 3D ni ko'rsata olmaydi. Chrome'da oching."); }
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  ctl.connect(R.domElement);
  S.at = root;
  while (S.at.c.length === 1 && S.at.c[0].t === 'g' && !S.at.c[0].hw) S.at = S.at.c[0]; // bitta umumiy blok bo'lsa ichidan boshlaymiz
  root = S.at; root.n = root.n || h.name;
  $('msg').hidden = true; $('top').hidden = false;
  $('bF').hidden = !leaves.some((l) => l.fac); $('bP').hidden = !anims.length;
  initDims(scene, $('lb')); plan = makePlan; initAsm(ctx = asmCtx());
  addEventListener('resize', size); size(); refresh(); view('iso');
}
let plan = null, ctx = null;
function asmCtx() {
  return { id: modelId(), root, leaves, scene, cam, ctl, draw, pose, refresh, fit, material, GHOST, LINE, LINE_S, LINE_G, title, dims, kindOf, clip: clipHole, room: () => boxOf(root) };
}
function assemble(n) {
  closeAll(); S.ms = S.sel = null; setDims([]); cancelAnimationFrame(an); for (const a of anims) a.open = a.to = 0; pose(); $('bP').setAttribute('aria-pressed', false);
  for (const i of ['top', 'sheet', 'leg', 'undo']) $(i).hidden = true; marks.clear(); S.at = root; S.hidden = []; S.fac = false;
  history.pushState({ n3d: 3 }, ''); openAsm(n);
}
/** Tekshiruv rejimi (#id&info): model tuzilishini matn qilib ko'rsatadi */
function info(h, data) {
  const out = [JSON.stringify(h), `leaves=${leaves.length} fac=${leaves.filter((l) => l.fac).length} anims=${anims.length} ` + JSON.stringify(anims.map((a) => a.an))], dia = {};
  for (const o of holes) dia[`${o[6]}x${o[7]}`] = (dia[`${o[6]}x${o[7]}`] || 0) + 1;
  out.push('DBG v' + (data.dbg && data.dbg.v));
  const c = {}; for (const l of leaves) if (l.t === 'p') for (const x of findCuts(l.triPos(), l.b, [], l.ci, real.q >= 100 ? .04 : .15).cuts) { const k = `${l.n} ${dims(l)}: ${x.name} ${x.face} ${x.size} ${x.extra}`; c[k] = (c[k] || 0) + 1; }
  const th = {}, pan = leaves.filter((l) => l.t === 'p'); let cl = 0, fl = 0;
  for (const l of pan) for (const h of panelHoles(l)) { const z = Math.abs(h.q.z) > .9, k = `${h.d}x${h.h}|${z ? (h.thru ? 'T' : h.q.z < 0 ? 'A' : 'B') : 'E'}`; th[k] = (th[k] || 0) + 1; }
  for (const l of pan) { const inv = l.M.clone().invert(); for (const h of holes) { const x = clipHole(new V(h[0], h[1], h[2]).applyMatrix4(inv).toArray(), new V(h[3], h[4], h[5]).transformDirection(inv).toArray(), h[7], l.b); if (x) { if (x.flip) fl++; if (x.len !== h[7]) cl++; } } }
  out.push(`mirror=${pan.filter((l) => l.mirror).length} qisqargan=${cl} teskari=${fl} hf=${real.hf} ` + JSON.stringify(th));
  if (location.hash.includes('&asm')) { while (root.c.length === 1 && root.c[0].t === 'g' && !root.c[0].hw) root = root.c[0]; const q = makePlan(asmCtx()); out.length = 0; out.push(`bosqich=${q.steps.length} blok=${q.blocks.length}`, ...q.steps.map((s, i) => `${i + 1}|${s.role}|${s.title}|${s.sub}|${s.sum.map((k) => k.name + ':' + k.n).join(', ')}`)); }
  else out.push(...Object.entries(c).map(([k, n]) => `${n}x ${k}`));
  const p = document.createElement('pre'); p.textContent = out.join('\n'); p.style.cssText = 'overflow:auto;height:100%;margin:0'; document.body.replaceChildren(p);
}
function size() {
  const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); draw(); resizeAsm();
}
let due = false;
function draw() { if (R && !due) { due = true; requestAnimationFrame(() => { due = false; placeDims(cam); R.render(scene, cam); }); } }

const boxOf = (n) => {
  const b = new THREE.Box3();
  if (n.t !== 'g') return b.copy(n.box);
  const main = n.leaves.filter((l) => !l.hwIn);
  for (const l of main.length ? main : n.leaves) b.union(l.box);
  return b;
};
const dims = (n) => {
  if (n.s) return `${n.s[0]} × ${n.s[1]} × ${n.s[2]} mm`;
  const s = boxOf(n).getSize(new V()), f = (x) => Math.round(x);
  return n.t === 'g' ? `Eni ${f(s.x)} · Bo'yi ${f(s.y)} · Chuqurligi ${f(s.z)} mm` : `${f(s.x)} × ${f(s.y)} × ${f(s.z)} mm`;
};
const inside = (n, top) => { for (; n; n = n.up) if (n === top) return true; return false; };
const title = (n) => n.n || (n.t === 'g' ? 'Nomsiz blok' : 'Nomsiz detal');

/* ---------- eshik va tortmalar ---------- */
/** Petlyaning kosasi eshik bilan yuradi, yelkasi va plankasi korpusda qoladi */
function splitHinge(q, l, o) {
  const g = q.mesh.geometry, P = g.attributes.position, lo = l.box.min[o] - 5, hi = l.box.max[o] + 5, c = new V(), t = new V();
  const gr = g.groups.length ? g.groups : [{ start: 0, count: P.count, materialIndex: 0 }];
  const out = [0, 1].map(() => ({ pos: [], nor: [], uv: [], groups: [] }));
  for (const z of gr) {
    const at = out.map((u) => u.pos.length / 3);
    for (let i = z.start; i < z.start + z.count; i += 3) {
      c.set(0, 0, 0); for (let j = 0; j < 3; j++) c.add(t.fromBufferAttribute(P, i + j)); c.divideScalar(3).applyMatrix4(q.M);
      const u = out[c[o] > lo && c[o] < hi ? 0 : 1];
      for (let j = i; j < i + 3; j++) for (const [k, n, e] of [['position', 3, u.pos], ['normal', 3, u.nor], ['uv', 2, u.uv]]) for (let w = 0; w < n; w++) e.push(g.attributes[k].array[j * n + w]);
    }
    out.forEach((u, i) => { const n = u.pos.length / 3 - at[i]; if (n) u.groups.push([at[i], n, z.materialIndex]); });
  }
  if (!out[0].pos.length || !out[1].pos.length) return;
  const geo = out.map((u) => {
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(u.pos, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(u.nor, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(u.uv, 2));
    if (g.groups.length) for (const z of u.groups) b.addGroup(...z);
    return b;
  });
  const s = { ...q, chain: [], h: null }; s.mesh = new THREE.Mesh(geo[1], material(q).n); s.mesh.matrixAutoUpdate = false; s.mesh.matrix.copy(q.M);
  s.mesh.userData.n = s; s.line = new THREE.LineSegments(new THREE.BufferGeometry(), LINE); s.mesh.add(s.line); s.line.raycast = () => {};
  q.mesh.geometry = geo[0]; q.line.visible = false; scene.add(s.mesh); leaves.push(s);
  for (let n = q.up; n; n = n.up) n.leaves.push(s);
}
/** Kargo: petlyasi ham, tortmasi ham yo'q tor va baland fasad oldinga suriladi (120 mm dan tori falsh panel) */
function cargo(l, s, k, o) {
  let top = l, named = false;
  for (let n = l; n && n !== root; n = n.up) { top = n; named = named || /[kc]arg|карг|бутыл|butil/i.test(n.n); }
  if (top === l || s[o] > 60 || !(named || (s[k] >= 120 && s[k] <= 450 && s.y >= 400 && s.y > s[k] * 1.5))) return;
  const b = l.box.clone(), t = boxOf(top); // quti fasaddan blok ichiga qarab cho'ziladi
  if (b.getCenter(new V())[o] > t.getCenter(new V())[o]) b.min[o] = t.min[o]; else b.max[o] = t.max[o];
  const m = { t: 'x', an: 8, leaves: [l], up: root, c: [], box: b }; l.chain = [m]; anims.push(m);
}
/** Eshik turi berilmagan fasadlarda ochilish tomonini petlya kosasidan (Ø35) topamiz */
function hinges() {
  const cups = holes.filter((h) => h[6] >= 26 && h[6] <= 40 && h[7] < 20).map((h) => new V(h[0], h[1], h[2]).addScaledVector(new V(h[3], h[4], h[5]), h[7] / 2));
  for (const l of leaves) {
    if (!l.fac || l.t !== 'p' || l.chain.length) continue;
    const b = l.box.clone().expandByScalar(1), c = cups.filter((p) => b.containsPoint(p)); if (!c.length) continue;
    const s = b.getSize(new V()), k = s.x < s.z ? 'z' : 'x'; if (Math.min(s.x, s.z) > 60) continue;
    let top = l; while (top.up && top.up !== root) top = top.up;
    const m = { t: 'x', leaves: [l], up: top === l ? root : top, box: l.box, c: [] };
    const far = (f) => Math.max(...c.map(f));
    const d = [[far((p) => p[k] - b.min[k]), 'lo'], [far((p) => b.max[k] - p[k]), 'hi'], [far((p) => p.y - b.min.y), 4], [far((p) => b.max.y - p.y), 5]].sort((x, y) => x[0] - y[0])[0][1];
    m.edge = d; anims.push(m);
    const own = l.up.leaves.filter((q) => q !== l && q.t === 'f' && !q.chain.length); // petlyasi eshik bilan yuradi
    m.leaves = l.up.leaves.filter((q) => q.t === 'p').length === 1 ? [l, ...own] : [l];
    for (const q of m.leaves) q.chain = [m];
    for (const q of own) if (!q.fake && q.box.getSize(new V()).length() > 50) splitHinge(q, l, k === 'x' ? 'z' : 'x');
  }
  // Petlyasiz fasad orqasida tortma bo'lsa, ikkalasi birga suriladi
  const BX = /tandem|box|ящик|yashik|tortma/i, boxes = [];
  (function f(n) { const k = n.c.filter((c) => c.t === 'g'); let deep = false; for (const c of k) deep = f(c) || deep; if (!deep && BX.test(n.n) && !n.hw) { boxes.push(n); return true; } return deep; })(root);
  for (const l of leaves) {
    if (!l.fac || l.t !== 'p' || l.chain.length) continue;
    const s = l.box.getSize(new V()), k = s.x < s.z ? 'z' : 'x', o = k === 'x' ? 'z' : 'x';
    const i = boxes.findIndex((n) => { const b = boxOf(n), c = b.getCenter(new V()); return c[k] > l.box.min[k] && c[k] < l.box.max[k] && c.y > l.box.min.y && c.y < l.box.max.y && Math.min(Math.abs(b.max[o] - l.box.min[o]), Math.abs(b.min[o] - l.box.max[o])) < 150; });
    if (i < 0) { cargo(l, s, k, o); continue; }
    const n = boxes.splice(i, 1)[0], m = { t: 'x', an: 8, leaves: [l, ...n.leaves], up: root, c: [], box: boxOf(n).union(l.box) };
    for (const q of m.leaves) q.chain = [m]; anims.push(m);
  }
}
function prepAnim(n) {
  const b = boxOf(n), c = b.getCenter(new V()), s = b.getSize(new V());
  let p = n.up; while (p.up && p.an) p = p.up;
  const pc = boxOf(p).getCenter(new V()), f = new V();
  if (n.an === 8) {
    const fl = n.leaves.find((l) => FAC.test(l.n)), d = fl ? fl.box.getCenter(new V()).sub(c) : new V(0, 0, 1);
    if (Math.abs(d.x) > Math.abs(d.z)) f.x = Math.sign(d.x); else f.z = Math.sign(d.z) || 1;
  } else if (s.x < s.z) f.x = Math.sign(c.x - pc.x) || 1; else f.z = Math.sign(c.z - pc.z) || 1;
  const r = new V().crossVectors(UP, f);
  if (n.edge) n.an = typeof n.edge === 'number' ? n.edge : (n.edge === 'lo') === (r.x + r.z > 0) ? 2 : 3;
  const w = Math.abs(r.dot(s)), a = THREE.MathUtils.degToRad(Math.min(Math.abs(n.ang) || 90, 110));
  const T = (v, t) => new THREE.Matrix4().makeTranslation(v.x * t, v.y * t, v.z * t);
  const rot = (piv, ax, k) => (t) => T(piv, 1).multiply(new THREE.Matrix4().makeRotationAxis(ax, k * t)).multiply(T(piv, -1));
  const back = c.clone().addScaledVector(f, -Math.abs(f.dot(s)) / 2);
  const side = (k) => back.clone().addScaledVector(r, k * w / 2), ver = (k) => back.clone().addScaledVector(UP, k * s.y / 2);
  n.T = { 2: () => rot(side(-1), UP, -a), 3: () => rot(side(1), UP, a), 4: () => rot(ver(-1), r, a), 5: () => rot(ver(1), r, -a),
    6: () => (t) => T(r, -w * .9 * t), 7: () => (t) => T(r, w * .9 * t), 8: () => (t) => T(f, Math.abs(f.dot(s)) * .65 * t) }[n.an]();
}
function pose() {
  for (const l of leaves) if (l.chain.length) {
    const m = new THREE.Matrix4(); for (const a of l.chain) m.multiply(a.T(a.open || 0));
    l.mesh.matrix.copy(m.multiply(l.M)); l.mesh.matrixWorldNeedsUpdate = true;
  }
  draw();
}
let an = 0;
/** Berilgan eshik va tortmalarni ochadi (to=1) yoki yopadi (to=0) */
function swing(list, to) {
  for (const a of list) a.to = to;
  $('bP').setAttribute('aria-pressed', anims.every((a) => (a.to || 0) === 1));
  const from = anims.map((a) => a.open || 0), t0 = performance.now(); marks.clear(); cancelAnimationFrame(an);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, dur = calm ? 1 : 650;
  // To'lqin: chapdan o'ngga, pastdan tepaga birin-ketin
  const at = (a) => { const c = a.leaves[0].box.getCenter(new V()); return c.x + c.z * .6 + c.y * .25; };
  const pos = anims.map(at), on = list.map(at), lo = Math.min(...on), span = Math.max(...on) - lo;
  const wave = calm || list.length < 2 ? 0 : Math.min(1800, 110 * list.length), late = anims.map((a, i) => list.includes(a) && span ? (pos[i] - lo) / span * wave : 0);
  (function f(t) {
    anims.forEach((a, i) => {
      const k = Math.min(1, Math.max(0, (t - t0 - late[i]) / dur)), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
      a.open = from[i] + ((a.to || 0) - from[i]) * e;
    });
    pose();
    if (t - t0 < dur + wave) an = requestAnimationFrame(f); else sheet();
  })(t0);
}
const toggleOpen = () => swing(anims, $('bP').getAttribute('aria-pressed') === 'true' ? 0 : 1);
/* ---------- teshiklar panel yuzasida ---------- */
const DOT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
/** Har panelning yuzasiga teshik og'izlarini qo'yadi: evrovint va eksentrik qaysi tomondaligi ko'rinadi */
function dots() {
  const dark = new THREE.Color('#2e3436'), steel = new THREE.Color('#b4bac0'), w = holes.map((h) => new V(h[0], h[1], h[2]));
  for (const l of leaves) {
    if (l.t !== 'p') continue;
    const near = l.box.clone().expandByScalar(45), inv = l.M.clone().invert(), lo = l.b, pos = [], col = [], done = new Set();
    holes.forEach((h, i) => {
      if (!near.containsPoint(w[i])) return;
      const a = w[i].clone().applyMatrix4(inv), q = new V(h[3], h[4], h[5]).transformDirection(inv), A = a.toArray(), Q = q.toArray();
      let t0 = -Infinity, t1 = Infinity, f0 = 0, f1 = 0;
      for (let k = 0; k < 3; k++) {
        if (Math.abs(Q[k]) < 1e-4) { if (A[k] < lo[k] - .1 || A[k] > lo[k + 3] + .1) return; continue; }
        const u = (lo[k] - A[k]) / Q[k], v = (lo[k + 3] - A[k]) / Q[k];
        if (Math.min(u, v) > t0) { t0 = Math.min(u, v); f0 = k; } if (Math.max(u, v) < t1) { t1 = Math.max(u, v); f1 = k; }
      }
      if (t1 - t0 < .5) return;
      const put = (t, k, s) => {
        const c = a.clone().addScaledVector(q, t), n = new V().setComponent(k, s), r = h[6] / 2, key = [k, s, h[6], ...c.toArray().map((x) => Math.round(x * 2))].join();
        if (done.has(key)) return; done.add(key);
        const e1 = new V().setComponent((k + 1) % 3, 1), e2 = new V().setComponent((k + 2) % 3, 1);
        const disc = (rad, up, cl) => { const o = c.clone().addScaledVector(n, up); for (let i = 0; i < 18; i++) for (const g of [null, i, i + 1]) { const p = o.clone(); if (g != null) { const z = g / 18 * Math.PI * 2; p.addScaledVector(e1, Math.cos(z) * rad).addScaledVector(e2, Math.sin(z) * rad); } pos.push(p.x, p.y, p.z); col.push(cl.r, cl.g, cl.b); } };
        disc(r, .25, dark);
        const metal = (h[6] >= 14 && h[6] <= 16) || h[6] === 25 || (h[6] >= 6.5 && h[6] <= 7.5); // eksentrik va evrovint kallagi
        if (metal) disc(r * .8, .45, steel);
      };
      if (t0 >= -1 && t0 <= h[7] - .3) put(t0, f0, Math.sign(-Q[f0]));
      else if (t0 < -1 && t0 > -2) put(t0, f0, Math.sign(-Q[f0]));
      if (t1 <= h[7] + .3 && t1 > 0) put(t1, f1, Math.sign(Q[f1]));
    });
    if (!pos.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    l.dots = new THREE.Mesh(g, DOT); l.dots.matrixAutoUpdate = false; l.dots.raycast = () => {}; l.mesh.add(l.dots);
  }
}

/* ---------- ko'rinish ---------- */
const shown = (l) => inside(l, S.at) && !(S.fac && l.fac) && !(l.small && !S.hw && !S.xr) && !S.hidden.some((h) => inside(l, h));
function refresh() {
  if (asmOpen()) return;
  for (const l of leaves) {
    const v = l.mesh.visible = shown(l); if (!v) continue;
    const on = S.ms ? S.ms.some((n) => inside(l, n)) : S.sel && inside(l, S.sel), gh = S.sel && !on, m = material(l);
    const x = S.xr && !on;
    l.mesh.material = x ? (!l.hwIn ? XRAY : gh ? GHOST : l.fake ? kindOf(l).m : m.n) : gh ? GHOST : on ? m.s : m.n;
    l.line.material = x ? (gh ? LINE_G : XLINE) : gh ? LINE_G : on ? LINE_S : LINE;
    l.line.visible = !l.hwIn || l.big; if (l.dots) l.dots.visible = !gh && !x;
  }
  sheet(); sizes();
  $('mB').setAttribute('aria-pressed', S.block); $('mD').setAttribute('aria-pressed', !S.block); $('bF').setAttribute('aria-pressed', S.fac);
  $('crumb').hidden = S.at === root;
  const path = []; for (let n = S.at; n && n !== root; n = n.up) path.unshift(title(n));
  $('cname').textContent = path.join(' › ');
  $('undo').hidden = !S.hidden.length; $('undo').textContent = `Yashirilgan: ${S.hidden.length} · qaytarish`;
  legend(); $('bX').setAttribute('aria-pressed', !!S.xr); $('bX').textContent = S.xr ? "Oddiy ko'rinish" : "Rentgen ko'rinishi";
  $('bH').textContent = S.hw ? 'Mayda furniturani yashirish' : "Mayda furniturani ko'rsatish";
  draw();
}
const mm = (v) => String(snap(v)).replace('.', ',');
/** Rentgenda har blokning eni va bo'yi, o'lchash rejimida ikki detal orasi */
function sizes() {
  const D = [];
  if (S.ms) { if (S.ms.length === 2) for (const g of gaps()) D.push({ a: g.a, b: g.b, t: mm(g.gap), k: 'm', pri: 1e6 }); }
  else if (S.xr) {
    const p = ctx.plan || (ctx.plan = plan(ctx)), B = p.blocks.filter((u) => !u.last), vis = (n) => n.leaves.some((l) => l.mesh.visible && !l.hwIn);
    let L = B.filter((u) => vis(u.n)).map((u) => [u.n, u.f]);
    const own = B.find((u) => S.at !== root && inside(S.at, u.n)); if (own) L = [[S.at, own.f]];
    if (S.sel && S.sel.t === 'g') { const o = B.find((u) => inside(S.sel, u.n)); L = [[S.sel, o ? o.f : B[0] ? B[0].f : new V(0, 0, 1)]]; }
    for (const [n, f] of L) {
      const b = boxOf(n), s = b.getSize(new V()), d = f.x ? 'x' : 'z', w = f.x ? 'z' : 'x', r = new V().crossVectors(UP, f), a = new V(), c = new V(), e = new V();
      a[d] = c[d] = e[d] = f[d] > 0 ? b.min[d] : b.max[d]; // orqa devor tekisligida
      a[w] = b.min[w]; c[w] = b.max[w]; a.y = c.y = b.max.y - Math.min(110, s.y * .2); D.push({ a: a.clone(), b: c.clone(), t: mm(s[w]), k: 'b', pri: s[w] });
      e[w] = (r[w] > 0 ? b.min[w] : b.max[w]) + r[w] * Math.min(110, s[w] * .18); const t = e.clone(); e.y = b.min.y; t.y = b.max.y; D.push({ a: e, b: t, t: mm(s.y), k: 'b', pri: s.y * .5 });
    }
  }
  setDims(D);
}
const gaps = () => { const f = (ctx.plan || (ctx.plan = plan(ctx))).blocks[0]?.f; return between(boxOf(S.ms[0]), boxOf(S.ms[1]), f && f.x ? ['z', 'y', 'x'] : ['x', 'y', 'z']); };
function measure(on) {
  closeAll(); S.ms = on ? [] : null; S.sel = null; if (on) { S.block = false; cancelAnimationFrame(an); for (const a of anims) a.open = a.to = 0; pose(); $('bP').setAttribute('aria-pressed', false); } refresh();
}
function msheet(s) {
  const x = el('button', 'x', '×'); x.setAttribute('aria-label', "O'lchashni tugatish"); x.onclick = () => measure(false); s.append(x, el('h2', '', "Masofa o'lchash")); s.hidden = false;
  const M = S.ms; if (!M.length) return s.append(el('div', 'mut', 'Birinchi detalni bosing. Bloklar orasini o\'lchash uchun tepada "Blok"ni tanlang.'));
  s.append(el('div', 'mut', M.map((n) => (n.a ? n.a + ' · ' : '') + title(n)).join('  ↔  '))); if (M.length < 2) return s.append(el('div', '', 'Endi ikkinchisini bosing.'));
  const g = gaps(), f = ctx.plan.blocks[0]?.f, side = f && f.x ? 'z' : 'x';
  for (const q of g) { const r = el('div', 'mr'); r.append(el('span', '', q.k === 'y' ? 'Balandlik bo\'yicha' : q.k === side ? 'Yon tomonga' : 'Chuqurlik bo\'yicha'), el('b', '', q.gap < .05 ? 'tegib turibdi' : `${mm(q.gap)} mm`), el('span', 'mut', `tashqi chetlari ${mm(q.all)} mm`)); s.append(r); }
  if (!g.length) s.append(el('div', '', 'Bu ikkisi bir-birining ichida turibdi, orasida masofa yo\'q.'));
  const skew = (n) => (n.t === 'g' ? n.leaves : [n]).some((l) => !l.hwIn && l.M.elements.slice(0, 11).some((e) => Math.abs(e) > .002 && Math.abs(e) < .998));
  if (M.some(skew)) s.append(el('div', 'warn', "Diqqat: qiya detal bor, masofa uning eng chetki nuqtasidan olingan."));
  const a = el('div', 'acts'), b = el('button', 'b', 'Yangidan o\'lchash'); b.onclick = () => { S.ms = []; refresh(); }; a.append(b); s.append(a);
}
function legend() {
  const g = $('leg'); g.hidden = !S.xr || !!S.sel || !!S.ms; if (g.hidden) return; g.textContent = '';
  const c = new Map(); for (const l of leaves) if (l.fake && l.mesh.visible) c.set(kindOf(l), (c.get(kindOf(l)) || 0) + 1);
  for (const k of KINDS) if (c.has(k)) { const e = el('span', '', `${k.n}: ${c.get(k)}`), i = el('i'); i.style.background = k.c; e.prepend(i); g.append(e); }
  g.hidden = !c.size;
}
const DIRS = { front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0], top: [0, 1, .001], iso: [-.55, .38, 1] };
function view(k) { fit(new V(...DIRS[k]).normalize()); }
function fit(dir) {
  const b = new THREE.Box3(); for (const l of leaves) if (l.mesh.visible) b.union(l.box);
  if (b.isEmpty()) return;
  const c = b.getCenter(new V()); dir = dir || cam.position.clone().sub(ctl.target).normalize();
  const z = dir, x = new V().crossVectors(UP, z).normalize(), y = new V().crossVectors(z, x);
  const ty = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), tx = ty * cam.aspect; let d = 0;
  for (let i = 0; i < 8; i++) {
    const p = new V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c);
    d = Math.max(d, p.dot(z) + Math.abs(p.dot(x)) / tx, p.dot(z) + Math.abs(p.dot(y)) / (ty * .72));
  }
  d *= 1.08; cam.near = Math.max(5, d / 200); cam.far = d * 30; cam.updateProjectionMatrix();
  ctl.target.copy(c); cam.position.copy(c).addScaledVector(z, d); ctl.update(); draw();
}

/* ---------- blok ichiga kirish ---------- */
function enter(n, push = true) {
  S.at = n; S.sel = null; if (push) history.pushState({ n3d: 1 }, ''); refresh(); fit();
}
function up() { if (S.at === root) return; const n = S.at; S.at = n.up; S.sel = n; S.block = true; refresh(); fit(); }
addEventListener('popstate', () => drawingOpen() ? closeDrawing() : asmOpen() ? (closeAsm(), $('top').hidden = false) : up());
function draw2d(n) {
  const list = S.at.leaves.filter((l) => l.t === 'p' && !l.hwIn);
  history.pushState({ n3d: 2 }, ''); openDrawing(n, list, panelHoles, title, real.hf, (l) => { S.sel = l; S.block = false; S.hidden = S.hidden.filter((h) => !inside(l, h)); if (l.fac) S.fac = false; refresh(); });
}
initDrawing(); $('dwx').onclick = () => history.back();
addEventListener('hashchange', () => location.reload());

function pick(n) {
  if (S.block) while (n.up && n.up !== S.at) n = n.up;
  else if (n.hwIn && n.t !== 'f') while (n.up && n.up.hw) n = n.up;
  if (S.ms) { S.ms = S.ms.includes(n) ? S.ms.filter((m) => m !== n) : S.ms.length > 1 ? [n] : [...S.ms, n]; return refresh(); }
  S.sel = S.sel === n ? null : n; refresh();
}
const ray = new THREE.Raycaster(); let down = null, touches = 0, lastTap = null;
$('cv').addEventListener('pointerdown', (e) => { closeAll(); touches++; down = touches === 1 ? [e.clientX, e.clientY, performance.now()] : null; });
addEventListener('pointercancel', () => { touches = 0; down = null; });
addEventListener('pointerup', (e) => {
  touches = Math.max(0, touches - 1);
  if (!down || asmOpen() || e.target !== $('cv')) return;
  const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8 || performance.now() - down[2] > 500; down = null;
  if (moved) return;
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam);
  const hit = ray.intersectObjects(leaves.filter((l) => l.mesh.visible).map((l) => l.mesh), false)[0], now = performance.now();
  if (!hit) { S.sel = null; lastTap = null; return refresh(); }
  let n = hit.object.userData.n, b = n; while (b.up && b.up !== S.at) b = b.up;
  if (!S.ms && S.block && b.t === 'g' && lastTap && lastTap[0] === b && now - lastTap[1] < 350) { lastTap = null; return enter(b); } // ikki marta bosish
  lastTap = [b, now]; pick(n);
});

/* ---------- pastki oyna ---------- */
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
/** Teshikning shu panel ichidagi qismi: og'zi qayerda (at), chuqurligi (len), teshib o'tganmi (thru) */
export function clipHole(A, Q, h, b) {
  let t0 = -Infinity, t1 = Infinity;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(Q[k]) < 1e-3) { if (A[k] < b[k] - .05 || A[k] > b[k + 3] + .05) return null; continue; }
    const u = (b[k] - A[k]) / Q[k], v = (b[k + 3] - A[k]) / Q[k]; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  }
  const lo = Math.max(0, t0), hi = Math.min(h, t1), len = hi - lo; if (!(len > Math.min(.5, h * .5))) return null;
  const s = lo - t0 < .35, e = t1 - hi < .35, flip = !s && (e || t1 - hi < lo - t0); // oxiri ochiq bo'lsa, og'zi o'sha tomonda
  return { at: flip ? hi : lo, len: Math.abs(len - h) < .16 ? h : Math.round(len * 10) / 10, flip, thru: s && e };
}
function panelHoles(l) {
  const inv = l.M.clone().invert(), b = l.b, out = [];
  for (const h of holes) {
    const d = new V(h[3], h[4], h[5]), a = new V(h[0], h[1], h[2]).applyMatrix4(inv), q = d.clone().transformDirection(inv);
    const c = clipHole(a.toArray(), q.toArray(), h[7], b); if (!c) continue;
    const s = c.flip ? -1 : 1; // og'zi doim a nuqtada, yo'nalishi panel ichiga
    out.push({ d: h[6], h: c.len, a: a.addScaledVector(q, c.at), q: q.multiplyScalar(s), f: h.f, thru: c.thru });
  }
  return out;
}
const MARK = new THREE.MeshBasicMaterial({ color: '#c2410c', depthTest: false, transparent: true, opacity: .85 });
function sheet() {
  const s = $('sheet'), n = S.sel; s.hidden = !n; s.textContent = ''; marks.clear(); if (S.ms) return msheet(s); if (!n) return;
  const x = el('button', 'x', '×'); x.setAttribute('aria-label', 'Yopish'); x.onclick = () => { S.sel = null; refresh(); };
  s.append(x, el('h2', '', (n.a ? n.a + ' · ' : '') + title(n)), el('div', 'sz', dims(n)));
  const acts = el('div', 'acts');
  if (n.t === 'g') {
    s.append(el('div', 'mut', `${n.count} ta detal`));
    const o = el('button', 'b pri', "Ichini ochish"); o.onclick = () => enter(n); acts.append(o);
    const y = el('button', 'b', "Yig'ish"); y.onclick = () => assemble(n); acts.append(y);
  } else {
    if (n.mat) s.append(el('div', 'mut', n.mat));
    if (n.e) {
      const g = {}; for (const [m, t] of n.e) { const k = `${m} ${t} mm`; g[k] = (g[k] || 0) + 1; }
      s.append(el('div', 'mut', 'Kromka: ' + Object.entries(g).map(([k, c]) => `${k}, ${c} tomon`).join('; ')));
    }
    if (n.t === 'p') {
      const hs = panelHoles(n), g = {};
      for (const h of hs) { const k = `Ø${h.d}×${h.h}`; g[k] = (g[k] || 0) + 1; }
      if (hs.length) s.append(el('div', 'mut', `Teshiklar (${hs.length}): ` + Object.entries(g).map(([k, c]) => `${k} — ${c} ta`).join(', ')));
      for (const h of hs) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(h.d / 2, h.d / 2, h.h, 14), MARK);
        c.position.copy(h.a).addScaledVector(h.q, h.h / 2); c.quaternion.setFromUnitVectors(UP, h.q);
        c.applyMatrix4(n.mesh.matrix); c.renderOrder = 5; marks.add(c);
      }
    }
    if (n.t === 'p') { const o = el('button', 'b pri', 'Chizma'); o.onclick = () => draw2d(n); acts.append(o); }
    let b = n.up; while (b && b !== root && b.hw) b = b.up;
    if (b && b !== S.at && inside(b, S.at)) { const o = el('button', 'b', 'Blokini tanlash'); o.onclick = () => { S.sel = b; refresh(); }; acts.append(o); }
  }
  const mv = anims.filter((a) => n.t === 'g' ? n.leaves.some((l) => l.chain.includes(a)) : n.chain.includes(a));
  if (mv.length) {
    const open = mv.every((a) => a.to === 1), o = el('button', 'b', n.t === 'g' ? (open ? 'Eshigini yopish' : 'Eshigini ochish') : (open ? 'Yopish' : 'Ochish'));
    o.onclick = () => { swing(mv, open ? 0 : 1); sheet(); }; acts.append(o);
  }
  const h = el('button', 'b', 'Yashirish'); h.onclick = () => { S.hidden.push(n); S.sel = null; refresh(); }; acts.append(h); s.append(acts);
}

/* ---------- tugmalar ---------- */
let tt; const toast = (t) => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 2500); };
const closeAll = () => { $('menu').hidden = $('list').hidden = true; };
$('mB').onclick = () => { S.block = true; S.sel = null; refresh(); };
$('mD').onclick = () => { S.block = false; S.sel = null; refresh(); };
$('bF').onclick = () => { S.fac = !S.fac; if (S.fac && S.sel && S.sel.fac) S.sel = null; refresh(); };
$('bP').onclick = () => { if (S.ms) measure(false); toggleOpen(); };
$('bUp').onclick = () => history.back();
$('undo').onclick = () => { S.hidden.pop(); refresh(); };
$('bM').onclick = () => { const v = $('menu').hidden; closeAll(); $('menu').hidden = !v; };
$('views').onclick = (e) => { const v = e.target.dataset.v; if (v) { view(v); closeAll(); } };
$('bR').onclick = () => measure(true);
$('bA').onclick = () => assemble();
$('bX').onclick = () => { S.xr = !S.xr; closeAll(); refresh(); };
$('bH').onclick = () => { S.hw = !S.hw; closeAll(); refresh(); };
$('bS').onclick = async () => {
  closeAll();
  try { if (navigator.share) await navigator.share({ title: head.name, url: location.href }); else { await navigator.clipboard.writeText(location.href); toast('Havola nusxalandi'); } }
  catch (e) { if (e.name !== 'AbortError') toast("Havolani brauzer manzil qatoridan nusxalang"); }
};
$('bList').onclick = () => {
  const open = $('list').hidden; closeAll(); if (!open) return;
  const l = $('list'); l.textContent = ''; l.hidden = false; const cx = el('button', 'x', '×'); cx.setAttribute('aria-label', 'Yopish'); cx.onclick = closeAll; l.append(el('h2', '', title(S.at)), cx);
  const kids = S.at.c.filter((c) => !c.hwIn).sort((a, b) => (b.t === 'g') - (a.t === 'g'));
  for (const n of kids) {
    const r = el('div', 'ln'), i = el('button', 'it'); i.append(el('b', '', (n.a ? n.a + ' · ' : '') + title(n)), el('span', 'mut', dims(n) + (n.t === 'g' ? ` · ${n.count} detal` : '')));
    i.onclick = () => { closeAll(); S.hidden = S.hidden.filter((h) => h !== n); if (n.fac) S.fac = false; S.sel = n; refresh(); }; r.append(i);
    if (n.t === 'g') { const o = el('button', 'op', 'Ochish'); o.onclick = () => { closeAll(); enter(n); }; r.append(o); }
    l.append(r);
  }
};
/* Yangi versiya chiqqan bo'lsa, xotiradagi eski sahifa o'rniga o'zi yangisini ochadi */
const VER = window.N3D_VER;
async function renew() {
  try {
    const r = await fetch('ver.txt?' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const v = (await r.text()).trim();
    if (!VER || !/^\d+$/.test(v) || +v <= +VER || asmOpen() || drawingOpen() || S.ms || sessionStorage.getItem('n3dv') === v) return;
    sessionStorage.setItem('n3dv', v); await fetch(location.pathname, { cache: 'reload' }); location.reload();
  } catch { /* internet yo'q: borini ko'rsataveramiz */ }
}
renew(); document.addEventListener('visibilitychange', () => { if (!document.hidden) renew(); });
load().catch((e) => { console.error(e); fail("Modelni ochib bo'lmadi. Bazis'dan qayta yuboring."); });
