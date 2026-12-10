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
GR['♥'] = '01010/11111/11111/11111/01110/00100/00000'.split('/');

/* ---------- the shared look (bright low-poly day, after Dead Weight) ---------- */
K.PAL = { sky: '#8fd8ff', skyHigh: '#3fa6f0', haze: 0xcdeefd, sand: 0xf4e2b4, sea: 0x58dfe0, seaDeep: 0x1fa9c4, grass: 0x7cc36a, grassDark: 0x4f9a55,
  stone: 0xefe7d2, stoneShade: 0xd3c8ab, wood: 0xa9693c, woodDark: 0x74482a, gold: 0xffc62e, goldDeep: 0xe2940f, red: 0xff4f5e, white: 0xf7f7f2, dark: 0x1c1c26,
  steel: 0x9aa7b3, pink: 0xff7aa2, mint: 0x7fe3c0, lemon: 0xffe066, peach: 0xffb38a, lilac: 0xb99cf0, blue: 0x5fa8ff };
/* merge a group of meshes into one vertex-coloured mesh (one draw call) for scenery that never moves */
K.bake = function (root, material) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), P = [], C = [], v = new THREE.Vector3(), m = new THREE.Matrix4();
  root.traverse(function (o) {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, pos = g.attributes.position, col = o.material.color;
    m.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m); P.push(v.x, v.y, v.z); C.push(col.r, col.g, col.b); }
    if (g !== o.geometry) g.dispose(); o.geometry.dispose(); o.material.dispose();
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material || new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .85, metalness: 0 }));
  mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
};
/* a vertical gradient for scene.background: stops [[0 top .. 1 bottom, css colour]] */
K.skyTex = function (stops) { return K.tex(2, 256, function (c, w, h) { const g = c.createLinearGradient(0, 0, 0, h); for (const s of stops) g.addColorStop(s[0], s[1]); c.fillStyle = g; c.fillRect(0, 0, w, h); }); };
/* warm sun with soft shadows plus a sky/ground fill. place(x, y, z) keeps the shadow box on the action */
K.sunRig = function (scene, span, dir) {
  const hemi = new THREE.HemisphereLight(0xe2f8ff, 0x8a9a6a, 1.05); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1cf, 2.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .04; sun.shadow.radius = 3;
  const c = sun.shadow.camera; c.left = -span; c.right = span; c.top = span; c.bottom = -span; c.near = 1; c.far = span * 5; c.updateProjectionMatrix();
  scene.add(sun); scene.add(sun.target); const d = dir || [-.5, 1, .55], n = Math.hypot(d[0], d[1], d[2]);
  return { sun: sun, hemi: hemi, place: function (x, y, z) { sun.target.position.set(x, y, z); sun.position.set(x + d[0] / n * span * 2, y + d[1] / n * span * 2, z + d[2] / n * span * 2); } };
};
/* a puffy low-poly cloud */
K.cloud = function (r, s) {
  const g = new THREE.Group(), m = K.mat(0xffffff, { roughness: 1, emissive: 0xffffff, emissiveIntensity: .35 }), n = 3 + (r() * 3 | 0);
  for (let i = 0; i < n; i++) { const b = K.mesh(new THREE.IcosahedronGeometry(s * (.55 + r() * .5), 0), m, (i - n / 2) * s * .8, r() * s * .3, (r() - .5) * s * .5); b.scale.y = .7; b.castShadow = false; g.add(b); }
  return K.bake(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, emissive: 0xffffff, emissiveIntensity: .35, fog: false }));
};
/* a palm tree, about 6 tall */
K.palm = function (r) {
  const g = new THREE.Group(), trunk = K.mat(0xb07a4a), leaf = K.mat(0x3fbf6a), leaf2 = K.mat(0x2e9e55); let x = 0, y = 0;
  for (let i = 0; i < 6; i++) { const s = K.cyl(.2 - i * .015, .24 - i * .015, 1, 6, trunk, x, y + .5, 0, g); s.rotation.z = -.06 * i; x += .06 * i; y += .97; }
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + r(), l = K.box(2.4, .06, .55, i % 2 ? leaf : leaf2, x + Math.cos(a) * 1.1, y - .25, Math.sin(a) * 1.1, g); l.rotation.y = -a; l.rotation.z = -.45; }
  K.sph(.28, K.mat(0x7a5a2a), x, y - .1, 0, g);
  return g;
};

