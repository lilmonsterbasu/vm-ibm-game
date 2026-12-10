/* Level 1: PENSION DAY. Side-scrolling hold-to-fly through a fluorescent pastel supermarket.
   The simulation (step) is pure and cloneable so the autopilot can look ahead; everything visual lives in sync(). */
(function () {
'use strict';
const LEN = 1900, R = .5, TOP = 10, ACC = 26, VMAX = 11.5, FAKE = .8 * LEN, DT = 1 / 60, HOR = 96, DEF_LAPSE = .0012;
const clamp = K.clamp;
const FOG = [[.33 * LEN, .405 * LEN], [.69 * LEN, .755 * LEN]], WET = [[.5 * LEN, .57 * LEN], [.86 * LEN, .915 * LEN]];
const HZ = [], EV = [];
function inZone(Z, x) { return (x >= Z[0][0] && x < Z[0][1]) || (x >= Z[1][0] && x < Z[1][1]); }
function speedAt(x, fin) { return (9 + 5 * x / LEN) * (fin ? 1.2 : 1); }

/* ---------- layout: fixed seed, so every run is identical ---------- */
(function layout() {
  const r = K.rng(1001), GU = [.43 * LEN, .775 * LEN, .93 * LEN], SA = [.2 * LEN, .63 * LEN, .885 * LEN];
  let x = 70, last = '', wc = 0, si = 0;
  for (const gx of GU) EV.push({ t: 'guard', x: gx, n: 3 });
  while (x < LEN - 45) {
    const p = x / LEN;
    if (si < SA.length && x >= SA[si]) { HZ.push({ t: 'sample', x: x, y: si === 1 ? 3.4 : 5.2 }); si++; x += 9; continue; }
    if (Math.abs(x - FAKE) < 14) { x = FAKE + 11; HZ.push({ t: 'tins', x: x, h: 4.5 }); x += 16; last = 'tins'; continue; }
    const nearG = GU.some(function (g) { return x > g - 6 && x < g + 85; });
    let type;
    if (HZ.length === 0) type = 'tins'; else if (HZ.length === 1) type = 'sign';
    else if (inZone(WET, x)) type = (wc++ % 2) ? 'tins' : 'sign';
    else {
      const pool = nearG ? ['tins', 'sign', 'tins'] : p < .08 ? ['tins', 'sign'] : p < .2 ? ['tins', 'sign', 'pol'] : ['tins', 'sign', 'pol', 'coupon', 'tins', 'sign'];
      type = pool[(r() * pool.length) | 0]; if (type === last && type !== 'tins') type = 'tins'; if (type === 'tins' && last === 'tins') type = 'sign';
    }
    if (type === 'coupon') { EV.push({ t: 'coupon', x: x - 19, y: 1 + r() * 8 }); x += 7 + r() * 3; last = type; continue; }
    if (type === 'tins') HZ.push({ t: 'tins', x: x, h: (4 + ((r() * 3) | 0)) * .75 });
    else if (type === 'sign') HZ.push({ t: 'sign', x: x, L: 4 + r() * 2.2, A: .45 + r() * .45, w: 1.5 + r() * .9, ph: r() * 6.28, k: (r() * 4) | 0 });
    else HZ.push({ t: 'pol', x: x, c: 5, a: 3.3, w: 1.4 + r() * .8, ph: r() * 6.28 });
    last = type; x += (type === 'pol' ? 17 : 15) + r() * 5 - p * 2;
  }
  EV.sort(function (a, b) { return a.x - b.x; });
})();

/* ---------- pure simulation ---------- */
function newState() { return { x: 0, y: R, vy: 0, t: 0, inv: 0, hi: 0, ei: 0, tk: -1, fin: false, dead: false, won: false, cause: '', hold: false, c: [], g: null }; }
function clone(S) { const o = Object.assign({}, S); o.c = S.c.map(function (c) { return { x: c.x, y: c.y, w: c.w }; }); o.g = S.g ? Object.assign({}, S.g) : null; return o; }
function kill(S, c) { if (!S.dead) { S.dead = true; S.cause = c; } }
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; let t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy); t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = ax + dx * t - px, qy = ay + dy * t - py; return Math.sqrt(qx * qx + qy * qy); }
function cr(px, py, x0, x1, y0, y1) { const ex = px - (px < x0 ? x0 : px > x1 ? x1 : px), ey = py - (py < y0 ? y0 : py > y1 ? y1 : py); return ex * ex + ey * ey < R * R; }
function topple(h, sx) { return clamp((7.5 - (h.x - sx)) / 5, 0, 1) * 1.35; }
/* tr = whether the tricks are real (the naive bot plans with tr = false) */
function step(S, hold, tr) {
  const v = speedAt(S.x, S.fin); S.x += v * DT; S.t += DT; S.hold = hold;
  if (!S.fin && S.x >= FAKE) S.fin = true;
  const flip = tr && ((S.inv > 0) !== inZone(WET, S.x));
  S.vy = clamp(S.vy + ((hold !== flip) ? ACC : -ACC) * DT, -VMAX, VMAX); S.y += S.vy * DT;
  if (S.y < R) { S.y = R; if (S.vy < 0) S.vy = 0; } else if (S.y > TOP - R) { S.y = TOP - R; if (S.vy > 0) S.vy = 0; }
  if (S.inv > 0) S.inv -= DT;
  while (S.hi < HZ.length && HZ[S.hi].x < S.x - 4) S.hi++;
  for (let i = S.hi; i < HZ.length; i++) {
    const h = HZ[i], d = h.x - S.x; if (d > 8) break;
    if (h.t === 'tins') {
      const th = topple(h, S.x), c = Math.cos(th), s = Math.sin(th), dx = S.x - (h.x - 1.2), lx = dx * c + S.y * s, ly = -dx * s + S.y * c, hh = h.h * .5;
      if (cr(lx, ly, .1, 2.3, -1, hh) || cr(lx, ly, .6, 1.8, hh, h.h - .1)) kill(S, 'tins');
    } else if (h.t === 'sign') {
      const a = h.A * Math.sin(h.w * S.t + h.ph), ex = h.x + h.L * Math.sin(a), ey = TOP - h.L * Math.cos(a);
      if (segDist(S.x, S.y, h.x, TOP, ex, ey) < R + .1 || Math.hypot(S.x - ex, S.y - ey) < R + .8) kill(S, 'sign');
    } else if (h.t === 'pol') {
      const cy = h.c + h.a * Math.sin(h.w * S.t + h.ph); if (Math.hypot(S.x - h.x, S.y - cy) < R + 1.1) kill(S, 'pol');
    } else if (i > S.tk && Math.hypot(S.x - h.x, S.y - h.y) < R + .7) { S.tk = i; if (tr) S.inv = 5; }
  }
  while (S.ei < EV.length && EV[S.ei].x <= S.x) { const e = EV[S.ei++]; if (e.t === 'coupon') S.c.push({ x: 19, y: e.y, w: .75 }); else S.g = { t: 0, ly: 5, n: e.n, lk: -1 }; }
  for (let i = S.c.length - 1; i >= 0; i--) {
    const c = S.c[i]; if (c.w > 0) { c.w -= DT; continue; }
    c.x -= 17 * DT; if (c.x > 5) c.y += clamp(S.y - c.y, -3.2 * DT, 3.2 * DT);
    if (c.x * c.x + (c.y - S.y) * (c.y - S.y) < (R + .4) * (R + .4)) kill(S, 'coupon');
    if (c.x < -5) S.c.splice(i, 1);
  }
  if (S.g) {
    const g = S.g; g.t += DT; const k = Math.floor(g.t / 1.8), ph = g.t - k * 1.8;
    if (k >= g.n) S.g = null;
    else { if (ph >= .6 && g.lk !== k) { g.lk = k; g.ly = clamp(S.y, .7, TOP - .7); } if (ph >= 1.4 && ph < 1.75 && Math.abs(S.y - g.ly) < R + .2) kill(S, 'taser'); }
  }
  if (S.x >= LEN && !S.dead) S.won = true;
}

