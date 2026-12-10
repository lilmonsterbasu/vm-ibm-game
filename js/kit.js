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

/* ---------- Nana Doris: one low-poly granny shared by every level. Feet at y = 0, facing +X, about 1.75 tall ---------- */
K.granny = function () {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const dress = K.mat(0x8f63d9), card = K.mat(0xff7aa2), skin = K.mat(0xf6cda3), hair = K.mat(0xf4f4f8), dark = K.mat(0x2a2333), shoe = K.mat(0x7a3b2a), tights = K.mat(0x6a5a7a), bag = K.mat(0xe8434f), cheek = K.mat(0xff9aa8);
  const legs = [];
  for (const z of [-.11, .11]) { const h = new THREE.Group(); h.position.set(0, .62, z); body.add(h); K.box(.13, .56, .13, tights, 0, -.28, 0, h); K.box(.26, .1, .15, shoe, .05, -.57, 0, h); legs.push(h); }
  const lp = function (a) { return a.map(function (p) { return new THREE.Vector2(p[0], p[1]); }); };
  K.mesh(new THREE.LatheGeometry(lp([[0, .5], [.37, .5], [.31, .78], [.25, 1.0], [0, 1.0]]), 10), dress, 0, 0, 0, body);
  K.mesh(new THREE.LatheGeometry(lp([[0, .96], [.29, .96], [.31, 1.16], [.22, 1.31], [0, 1.33]]), 10), card, 0, 0, 0, body);
  for (let i = 0; i < 3; i++) K.sph(.03, K.mat(0xffffff), .28 - i * .012, 1.18 - i * .07, 0, body);
  const head = new THREE.Group(); head.position.set(.02, 1.52, 0); body.add(head);
  K.sph(.25, skin, 0, 0, 0, head); const hr = K.sph(.265, hair, -.06, .07, 0, head); hr.scale.set(.95, .95, 1.04); K.sph(.13, hair, -.14, .3, 0, head);
  for (const z of [-.09, .09]) {
    const gl = K.mesh(new THREE.TorusGeometry(.075, .018, 5, 10), dark, .235, .02, z, head); gl.rotation.y = Math.PI / 2;
    K.sph(.03, dark, .23, .02, z, head);
    const br = K.box(.03, .025, .11, dark, .235, .13, z, head); br.rotation.x = z > 0 ? -.4 : .4;
    K.sph(.04, cheek, .2, -.07, z * 1.65, head);
  }
  K.sph(.045, K.mat(0xf0b090), .26, -.04, 0, head); K.box(.02, .02, .09, dark, .235, -.12, 0, head);
  const arms = [];
  for (const z of [-.3, .3]) { const a = new THREE.Group(); a.position.set(.02, 1.25, z); body.add(a); K.box(.12, .46, .12, card, 0, -.22, 0, a); K.sph(.07, skin, 0, -.48, 0, a); arms.push(a); }
  const hb = new THREE.Group(); hb.position.set(.03, -.62, .05); arms[1].add(hb); K.box(.28, .22, .12, bag, 0, 0, 0, hb); K.mesh(new THREE.TorusGeometry(.09, .015, 4, 8, Math.PI), dark, 0, .11, 0, hb);
  g.userData = { body: body, legs: legs, arms: arms, head: head, bag: hb };
  return g;
};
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