/* ---------- Nana Doris: ONE model shared by every level (trolley, car, sub, title).
   Faceted Dead Weight style. Feet at y = 0, facing +X, about 1.75 tall. ---------- */
K.NANA = { skin: 0xf6cda3, hair: 0xf7f5fb, hairShade: 0xd9d4e6, dress: 0x8f63d9, dressHem: 0x5f3fb0, card: 0xff7aa2, cardDark: 0xe0517f,
  tights: 0x6a5a7a, shoe: 0x8a3b2a, bag: 0xe8434f, gold: 0xffc62e, dark: 0x2a2333, cheek: 0xff8fa3, lip: 0xc94f6a, pearl: 0xfff6ea };
const ico = function (r, d) { return new THREE.IcosahedronGeometry(r, d == null ? 1 : d); };
/* the head on its own, radius .25, facing +X: also used by the sub cockpit */
K.grannyHead = function () {
  const N = K.NANA, h = new THREE.Group();
  const skin = K.mat(N.skin, { roughness: .6 }), hair = K.mat(N.hair, { roughness: .9 }), hairS = K.mat(N.hairShade, { roughness: .9 }), dark = K.mat(N.dark, { roughness: .35, metalness: .4 });
  K.mesh(ico(.25, 1), skin, 0, 0, 0, h);
  const cap = K.mesh(ico(.268, 1), hair, -.065, .075, 0, h); cap.scale.set(.93, .92, 1.05);
  /* curls round the hairline and a big bun with a pin */
  for (let i = 0; i < 9; i++) { const a = -1.3 + i * .32, c = K.mesh(ico(.07, 0), i % 2 ? hair : hairS, -.04 + Math.cos(a) * .06, .17 + Math.sin(i) * .02, Math.sin(a) * .23, h); c.rotation.set(i, i * 2, 0); }
  for (const z of [-1, 1]) K.mesh(ico(.085, 0), hair, -.08, -.04, z * .22, h);
  const bun = K.mesh(ico(.135, 1), hair, -.16, .31, 0, h); bun.scale.set(1, .9, 1);
  K.mesh(ico(.07, 0), hairS, -.19, .4, .04, h);
  const pin = K.cyl(.012, .012, .34, 4, K.mat(N.gold, { metalness: .7, roughness: .3 }), -.16, .32, 0, h); pin.rotation.set(Math.PI / 2, 0, .5);
  /* ears with pearl earrings */
  for (const z of [-1, 1]) { K.mesh(ico(.05, 0), skin, -.01, -.01, z * .245, h); K.mesh(ico(.028, 0), K.mat(N.pearl, { roughness: .2, metalness: .3 }), -.01, -.075, z * .255, h); }
  /* eyes behind round glasses */
  const lens = new THREE.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: .28, roughness: .05, metalness: .2, depthWrite: false });
  for (const z of [-1, 1]) {
    const e = K.cyl(.058, .058, .02, 8, K.mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: .35 }), .228, .03, z * .09, h); e.rotation.z = Math.PI / 2; e.rotation.x = -z * .35;
    K.box(.02, .05, .035, K.mat(0x1a1420), .243, .03, z * .085, h);
    const gl = K.mesh(new THREE.TorusGeometry(.078, .017, 5, 12), dark, .25, .03, z * .092, h); gl.rotation.y = Math.PI / 2 - z * .32;
    const ln = K.mesh(new THREE.CircleGeometry(.072, 12), lens, .252, .03, z * .092, h); ln.rotation.y = Math.PI / 2 - z * .32; ln.castShadow = false;
    const arm = K.box(.2, .014, .014, dark, .14, .05, z * .2, h); arm.rotation.y = z * .25;
    const br = K.box(.035, .028, .12, K.mat(N.hairShade), .24, .135, z * .09, h); br.rotation.x = z * .35;
    K.mesh(ico(.045, 0), K.mat(N.cheek, { roughness: .8 }), .2, -.075, z * .155, h);
  }
  K.box(.022, .02, .05, dark, .255, .03, 0, h);
  const nose = K.mesh(new THREE.ConeGeometry(.04, .1, 5), K.mat(0xeab08c), .27, -.02, 0, h); nose.rotation.z = -Math.PI / 2;
  const smile = K.mesh(new THREE.TorusGeometry(.05, .012, 4, 8, Math.PI), K.mat(N.lip), .226, -.085, 0, h); smile.rotation.set(0, Math.PI / 2, Math.PI); smile.rotation.order = 'XYZ';
  return h;
};
K.granny = function () {
  const N = K.NANA, g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const dress = K.mat(N.dress), hem = K.mat(N.dressHem), card = K.mat(N.card, { roughness: .85 }), cardD = K.mat(N.cardDark, { roughness: .85 }), skin = K.mat(N.skin, { roughness: .6 }),
    tights = K.mat(N.tights), shoe = K.mat(N.shoe, { roughness: .4 }), gold = K.mat(N.gold, { metalness: .7, roughness: .3 }), bag = K.mat(N.bag, { roughness: .35 }), dark = K.mat(N.dark), pearl = K.mat(N.pearl, { roughness: .2, metalness: .3 });
  const lp = function (a) { return a.map(function (p) { return new THREE.Vector2(p[0], p[1]); }); };
  const legs = [];
  for (const z of [-.11, .11]) { const h = new THREE.Group(); h.position.set(0, .62, z); body.add(h);
    K.cyl(.065, .055, .56, 6, tights, 0, -.28, 0, h);
    const sh = K.mesh(A_shoe(), shoe, .05, -.56, 0, h); K.box(.05, .03, .1, gold, .12, -.52, 0, h); legs.push(h); }
  K.mesh(new THREE.LatheGeometry(lp([[0, .5], [.39, .5], [.36, .62], [.31, .8], [.25, 1.0], [0, 1.0]]), 12), dress, 0, 0, 0, body);
  K.mesh(new THREE.LatheGeometry(lp([[.395, .49], [.4, .56], [.37, .58]]), 12), hem, 0, 0, 0, body);
  /* cardigan with a collar, pockets, buttons and a pearl necklace */
  K.mesh(new THREE.LatheGeometry(lp([[0, .9], [.3, .9], [.33, 1.0], [.32, 1.16], [.23, 1.31], [0, 1.34]]), 12), card, 0, 0, 0, body);
  const col = K.mesh(new THREE.TorusGeometry(.17, .045, 5, 12), cardD, 0, 1.3, 0, body); col.rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) K.mesh(ico(.026, 0), gold, .31 - i * .006, 1.2 - i * .075, 0, body);
  for (const z of [-1, 1]) K.box(.04, .1, .13, cardD, .3, .98, z * .14, body);
  for (let i = 0; i < 11; i++) { const a = (i / 10 - .5) * 2.4; K.mesh(ico(.022, 0), pearl, Math.cos(a) * .17 + .02, 1.29 - Math.cos(a) * .035, Math.sin(a) * .17, body); }
  K.cyl(.09, .1, .08, 8, skin, 0, 1.36, 0, body);
  const head = new THREE.Group(); head.position.set(.02, 1.55, 0); body.add(head); head.add(K.grannyHead());
  const arms = [];
  for (const z of [-.31, .31]) { const a = new THREE.Group(); a.position.set(.02, 1.25, z); body.add(a);
    K.cyl(.07, .062, .42, 6, card, 0, -.2, 0, a); K.cyl(.068, .068, .06, 6, cardD, 0, -.4, 0, a); K.mesh(ico(.065, 0), skin, 0, -.48, 0, a); arms.push(a); }
  const hb = new THREE.Group(); hb.position.set(.03, -.62, .06); arms[1].add(hb);
  K.mesh(new THREE.CylinderGeometry(.11, .15, .22, 6, 1).scale(1.3, 1, .6), bag, 0, 0, 0, hb);
  K.box(.08, .05, .02, gold, .0, .06, .095, hb); const hd = K.mesh(new THREE.TorusGeometry(.1, .016, 4, 10, Math.PI), dark, 0, .11, 0, hb);
  g.userData = { body: body, legs: legs, arms: arms, head: head, bag: hb };
  return g;
};
function A_shoe() { const s = new THREE.CapsuleGeometry(.07, .14, 2, 6); s.rotateZ(Math.PI / 2); s.scale(1, .75, 1.05); return s; }
/* poses: run (ph = stride phase), jump, duck, sit, fly */
K.pose = function (g, mode, ph) {
  const u = g.userData, s = Math.sin(ph || 0);
  u.body.position.set(0, 0, 0); u.body.rotation.set(0, 0, 0); u.body.scale.set(1, 1, 1); u.head.rotation.set(0, 0, 0);
  let l0 = 0, l1 = 0, a0 = 0, a1 = 0;
  if (mode === 'run') { l0 = s * .9; l1 = -s * .9; a0 = -s * .8; a1 = s * .8; u.body.position.y = Math.abs(Math.cos(ph)) * .08; u.body.rotation.z = -.12; }
  else if (mode === 'jump') { l0 = .7; l1 = -.3; a0 = 2.4; a1 = 2.1; }
  else if (mode === 'duck') { u.body.rotation.z = -1.05; u.body.position.y = -.05; l0 = 1.3; l1 = 1.1; a0 = .6; a1 = .4; }
  else if (mode === 'sit') { l0 = 1.45; l1 = 1.45; a0 = .9; a1 = .9; }
  else if (mode === 'fly') { l0 = -.35 + s * .15; l1 = -.15 - s * .15; a0 = .5; a1 = -.4 + s * .1; u.body.rotation.z = -.18; }
  u.legs[0].rotation.z = l0; u.legs[1].rotation.z = l1; u.arms[0].rotation.z = a0; u.arms[1].rotation.z = a1;
};