/* ---------- autopilots ----------
   good / perfect: looks 1.6 s ahead with the real rules (knows every trick); good also has seeded human lapses.
   naive: plans as if samples, wet floors and the fake finish were honest. none / hold: no input / constant input. */
function makeBot(L, kind, round, Q) {
  if (kind === 'none') return function () { return { hold: false }; };
  if (kind === 'hold') return function () { return { hold: true }; };
  const naive = kind === 'naive', tr = !naive, rr = K.rng(777 + round * 131), CANDS = [.6, 1.8, 3, 4.2, 5.4, 6.6, 7.8, 9.4];
  const lapseP = kind === 'good' ? +((Q && Q.get('lapse')) || DEF_LAPSE) : 0, lapseD = +((Q && Q.get('lapseD')) || 16);
  let target = 5, n = 0, lapse = 0, hold = false;
  function pd(s, Y) { const up = (Y - s.y) * 7 - s.vy > 0, flip = tr && ((s.inv > 0) !== inZone(WET, s.x)); return up !== flip; }
  return function () {
    const s = L.S; if (naive && s.fin) return { hold: false };
    if (lapse > 0) { lapse--; return { hold: hold }; }
    if (n++ % 5 === 0) {
      if (lapseP && rr() < lapseP) { lapse = lapseD; return { hold: hold }; }
      let best = -1e9, bt = target, bc = 1e9;
      for (const Y of CANDS) {
        const q = clone(s); let f = 0;
        for (; f < HOR; f++) { step(q, pd(q, Y), tr); if (q.dead) break; if (q.won) { f = HOR; break; } }
        if (tr && q.tk > s.tk) f -= 40;
        const cost = Math.abs(Y - target) * .3 + Math.abs(Y - 5) * .1;
        if (f > best || (f === best && cost < bc)) { best = f; bt = Y; bc = cost; }
      }
      target = bt;
    }
    hold = pd(s, target); return { hold: hold };
  };
}

