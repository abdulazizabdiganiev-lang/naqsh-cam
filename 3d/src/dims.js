// O'lcham chiziqlari va ularning yozuvlari (3D ustida)
import * as THREE from 'three';
const V = THREE.Vector3;
let G, box, L = [], arrows;
const FILL = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthTest: false, transparent: true });
const MAT = { m: new THREE.LineBasicMaterial({ color: '#c2410c', depthTest: false, transparent: true }), b: new THREE.LineBasicMaterial({ color: '#0f5c56', depthTest: false, transparent: true, opacity: .85 }) };
export function initDims(scene, el) { G = new THREE.Group(); scene.add(G); box = el; }
/** list: [{a, b, t, k: 'm'|'b', pri}] */
export function setDims(list) {
  for (const c of G.children) c.geometry.dispose(); G.clear(); box.textContent = ''; L = list.map((d) => {
    const o = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([d.a, d.b]), MAT[d.k]); o.renderOrder = 8; o.raycast = () => {}; G.add(o);
    const e = document.createElement('span'); e.className = d.k; e.textContent = d.t; box.append(e); return { e, c: d.a.clone().add(d.b).multiplyScalar(.5), a: d.a, b: d.b, pri: d.pri || 0, k: d.k };
  }).sort((a, b) => b.pri - a.pri);
  if (L.length) { // strelkalar: har chizishda ekranda bir xil kattalikda turadi
    const g = new THREE.BufferGeometry(), c = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(L.length * 18), 3));
    for (const d of L) { const k = MAT[d.k].color; for (let i = 0; i < 6; i++) c.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    arrows = new THREE.Mesh(g, FILL); arrows.frustumCulled = false; arrows.renderOrder = 9; arrows.raycast = () => {}; G.add(arrows);
  }
  for (const d of L) { d.w = d.e.offsetWidth; d.h = d.e.offsetHeight; }
}
/** Har chizishdan oldin: yozuvlar joyiga qo'yiladi, ustma-ust tushgani yashiriladi (yaqinlashtirilsa chiqadi) */
export function placeDims(cam) {
  if (!L.length) return; cam.updateMatrixWorld(); const P = arrows.geometry.attributes.position, px = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / innerHeight; let n = 0;
  for (const d of L) {
    const u = d.b.clone().sub(d.a), len = u.length() || 1; u.divideScalar(len);
    for (const [p, s] of [[d.a, 1], [d.b, -1]]) { const e = cam.position.clone().sub(p), z = Math.min(len * .35, 11 * px * e.length()), q = new V().crossVectors(u, e).normalize(), m = p.clone().addScaledVector(u, s * z); P.setXYZ(n++, p.x, p.y, p.z); for (const t of [1, -1]) { const c = m.clone().addScaledVector(q, t * z * .32); P.setXYZ(n++, c.x, c.y, c.z); } }
  }
  P.needsUpdate = true; const w = innerWidth, h = innerHeight, put = [], s = (p) => { const q = p.clone().project(cam); return [(q.x + 1) / 2 * w, (1 - q.y) / 2 * h, q.z]; };
  for (const d of L) {
    const [x, y, z] = s(d.c), a = s(d.a), b = s(d.b), long = Math.hypot(a[0] - b[0], a[1] - b[1]), r = [x - d.w / 2 - 2, y - d.h / 2 - 1, x + d.w / 2 + 2, y + d.h / 2 + 1];
    const ok = z < 1 && (d.k === 'm' || long > 18) && !put.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
    d.e.style.visibility = ok ? 'visible' : 'hidden'; if (!ok) continue; put.push(r); d.e.style.transform = `translate(${x - d.w / 2}px,${y - d.h / 2}px)`;
  }
}
/** Ikki quti orasidagi masofalar: har o'q bo'yicha ichki oralig'i va tashqi o'lchami */
export function between(A, B, axes) {
  const out = []; let at = null;
  for (const k of axes) {
    const g = Math.max(B.min[k] - A.max[k], A.min[k] - B.max[k]); if (g < -.05) continue;
    const a = new V(), b = new V();
    for (const j of ['x', 'y', 'z']) { if (j === k) continue; const lo = Math.max(A.min[j], B.min[j]), hi = Math.min(A.max[j], B.max[j]); a[j] = b[j] = lo <= hi ? (lo + hi) / 2 : at && at[j] !== undefined ? at[j] : A.max[j] < B.min[j] ? A.max[j] : A.min[j]; }
    const r = B.min[k] - A.max[k] >= A.min[k] - B.max[k]; a[k] = r ? A.max[k] : A.min[k]; b[k] = r ? B.min[k] : B.max[k]; at = Object.assign(at || {}, { [k]: b[k] });
    out.push({ k, gap: Math.max(0, g), all: Math.max(A.max[k], B.max[k]) - Math.min(A.min[k], B.min[k]), a, b });
  }
  return out;
}