/* ---------- HUD pieces in the Dead Weight style: navy panels, inset frame, chunky bars ---------- */
K.panel = function (ctx, x, y, w, h) {
  ctx.fillStyle = '#06192a'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6); ctx.fillStyle = '#123552'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#3f7699'; ctx.lineWidth = 2; ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
};
K.bar = function (ctx, x, y, w, h, f, col) { ctx.fillStyle = '#06192a'; ctx.fillRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x + 3, y + 3, Math.max(0, (w - 6) * K.clamp(f, 0, 1)), h - 6); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x + 3, y + 3, Math.max(0, (w - 6) * K.clamp(f, 0, 1)), 3); };
/* the standard three-panel top bar: level name and progress, hearts, and a counter */
K.topHud = function (ctx, name, prog, hp, label, value, extra) {
  K.panel(ctx, 24, 18, 380, 86); K.text2d(ctx, name, 44, 52, 2.6, '#ffffff', { align: 'left' }); K.bar(ctx, 44, 64, 340, 24, prog, '#ffc62e');
  K.panel(ctx, 490, 18, 300, 86); K.text2d(ctx, 'HEARTS', 640, 50, 2.4, '#bfe6ff', { align: 'center' });
  for (let i = 0; i < 3; i++) K.text2d(ctx, '♥', 596 + i * 44, 92, 4.4, i < hp ? '#ff4f6d' : '#2c4a63', { align: 'center' });
  K.panel(ctx, 1000, 18, 256, 86); K.text2d(ctx, label, 1128, 50, 2.4, '#bfe6ff', { align: 'center' }); K.text2d(ctx, String(value), 1128, 92, 4.4, '#ffe066', { align: 'center' });
  if (extra) extra();
};
})();