/* ---------- the hero: Nana Doris on a firework-powered trolley, smooth low-poly ---------- */
function hero() {
  const g = new THREE.Group(), metal = K.mat(0xc9d2e0, { metalness: .6, roughness: .3 }), wire = K.mat(0xe6ecf7, { transparent: true, opacity: .45, metalness: .4 }), red = K.mat(0xff5a6e), skin = K.mat(0xf6cfae, { flatShading: false }), dress = K.mat(0xb48cf2, { flatShading: false }), grey = K.mat(0xf0f0f6, { flatShading: false }), dark = K.mat(0x3a2a3a);
  K.box(1.3, .06, .8, metal, 0, -.25, 0, g); K.box(.06, .5, .8, metal, .65, 0, 0, g); K.box(.06, .5, .8, metal, -.65, 0, 0, g); K.box(1.3, .5, .04, wire, 0, 0, .4, g); K.box(1.3, .5, .04, wire, 0, 0, -.4, g);
  K.box(.3, .05, .9, red, -.78, .28, 0, g);
  for (const sx of [-.48, .48]) for (const sz of [-.34, .34]) K.cyl(.11, .11, .08, 10, dark, sx, -.39, sz, g).rotation.x = Math.PI / 2;
  const flames = [], fm = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  for (const sz of [-.52, .52]) {
    K.cyl(.1, .1, .7, 8, red, -.3, -.02, sz, g).rotation.z = Math.PI / 2;
    K.mesh(new THREE.ConeGeometry(.1, .22, 8), K.mat(0xffe066), .16, -.02, sz, g).rotation.z = -Math.PI / 2;
    const f = K.mesh(new THREE.ConeGeometry(.12, .7, 6), fm, -1, -.02, sz, g); f.rotation.z = Math.PI / 2; f.castShadow = false; flames.push(f);
  }
  const n = new THREE.Group(); n.rotation.y = -.5; g.add(n);
  const pts = [[0, 0], [.36, 0], [.31, .25], [.2, .48], [.12, .6]].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
  K.mesh(new THREE.LatheGeometry(pts, 12), dress, 0, -.22, 0, n);
  K.sph(.24, skin, 0, .6, 0, n); K.sph(.23, grey, -.07, .68, 0, n); K.sph(.12, grey, -.14, .93, 0, n);
  for (const sz of [-.09, .09]) {
    K.mesh(new THREE.TorusGeometry(.075, .018, 6, 10), dark, .23, .62, sz, n).rotation.y = Math.PI / 2;
    K.box(.03, .035, .15, dark, .24, .73, sz, n).rotation.x = sz > 0 ? -.55 : .55;
  }
  K.sph(.05, K.mat(0xe8a98a), .26, .55, 0, n); K.box(.03, .03, .12, dark, .22, .46, 0, n);
  const bag = new THREE.Group(); bag.position.set(.1, .3, .28); n.add(bag);
  K.cyl(.04, .04, .42, 6, dress, .16, .12, 0, bag).rotation.z = -.9;
  K.box(.3, .24, .12, red, .42, .36, 0, bag); K.mesh(new THREE.TorusGeometry(.09, .02, 5, 8), dark, .42, .5, 0, bag);
  K.box(.1, .18, .05, metal, .3, .22, -.3, n); K.box(.05, .05, .05, dark, .3, .33, -.3, n);
  g.userData = { flames: flames, bag: bag };
  return g;
}

