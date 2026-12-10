/* NANA GOES FERAL kit: seeded PRNG, materials, geometry helpers, canvas textures, disposal and the 5x7 pixel font. */
(function () {
'use strict';
const K = window.K = {};
window.LEVELS = window.LEVELS || [];
K.rng = function (seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
K.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
K.lerp = function (a, b, t) { return a + (b - a) * t; };
K.mat = function (c, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, flatShading: true, roughness: .7, metalness: 0 }, o || {})); };
K.mesh = function (geo, mat, x, y, z, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; };
K.box = function (w, h, d, mat, x, y, z, p) { return K.mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p); };
K.cyl = function (rt, rb, h, n, mat, x, y, z, p) { return K.mesh(new THREE.CylinderGeometry(rt, rb, h, n), mat, x, y, z, p); };
K.sph = function (r, mat, x, y, z, p) { return K.mesh(new THREE.SphereGeometry(r, 10, 7), mat, x, y, z, p); };
K.T = function (x, y, z, rx, ry, rz) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(1, 1, 1)); };
/* merge parts [{g: geometry, m: Matrix4, c: colour}] into one vertex-coloured geometry */
K.merge = function (parts) {
  const pos = [], col = [], c = new THREE.Color(), v = new THREE.Vector3();
  for (const p of parts) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g, a = g.attributes.position; c.set(p.c);
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (p.m) v.applyMatrix4(p.m); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
    if (g !== p.g) g.dispose(); p.g.dispose();
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.computeVertexNormals(); return out;
};
K.tex = function (w, h, draw, nearest) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; } return t; };
K.dispose = function (root) {
  root.traverse(function (o) {
    if (o.geometry) o.geometry.dispose();
    if (o.material) for (const m of (Array.isArray(o.material) ? o.material : [o.material])) { for (const k of ['map', 'emissiveMap', 'alphaMap', 'gradientMap']) if (m[k]) m[k].dispose(); m.dispose(); }
  });
};
K.wrap = function (str, n) { const out = []; let line = ''; for (const w of String(str).split(' ')) { if ((line + ' ' + w).trim().length > n) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); } if (line) out.push(line); return out; };
/* ---------- pixel font (5x7) ---------- */
const G = {
  A: '01110/10001/10001/11111/10001/10001/10001', B: '11110/10001/10001/11110/10001/10001/11110', C: '01110/10001/10000/10000/10000/10001/01110',
  D: '11110/10001/10001/10001/10001/10001/11110', E: '11111/10000/10000/11110/10000/10000/11111', F: '11111/10000/10000/11110/10000/10000/10000',
  G: '01110/10001/10000/10111/10001/10001/01111', H: '10001/10001/10001/11111/10001/10001/10001', I: '01110/00100/00100/00100/00100/00100/01110',
  J: '00111/00010/00010/00010/00010/10010/01100', K: '10001/10010/10100/11000/10100/10010/10001', L: '10000/10000/10000/10000/10000/10000/11111',
  M: '10001/11011/10101/10101/10001/10001/10001', N: '10001/11001/10101/10011/10001/10001/10001', O: '01110/10001/10001/10001/10001/10001/01110',
  P: '11110/10001/10001/11110/10000/10000/10000', Q: '01110/10001/10001/10001/10101/10010/01101', R: '11110/10001/10001/11110/10100/10010/10001',
  S: '01111/10000/10000/01110/00001/00001/11110', T: '11111/00100/00100/00100/00100/00100/00100', U: '10001/10001/10001/10001/10001/10001/01110',
  V: '10001/10001/10001/10001/10001/01010/00100', W: '10001/10001/10001/10101/10101/11011/10001', X: '10001/10001/01010/00100/01010/10001/10001',
  Y: '10001/10001/01010/00100/00100/00100/00100', Z: '11111/00001/00010/00100/01000/10000/11111',
  0: '01110/10001/10011/10101/11001/10001/01110', 1: '00100/01100/00100/00100/00100/00100/01110', 2: '01110/10001/00001/00010/00100/01000/11111',
  3: '11110/00001/00001/01110/00001/00001/11110', 4: '00010/00110/01010/10010/11111/00010/00010', 5: '11111/10000/11110/00001/00001/10001/01110',
  6: '00110/01000/10000/11110/10001/10001/01110', 7: '11111/00001/00010/00100/01000/01000/01000', 8: '01110/10001/10001/01110/10001/10001/01110',
  9: '01110/10001/10001/01111/00001/00010/01100',
  '$': '00100/01111/10100/01110/00101/11110/00100', '+': '00000/00100/00100/11111/00100/00100/00000', '-': '00000/00000/00000/11111/00000/00000/00000',
  '.': '00000/00000/00000/00000/00000/01100/01100', ',': '00000/00000/00000/00000/01100/00100/01000', '!': '00100/00100/00100/00100/00100/00000/00100',
  '?': '01110/10001/00001/00010/00100/00000/00100', ':': '00000/01100/01100/00000/01100/01100/00000', '/': '00001/00010/00010/00100/01000/01000/10000',
  "'": '00100/00100/01000/00000/00000/00000/00000', '=': '00000/00000/11111/00000/11111/00000/00000', '(': '00010/00100/01000/01000/01000/00100/00010',
  ')': '01000/00100/00010/00010/00010/00100/01000', '%': '11001/11010/00010/00100/01000/01011/10011',
  '▲': '00000/00100/01110/01110/11111/11111/00000', '▼': '00000/11111/11111/01110/01110/00100/00000',
  '★': '00100/00100/11111/01110/01110/01010/10001', '·': '00000/00000/00000/00100/00000/00000/00000'
};
const GR = {}; for (const k in G) GR[k] = G[k].split('/');
K.glyph = function (ch) { return GR[ch] || GR[ch.toUpperCase()] || null; };
/* Text is drawn as raised block letters: thick strokes, a dark outline, a light top edge and a dark bottom edge. */
const BOLD = 1.34;   // each lit pixel is drawn this many pixels wide
/* width of a string when each font pixel is px wide */
K.textW = function (str, px) { let w = 0; for (const ch of String(str)) w += (K.glyph(ch) ? 5 + BOLD : 3.4) * px; return Math.max(0, w - px); };
function cells(str, fn, adv) { let x = 0; for (const ch of String(str)) { const g = K.glyph(ch); if (!g) { x += adv ? 3.4 : 4; continue; } for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r][c] === '1') fn(x + c, r, g, c); x += adv || 6; } }
function rgb(hex) { let h = String(hex).replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; const n = parseInt(h, 16); return isNaN(n) || h.length !== 6 ? null : [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function mix(c, t, k) { return 'rgb(' + Math.round(c[0] + (t - c[0]) * k) + ',' + Math.round(c[1] + (t - c[1]) * k) + ',' + Math.round(c[2] + (t - c[2]) * k) + ')'; }
const TC = new Map();
/* flat block-letter text. y is the baseline. o: {align: 'left' | 'center' | 'right', plain: true for no outline or bevel} */
K.text2d = function (ctx, str, x, y, px, color, o) {
  o = o || {}; str = String(str); const w = K.textW(str, px), sc = Math.max(1, Math.min(3, ctx.getTransform().a || 1));
  const ol = o.plain ? 0 : Math.max(1, px * .5), dp = o.plain ? 0 : Math.max(1, px * .55), pad = Math.ceil(ol + dp + 2);
  const key = str + '|' + px + '|' + color + '|' + sc + '|' + (o.plain ? 1 : 0); let cv = TC.get(key);
  if (!cv) {
    if (TC.size > 600) TC.clear();
    cv = document.createElement('canvas'); cv.width = Math.ceil((w + pad * 2) * sc); cv.height = Math.ceil((7 * px + pad * 2) * sc);
    const c2 = cv.getContext('2d'), base = rgb(color), cw = px * BOLD + .4, ch = px + .4; c2.scale(sc, sc); c2.translate(pad, pad);
    const draw = function (dx, dy) { cells(str, function (cx, r) { c2.fillRect(cx * px + dx, r * px + dy, cw, ch); }, 5 + BOLD); };
    if (!o.plain) {
      c2.fillStyle = '#04202f';
      for (const d of [[-ol, 0], [ol, 0], [0, -ol], [0, ol], [-ol, -ol], [ol, -ol], [-ol, ol], [ol, ol], [dp, dp + ol], [dp + ol, dp], [dp + ol, dp + ol], [0, dp + ol]]) draw(d[0], d[1]);
    }
    c2.fillStyle = color; draw(0, 0);
    if (!o.plain && base) {
      const hi = mix(base, 255, .55), lo = mix(base, 0, .3), e = Math.max(1, px * .34);
      c2.fillStyle = hi; cells(str, function (cx, r, g, c) { if (r === 0 || g[r - 1][c] !== '1') c2.fillRect(cx * px, r * px, cw, e); }, 5 + BOLD);
      c2.fillStyle = lo; cells(str, function (cx, r, g, c) { if (r === 6 || g[r + 1][c] !== '1') c2.fillRect(cx * px, r * px + px - e, cw, e + .4); }, 5 + BOLD);
    }
    TC.set(key, cv);
  }
  const x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  ctx.drawImage(cv, Math.round((x0 - pad) * sc) / sc, Math.round((y - 7 * px - pad) * sc) / sc, cv.width / sc, cv.height / sc);
  return w;
};
const G2 = { '#': '01010/01010/11111/01010/11111/01010/01010', '@': '01110/10001/10111/10101/10111/10000/01110', '*': '00000/10101/01110/11111/01110/10101/00000', '&': '01100/10010/10100/01000/10101/10010/01101', '<': '00010/00100/01000/10000/01000/00100/00010', '>': '01000/00100/00010/00001/00010/00100/01000', '_': '00000/00000/00000/00000/00000/00000/11111' };
for (const k in G2) GR[k] = G2[k].split('/');
/* the same letters as extruded blocks in the 3D scene: one InstancedMesh centred on its middle */
K.text3d = function (str, o) {
  o = o || {}; const s = o.size || 1, d = o.depth || s * 2, list = []; let n = 0; cells(str, function (c, r) { list.push([c, r]); n = Math.max(n, c + 1); });
  const side = K.mat(o.side == null ? 0xff5a3c : o.side), top = K.mat(new THREE.Color(o.side == null ? 0xff5a3c : o.side).lerp(new THREE.Color(0xffffff), .4)), face = K.mat(o.face == null ? 0xffffff : o.face, { emissive: o.face == null ? 0xffffff : o.face, emissiveIntensity: .25 });
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(s * 1.02, s * 1.02, d), [side, side, top, side, face, side], list.length), m = new THREE.Matrix4();
  list.forEach(function (c, i) { m.makeTranslation(c[0] * s - n * s / 2 + s / 2, (3 - c[1]) * s, 0); im.setMatrixAt(i, m); });
  im.castShadow = true; im.receiveShadow = true; return im;
};
})();