/* ---------- the level ---------- */
function create(G) {
  const L = { len: LEN, S: newState() }, scene = new THREE.Scene(), D = 39.8, CY = 5.1, PPU = 720 / (2 * D * Math.tan(9 * Math.PI / 180)), ZF = 2.4, KF = (D - ZF) / D;
  scene.background = new THREE.Color(0xfff4e0); scene.fog = new THREE.Fog(0xfff4e0, 46, 80);
  const cam = new THREE.PerspectiveCamera(18, 16 / 9, 1, 200); cam.position.set(6, CY, D); cam.lookAt(6, CY, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xffd9c0, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera; sc.left = -16; sc.right = 26; sc.top = 16; sc.bottom = -8; sc.near = 1; sc.far = 70; sun.shadow.bias = -.0015; scene.add(sun, sun.target);
  const vr = K.rng(42), XL = -60, XR = LEN + 90, XW = XR - XL, XC = (XL + XR) / 2;

  /* shop: tiled floor, back wall, shelves full of pastel products (instanced), ceiling tubes */
  const tile = K.tex(64, 64, function (c) { c.fillStyle = '#fff6e6'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#c9efdc'; c.fillRect(0, 0, 32, 32); c.fillRect(32, 32, 32, 32); });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(XW / 4, 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(XW, 16), K.mat(0xffffff, { map: tile, roughness: .35 })); floor.rotation.x = -Math.PI / 2; floor.position.set(XC, 0, -1); floor.receiveShadow = true; scene.add(floor);
  K.box(XW, 14, .5, K.mat(0xffdfe8), XC, 6, -8.5, scene).castShadow = false;
  const board = K.mat(0xf4eeff);
  for (const y of [.15, 2.5, 4.85, 7.2]) K.box(XW, .18, 1.8, board, XC, y, -6.5, scene).castShadow = false;
  K.mesh(new THREE.BoxGeometry(XW, 1.5, 18), new THREE.MeshBasicMaterial({ color: 0xfffaf0 }), XC, 11.7, -1, scene).castShadow = false;
  K.box(XW, .1, .1, K.mat(0xb0b6c8), XC, TOP + .05, 0, scene).castShadow = false;
  const nUp = Math.ceil(XW / 8), ups = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, 9.6, 1.9), K.mat(0xd9c7f5), nUp), tubes = new THREE.InstancedMesh(new THREE.BoxGeometry(4.5, .14, .5), new THREE.MeshBasicMaterial({ color: 0xffffff }), nUp), M = new THREE.Matrix4();
  for (let i = 0; i < nUp; i++) { M.makeTranslation(XL + i * 8, 4.8, -6.5); ups.setMatrixAt(i, M); M.makeTranslation(XL + i * 8 + 4, 10.85, -2.5); tubes.setMatrixAt(i, M); }
  scene.add(ups, tubes);
  const PC = [0xffc9d6, 0xbcd9ff, 0xd9c7f5, 0xffe9a3, 0xffcfa8, 0xbfe8d4, 0xff9fb2, 0x9fd8ff], plist = [], col = new THREE.Color();
  for (const y of [.24, 2.59, 4.94, 7.29]) for (let x = XL; x < XR;) { const w = .5 + vr() * .7, h = .7 + vr() * 1.3; if (vr() > .12) plist.push([x + w / 2, y + h / 2, w * .9, h, PC[(vr() * PC.length) | 0]]); x += w; }
  const prods = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), K.mat(0xffffff, { roughness: .6 }), plist.length), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), QI = new THREE.Quaternion();
  plist.forEach(function (p, i) { M.compose(V1.set(p[0], p[1], -6.2), QI, V2.set(p[2], p[3], 1)); prods.setMatrixAt(i, M); prods.setColorAt(i, col.set(p[4])); });
  prods.instanceColor.needsUpdate = true; scene.add(prods);

  /* zones: freezer fog (a pane in front of the action, warning lights in front of that) and wet floors */
  const fogMat = new THREE.MeshBasicMaterial({ color: 0xe6f5ff, transparent: true, opacity: .94, depthWrite: false, fog: false }), ice = K.mat(0x9fd8ff, { roughness: .2 });
  for (const z of FOG) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry((z[1] - z[0]) * KF, 11.4), fogMat); pl.userData.z = z; pl.position.set(0, 5.3, 1.8); pl.renderOrder = 5; scene.add(pl); z.pl = pl;
    K.box(.8, 10.4, 1.2, ice, z[0], 5.2, -3, scene); K.box(.8, 10.4, 1.2, ice, z[1], 5.2, -3, scene);
  }
  const lightGeo = new THREE.SphereGeometry(.3, 10, 7), redL = new THREE.MeshBasicMaterial({ color: 0xff2b4a, fog: false }), yelL = new THREE.MeshBasicMaterial({ color: 0xffd400, fog: false });
  function mkLight(mat) { const m = new THREE.Mesh(lightGeo, mat); m.renderOrder = 6; m.visible = false; scene.add(m); return m; }
  function front(m, wx, wy, cx) { m.position.set(cx + (wx - cx) * KF, CY + (wy - CY) * KF, ZF); m.visible = true; }
  const wetMat = new THREE.MeshBasicMaterial({ color: 0x58b8ff, transparent: true, opacity: .4, depthWrite: false }), cone = K.mat(0xffd400), drops = [];
  for (const z of WET) {
    const w = z[1] - z[0];
    for (const y of [.04, 10.9]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, 10), wetMat); pl.rotation.x = y < 1 ? -Math.PI / 2 : Math.PI / 2; pl.position.set(z[0] + w / 2, y, -1); scene.add(pl); }
    for (let x = z[0]; x <= z[1]; x += w / 6) { K.mesh(new THREE.ConeGeometry(.6, 1.5, 4), cone, x, .75, -2.6, scene); K.mesh(new THREE.ConeGeometry(.6, 1.5, 4), cone, x, 10.1, -2.6, scene).rotation.z = Math.PI; }
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(.09, 6, 4), new THREE.MeshBasicMaterial({ color: 0x58b8ff }), 90), ds = [];
    for (let i = 0; i < 90; i++) ds.push([z[0] + vr() * w, vr() * 10, -3 + vr() * 4]);
    scene.add(im); drops.push({ im: im, ds: ds });
  }

  /* hazards: one object each, shown only near the camera */
  const HM = [], tinGeos = {}, tinMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: .4, metalness: .25 }), TC = [0xff8fa3, 0x8fd3a8, 0x8fb8ff, 0xffd36e, 0xc7a6ff];
  function tinsGeo(h) {
    const rows = Math.round(h / .75), parts = [];
    for (let j = 0; j < rows; j++) { const cnt = j < rows / 2 ? 4 : j < rows - 1 ? 3 : 2; for (let k = 0; k < cnt; k++) for (let z = 0; z < 2; z++) parts.push({ g: new THREE.CylinderGeometry(.29, .29, .7, 10), m: K.T((k - (cnt - 1) / 2) * .6 + 1.2, j * .75 + .375, z * .6 - .3), c: TC[(vr() * TC.length) | 0] }); }
    return K.merge(parts);
  }
  const SB = ['#ffe066', '#ff8fa3', '#8fd3ff', '#b9f18c'], edge = K.mat(0xffffff), rodMat = K.mat(0x9aa3b8);
  const signMats = ['SALE!', '$0.99', '2 FOR 1', 'REDUCED'].map(function (s, i) {
    const t = K.tex(128, 96, function (c) { c.fillStyle = SB[i]; c.fillRect(0, 0, 128, 96); c.fillStyle = '#fff'; c.fillRect(7, 7, 114, 82); K.text2d(c, s, 64, 60, s.length > 5 ? 2.3 : 3.2, '#e8384f', { align: 'center' }); });
    const m = K.mat(0xffffff, { map: t }); return [edge, edge, edge, edge, m, m];
  });
  const polY = K.mat(0xffd36e), polD = K.mat(0x4a4458), polB = K.mat(0xc7a6ff), beacon = new THREE.MeshBasicMaterial({ color: 0xff8a1f });
  const sampTex = K.tex(256, 64, function (c) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#2f9e44'; c.fillRect(0, 0, 256, 6); c.fillRect(0, 58, 256, 6); K.text2d(c, 'FREE SAMPLE', 128, 44, 3.3, '#2f9e44', { align: 'center' }); });
  const sampLab = new THREE.MeshBasicMaterial({ map: sampTex }), sampCup = K.mat(0x9be36b, { emissive: 0x4bd12a, emissiveIntensity: .5 }), halo = new THREE.MeshBasicMaterial({ color: 0x9be36b, transparent: true, opacity: .25, depthWrite: false });
  HZ.forEach(function (h) {
    let m; h.fl = null;
    if (h.t === 'tins') { m = new THREE.Group(); m.position.set(h.x - 1.2, 0, 0); const ms = K.mesh(tinGeos[h.h] || (tinGeos[h.h] = tinsGeo(h.h)), tinMat, 0, 0, 0, m); ms.userData.shared = 1; if (inZone(FOG, h.x)) h.fl = [mkLight(redL), mkLight(redL)]; }
    else if (h.t === 'sign') { m = new THREE.Group(); m.position.set(h.x, TOP, 0); K.cyl(.05, .05, h.L, 6, rodMat, 0, -h.L / 2, 0, m); K.mesh(new THREE.BoxGeometry(1.7, 1.25, .12), signMats[h.k], 0, -h.L, 0, m); if (inZone(FOG, h.x)) h.fl = [mkLight(redL)]; }
    else if (h.t === 'pol') {
      m = new THREE.Group(); m.position.set(h.x, 5, 0); K.cyl(.08, .08, 10.4, 6, rodMat, h.x, 5.2, -.9, scene);
      const disc = new THREE.Group(); m.add(disc); K.cyl(1.12, 1.12, .3, 18, polY, 0, 0, 0, disc).rotation.x = Math.PI / 2; K.cyl(.7, .7, .34, 12, polD, 0, 0, .02, disc).rotation.x = Math.PI / 2;
      for (let i = 0; i < 6; i++) K.box(.3, .22, .4, polD, Math.cos(i * 1.047) * 1.02, Math.sin(i * 1.047) * 1.02, 0, disc).rotation.z = i * 1.047;
      K.box(.8, .7, .7, polB, 0, 0, -.5, m); K.mesh(new THREE.SphereGeometry(.2, 8, 6), beacon, 0, 0, .3, m); m.userData.disc = disc; if (inZone(FOG, h.x)) h.fl = [mkLight(redL)];
    } else {
      m = new THREE.Group(); m.position.set(h.x, h.y, 0); K.cyl(.3, .2, .42, 8, sampCup, 0, 0, 0, m); K.cyl(.02, .02, .7, 4, rodMat, .05, .3, 0, m);
      m.add(new THREE.Mesh(new THREE.SphereGeometry(.75, 12, 8), halo)); const lb = new THREE.Mesh(new THREE.PlaneGeometry(2, .5), sampLab); lb.position.set(0, 1.05, .1); m.add(lb);
    }
    m.visible = false; scene.add(m); HM.push(m);
  });
  /* homing coupons, the segway guard and his taser line */
  const coupTex = K.tex(64, 36, function (c) { c.fillStyle = '#ff7eb6'; c.fillRect(0, 0, 64, 36); c.fillStyle = '#fff'; c.fillRect(3, 3, 58, 30); K.text2d(c, '-50%', 32, 26, 2, '#e8384f', { align: 'center' }); });
  const coupM = K.mat(0xffffff, { map: coupTex, emissive: 0xff7eb6, emissiveIntensity: .35 }), coups = [], coupL = [];
  for (let i = 0; i < 4; i++) { const m = K.box(1, .56, .06, coupM, 0, 0, 0, scene); m.visible = false; coups.push(m); coupL.push(mkLight(redL)); }
  const guard = new THREE.Group(), navy = K.mat(0x4a5a9a), gskin = K.mat(0xe9b999, { flatShading: false }); scene.add(guard);
  for (const sz of [-.3, .3]) K.cyl(.32, .32, .12, 12, polD, 0, -.9, sz, guard).rotation.x = Math.PI / 2;
  K.box(.5, .1, .7, rodMat, 0, -.85, 0, guard); K.cyl(.04, .04, 1.2, 6, rodMat, -.2, -.3, 0, guard); K.box(.1, .06, .6, polD, -.2, .3, 0, guard);
  K.box(.55, .9, .5, navy, .1, -.3, 0, guard); K.sph(.26, gskin, .1, .42, 0, guard); K.cyl(.28, .28, .14, 10, navy, .1, .62, 0, guard); K.box(.3, .05, .4, navy, -.12, .58, 0, guard);
  K.box(.7, .12, .12, navy, -.35, 0, .28, guard); K.box(.3, .16, .1, polY, -.8, 0, .28, guard);
  const gpole = K.cyl(.07, .07, 1, 6, rodMat, 0, 0, 0, scene), beamM = new THREE.MeshBasicMaterial({ color: 0xffe066, fog: false }), beam = new THREE.Mesh(new THREE.BoxGeometry(36, .14, .14), beamM); scene.add(beam);
  /* the FINISH banner that isn't, and the real tills with extruded end-of-level words */
  const bT = function (s, bg, fg) { return K.mat(0xffffff, { map: K.tex(512, 112, function (c) { c.fillStyle = bg; c.fillRect(0, 0, 512, 112); for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#222' : '#fff'; c.fillRect(i * 32, 0, 32, 12); c.fillStyle = i % 2 ? '#fff' : '#222'; c.fillRect(i * 32, 100, 32, 12); } K.text2d(c, s, 256, 88, 9, fg, { align: 'center' }); }) }); };
  const banner = K.mesh(new THREE.BoxGeometry(8.4, 1.85, .2), [edge, edge, edge, edge, bT('FINISH', '#fffbe6', '#2f9e44'), bT('NOT YET', '#ffe3e8', '#e8384f')], FAKE, 8.6, -2.4, scene);
  K.cyl(.12, .12, 10, 6, rodMat, FAKE - 4.2, 5, -2.4, scene); K.cyl(.12, .12, 10, 6, rodMat, FAKE + 4.2, 5, -2.4, scene);
  const endTxt = K.text3d('FINISH', { size: .26, depth: .7, face: 0xffe066, side: 0xff7a59 }); endTxt.position.set(LEN + 7, 5.6, -1.5); scene.add(endTxt);
  for (let i = 0; i < 3; i++) { K.box(2.6, 1.3, 1.2, K.mat(0xbcd9ff), LEN + 3 + i * 5, .65, -3.4, scene); K.box(.9, .7, .5, polD, LEN + 3 + i * 5, 1.65, -3.4, scene); }
  K.box(.5, 10.4, .5, K.mat(0x9be36b), LEN, 5.2, -2.4, scene);
  const nana = hero(); scene.add(nana); const nanaL = mkLight(yelL);
  let vt = 0, pTk = -1, pFin = false, pFire = false, gvx = 30, gvy = 1, banR = 0;

  L.scene = scene; L.camera = cam;
  L.reset = function () { L.S = newState(); pTk = -1; pFin = false; gvx = 30; banR = 0; };
  L.step = function (inp) { step(L.S, !!inp.hold, true); };
  L.progress = function () { return Math.min(1, L.S.x / LEN); };
  L.makeBot = function (kind, round, Q) { return makeBot(L, kind, round, Q); };
  L.warp = function (p) { const S = L.S; S.x = p * LEN; S.fin = S.x >= FAKE; S.y = 5; while (S.ei < EV.length && EV[S.ei].x < S.x) S.ei++; };
  L.causeText = function () { return { tins: 'HIT A TIN PYRAMID', sign: 'HIT A PRICE SIGN', pol: 'HIT THE FLOOR POLISHER', coupon: 'HIT BY A COUPON', taser: 'HIT BY THE TASER' }[L.S.cause] || ''; };
  L.tip = function () {
    const S = L.S; if (!S.fin && FAKE - S.x < 34 && FAKE - S.x > -2) return 'TRICK: THAT FINISH IS FAKE. KEEP FLYING, IT GETS 20% FASTER';
    for (let i = S.hi; i < HZ.length && HZ[i].x < S.x + 30; i++) if (HZ[i].t === 'sample' && i > S.tk) return 'TRICK: FREE SAMPLE INVERTS THRUST FOR 5 SECONDS. DODGE IT';
    if (!inZone(WET, S.x) && inZone(WET, S.x + 30)) return 'TRICK: WET FLOOR AHEAD. GRAVITY REVERSES UNTIL IT ENDS';
    if (!inZone(FOG, S.x) && inZone(FOG, S.x + 30)) return 'FREEZER FOG AHEAD: ONLY THE RED WARNING LIGHTS SHOW';
    return '';
  };

  L.sync = function (dt) {
    const S = L.S, t = S.t, cx = S.x + 6; vt += dt;
    cam.position.x = cx; sun.position.set(cx - 8, 22, 16); sun.target.position.set(cx, 0, 0); sun.target.updateMatrixWorld();
    nana.position.set(S.x, S.y, 0); nana.rotation.z = S.vy * .028; nana.rotation.x = S.inv > 0 ? Math.sin(vt * 14) * .25 : 0;
    nana.userData.bag.rotation.z = Math.sin(vt * 9) * .5;
    const flip = (S.inv > 0) !== inZone(WET, S.x), burn = G.state === 'play' && (S.hold !== flip);
    for (const f of nana.userData.flames) { const k = burn ? 1 + Math.sin(vt * 50) * .25 : .25; f.scale.set(k, k, k); f.position.x = -.65 - .35 * k; }
    if (G.state === 'play') G.hum(S.hold ? .16 : .03);
    for (let i = 0; i < HZ.length; i++) {
      const h = HZ[i], m = HM[i], on = Math.abs(h.x - cx) < 23 && !(h.t === 'sample' && i <= S.tk); m.visible = on;
      if (!on) { if (h.fl) for (const l of h.fl) l.visible = false; continue; }
      const pulse = 1 + Math.sin(vt * 12) * .25;
      if (h.t === 'tins') {
        const th = topple(h, S.x), d = h.x - S.x; m.rotation.z = th + (th === 0 && d < 21 ? Math.sin(vt * 34) * .035 : 0);
        if (h.fl) { const c = Math.cos(th), s = Math.sin(th), px = h.x - 1.2; front(h.fl[0], px + 1.2 * c - h.h * s, 1.2 * s + h.h * c, cx); front(h.fl[1], px + .2 * c - h.h * .5 * s, .2 * s + h.h * .5 * c, cx); h.fl[0].scale.setScalar(pulse); h.fl[1].scale.setScalar(pulse); }
      } else if (h.t === 'sign') {
        const a = h.A * Math.sin(h.w * t + h.ph); m.rotation.z = a; if (h.fl) { front(h.fl[0], h.x + h.L * Math.sin(a), TOP - h.L * Math.cos(a), cx); h.fl[0].scale.setScalar(pulse * 1.4); }
      } else if (h.t === 'pol') {
        const cy = h.c + h.a * Math.sin(h.w * t + h.ph); m.position.y = cy; m.userData.disc.rotation.z = vt * 9; if (h.fl) { front(h.fl[0], h.x, cy, cx); h.fl[0].scale.setScalar(pulse * 2.2); }
      } else { m.rotation.y = Math.sin(vt * 2) * .3; m.position.y = h.y + Math.sin(vt * 3) * .12; }
    }
    const inFog = inZone(FOG, S.x);
    for (const z of FOG) z.pl.position.x = cx + ((z[0] + z[1]) / 2 - cx) * KF;
    if (inFog) { front(nanaL, S.x, S.y, cx); } else nanaL.visible = false;
    for (let i = 0; i < 4; i++) {
      const c = S.c[i], m = coups[i]; m.visible = !!c && c.w <= 0; coupL[i].visible = false;
      if (m.visible) { m.position.set(S.x + c.x, c.y, 0); m.rotation.x = vt * 7; m.rotation.z = Math.sin(vt * 5) * .3; if (inZone(FOG, S.x + c.x)) front(coupL[i], S.x + c.x, c.y, cx); }
    }
    const g = S.g; gvx += ((g ? 15 : 30) - gvx) * Math.min(1, dt * 5); if (g) gvy += (g.ly - gvy) * Math.min(1, dt * 9);
    guard.position.set(S.x + gvx, gvy, 0); gpole.position.set(S.x + gvx, (gvy - .9) / 2, 0); gpole.scale.y = Math.max(.01, gvy - .9);
    let fire = false; beam.visible = false;
    if (g) { const ph = g.t % 1.8; if (ph >= .6 && ph < 1.75) { fire = ph >= 1.4; beam.visible = fire || (vt * 14 | 0) % 2 === 0; beam.position.set(S.x + gvx - 18.8, g.ly, .28); beam.scale.y = fire ? 3.4 : .5; beamM.color.set(fire ? 0xff3b30 : 0xffb800); } }
    if (fire && !pFire) { G.noise(.3, .3, 2600); G.tone(1800, .3, 'sawtooth', .1, 300); } pFire = fire;
    if (S.tk !== pTk) { if (S.tk > pTk) { G.tone(200, .5, 'sawtooth', .16, 60); } pTk = S.tk; }
    if (S.fin !== pFin) { if (S.fin) { G.tone(400, .6, 'sawtooth', .2, 90); G.noise(.4, .2, 500); } pFin = S.fin; }
    banR += ((S.fin ? Math.PI : 0) - banR) * Math.min(1, dt * 9); banner.rotation.y = banR;
    endTxt.rotation.x = Math.sin(vt * 2) * .12; endTxt.scale.setScalar(S.won ? 1.5 + Math.sin(vt * 6) * .08 : 1);
    drops.forEach(function (dz) { dz.ds.forEach(function (d, i) { M.makeTranslation(d[0], (d[1] + vt * 3.5) % 10.6, d[2]); dz.im.setMatrixAt(i, M); }); dz.im.instanceMatrix.needsUpdate = true; });
  };

  /* HUD skin: till-receipt panels, progress bar with the (lying) FINISH flag, RAGE gauge, warnings, speech bubbles */
  function sy(wy) { return 360 - (wy - CY) * PPU; }
  function tx(s, x, y, px, colr, al) { return K.text2d(ctx2, s, x, y, px, colr, { align: al || 'center' }); }
  let ctx2 = null;
  function tag(s, y, bg, fg) { const w = K.textW(s, 3) + 40; ctx2.fillStyle = bg; ctx2.fillRect(640 - w / 2, y - 34, w, 46); tx(s, 640, y, 3, fg); }
  L.hud = function (ctx) {
    ctx2 = ctx; const S = L.S, p = Math.min(1, S.x / LEN);
    ctx.fillStyle = 'rgba(255,255,255,.93)'; ctx.fillRect(16, 12, 318, 52); ctx.fillStyle = '#ff8fa3'; ctx.fillRect(16, 60, 318, 4); tx('1 PENSION DAY', 28, 50, 3.3, '#e8384f', 'left');
    ctx.fillStyle = 'rgba(255,255,255,.93)'; ctx.fillRect(388, 12, 504, 52); ctx.fillStyle = '#d9c7f5'; ctx.fillRect(400, 30, 480, 18); ctx.fillStyle = '#ff8fa3'; ctx.fillRect(400, 30, 480 * p, 18);
    ctx.fillStyle = S.fin ? '#e8384f' : '#2f9e44'; ctx.fillRect(400 + 480 * .8 - 2, 22, 4, 34); K.text2d(ctx, S.fin ? 'NOT YET' : 'FINISH', 400 + 480 * .8 - 6, 28, 1.6, S.fin ? '#e8384f' : '#2f9e44', { align: 'right', plain: true });
    ctx.fillStyle = '#4a4458'; ctx.fillRect(400 + 480 * p - 3, 24, 6, 30);
    const rage = clamp((speedAt(S.x, S.fin) - 9) / 7.8, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,.93)'; ctx.fillRect(946, 12, 318, 52); tx('SPEED', 958, 50, 3.3, '#e8384f', 'left'); ctx.fillStyle = '#d9c7f5'; ctx.fillRect(1066, 28, 186, 22); ctx.fillStyle = rage > .8 ? '#e8384f' : '#ff9f43'; ctx.fillRect(1066, 28, 186 * (.12 + .88 * rage), 22);
    if (G.state !== 'play') return;
    const wet = inZone(WET, S.x), inv = S.inv > 0;
    if (wet && inv) tag('THRUST NORMAL ' + S.inv.toFixed(1), 124, '#7048e8', '#ffffff');
    else if (inv) tag('THRUST INVERTED ' + S.inv.toFixed(1), 124, '#2f9e44', '#ffffff');
    else if (wet) tag('GRAVITY REVERSED', 124, '#1c7ed6', '#ffffff');
    else if (inZone(WET, S.x + 22)) { if ((vt * 6 | 0) % 2) tag('WET FLOOR AHEAD', 124, '#ffd400', '#3a2a3a'); }
    else if (!inZone(FOG, S.x) && inZone(FOG, S.x + 20)) tag('FOG: WATCH THE RED LIGHTS', 124, '#9fd8ff', '#1d1424');
    for (const c of S.c) if (c.w > 0 && (vt * 10 | 0) % 2) { const y = sy(c.y); ctx.fillStyle = '#e8384f'; ctx.fillRect(1196, y - 30, 70, 60); tx('!', 1231, y + 21, 6, '#ffffff'); }
    if (S.g && S.g.t < 1.2 && (vt * 8 | 0) % 2) tx('GUARD', 1250, 620, 4, '#ffd400', 'right');
  };
  return L;
}

LEVELS[0] = {
  name: 'PENSION DAY', color: '#ff8fa3', create: create, hero: hero,
  controls: ['HOLD SPACE: CLIMB', 'LET GO: DROP', 'P OR ESC: PAUSE'],
  rules: ['TOUCH ANYTHING AND YOU DIE', 'EVERY HAZARD WARNS YOU FIRST', 'NOT EVERY SIGN TELLS THE TRUTH'],
  music: { bpm: 132, bass: [36, 0, 0, 43, 0, 0, 36, 0, 41, 0, 0, 48, 0, 0, 41, 0, 38, 0, 0, 45, 0, 0, 38, 0, 43, 0, 0, 50, 0, 43, 47, 0], lead: [72, 0, 76, 0, 79, 0, 76, 72, 0, 77, 0, 81, 0, 77, 0, 0, 74, 0, 77, 0, 81, 0, 77, 74, 0, 79, 0, 83, 0, 86, 83, 0] }
};
})();
