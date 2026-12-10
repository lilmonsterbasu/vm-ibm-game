/* Level 1: PENSION DAY. Side-scrolling hold-to-fly through a fluorescent pastel supermarket.
   The simulation (step) is pure and cloneable so the autopilot can look ahead; everything visual lives in sync(). */
(function () {
'use strict';
const LEN = 1500, R = .5, TOP = 10, ACC = 26, VMAX = 11.5, FAKE = .8 * LEN, DT = 1 / 60, HOR = 96, DEF_LAPSE = .0012;
const clamp = K.clamp;
const FOG = [[.33 * LEN, .405 * LEN], [.69 * LEN, .755 * LEN]], WET = [[.5 * LEN, .57 * LEN], [.86 * LEN, .915 * LEN]];
const HZ = [], EV = [], BAR = [], TILLS = [.29 * LEN, .63 * LEN], GOAL = 12, MAXL = 8, WUP = .07, WDN = .045;
function inZone(Z, x) { return (x >= Z[0][0] && x < Z[0][1]) || (x >= Z[1][0] && x < Z[1][1]); }
function speedAt(x, fin) { return (9 + 5 * x / LEN) * (fin ? 1.2 : 1); }

/* ---------- layout: fixed seed, so every run is identical ---------- */
(function layout() {
  const r = K.rng(1001), GU = [.43 * LEN, .775 * LEN, .93 * LEN], SA = [.2 * LEN, .63 * LEN, .885 * LEN];
  let x = 70, last = '', wc = 0, si = 0;
  for (const gx of GU) EV.push({ t: 'guard', x: gx, n: 3 });
  while (x < LEN - 45) {
    const p = x / LEN;
    if (TILLS.some(function (t) { return x > t - 11 && x < t + 9; })) { x += 4; continue; }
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
  /* bargains: in the gaps between hazards, at heights that pull Nana off her easy line */
  const rb = K.rng(2002);
  for (let i = 1; i < HZ.length; i++) {
    const a = HZ[i - 1], b = HZ[i], mx = (a.x + b.x) / 2;
    if (b.x - a.x < 9 || mx < 30 || mx > LEN - 20 || Math.abs(mx - FAKE) < 7 || TILLS.some(function (t) { return Math.abs(mx - t) < 10; })) continue;
    if (rb() < .45) BAR.push({ x: mx, y: 1.2 + rb() * 7.6 });
  }
})();

/* ---------- pure simulation ---------- */
function newState() { return { x: 0, y: R, vy: 0, t: 0, inv: 0, hp: 3, hurt: 0, load: 0, banked: 0, bi: 0, drop: 0, got: null, hi: 0, ei: 0, tk: -1, fin: false, dead: false, won: false, cause: '', hold: false, c: [], g: null }; }
function clone(S) { const o = Object.assign({}, S); o.got = S.got ? S.got.slice() : null; o.c = S.c.map(function (c) { return { x: c.x, y: c.y, w: c.w }; }); o.g = S.g ? Object.assign({}, S.g) : null; return o; }
/* three hearts: a hit costs one and gives a moment of blinking safety */
function kill(S, c) { if (S.dead || S.hurt > 0) return; S.hp--; S.cause = c; S.drop += S.load; S.load = 0; if (S.hp <= 0) S.dead = true; else S.hurt = 1.6; }
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; let t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy); t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = ax + dx * t - px, qy = ay + dy * t - py; return Math.sqrt(qx * qx + qy * qy); }
function cr(px, py, x0, x1, y0, y1) { const ex = px - (px < x0 ? x0 : px > x1 ? x1 : px), ey = py - (py < y0 ? y0 : py > y1 ? y1 : py); return ex * ex + ey * ey < R * R; }
function topple(h, sx) { return clamp((7.5 - (h.x - sx)) / 5, 0, 1) * 1.35; }
/* tr = whether the tricks are real (the naive bot plans with tr = false) */
function step(S, hold, tr) {
  const v = speedAt(S.x, S.fin); S.x += v * DT; S.t += DT; S.hold = hold;
  if (!S.fin && S.x >= FAKE) S.fin = true;
  const flip = tr && ((S.inv > 0) !== inZone(WET, S.x));
  const ld = tr ? S.load : 0, up = ACC * (1 - WUP * ld), dn = ACC * (1 + WDN * ld);
  S.vy = clamp(S.vy + ((hold !== flip) ? up : -dn) * DT, -VMAX, VMAX); S.y += S.vy * DT;
  if (S.y < R) { S.y = R; if (S.vy < 0) S.vy = 0; } else if (S.y > TOP - R) { S.y = TOP - R; if (S.vy > 0) S.vy = 0; }
  if (S.inv > 0) S.inv -= DT;
  if (S.hurt > 0) S.hurt -= DT;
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
  if (!S.got) S.got = new Array(BAR.length).fill(0);
  while (S.bi < BAR.length && BAR[S.bi].x < S.x - 2) S.bi++;
  for (let i = S.bi; i < BAR.length && BAR[i].x < S.x + 2; i++) { const b = BAR[i]; if (!S.got[i] && S.load < MAXL && Math.abs(b.x - S.x) < .95 && Math.abs(b.y - S.y) < 1) { S.got[i] = 1; S.load++; } }
  for (const tx of TILLS) if (S.load > 0 && Math.abs(S.x - tx) < 2.2 && S.y < 2.4) { S.banked += S.load; S.load = 0; }
  if (S.x >= LEN && !S.dead) { S.banked += S.load; S.load = 0; if (S.banked >= GOAL) S.won = true; else { S.dead = true; S.hp = 0; S.cause = 'quota'; } }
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
        f -= (s.hp - q.hp) * 70;
        f += ((q.banked + q.load) - (s.banked + s.load)) * 26 + (q.banked - s.banked) * 10;
        const cost = Math.abs(Y - target) * .3 + Math.abs(Y - 5) * .1;
        if (f > best || (f === best && cost < bc)) { best = f; bt = Y; bc = cost; }
      }
      target = bt;
    }
    hold = pd(s, target); return { hold: hold };
  };
}

/* ---------- the hero: Nana Doris (the shared model) riding a firework-powered chrome trolley ---------- */
function hero() {
  const g = new THREE.Group(), chrome = K.mat(0xe4e9f2, { metalness: .85, roughness: .22 }), red = K.mat(0xff4a5e, { roughness: .35 }), dark = K.mat(0x2a2333), grey = K.mat(0x5a6273);
  const wp = [], wire = function (w, h, d, x, y, z) { wp.push({ g: new THREE.BoxGeometry(w, h, d), m: K.T(x, y, z), c: 0xe4e9f2 }); };
  /* wire basket: rails top and bottom, vertical wires on every side, a mesh floor */
  for (const z of [-.4, .4]) { wire(1.34, .035, .035, 0, .25, z); wire(1.3, .035, .035, 0, -.24, z); for (let x = -.63; x <= .64; x += .105) wire(.022, .5, .022, x, 0, z); }
  for (const x of [-.66, .66]) { wire(.035, .035, .82, x, .25, 0); for (let z = -.36; z <= .37; z += .12) wire(.022, .5, .022, x, 0, z); }
  for (let z = -.36; z <= .37; z += .12) wire(1.3, .02, .02, 0, -.24, z);
  wire(1.32, .02, .02, 0, .06, .4); wire(1.32, .02, .02, 0, .06, -.4);
  K.mesh(K.merge(wp), K.mat(0xffffff, { vertexColors: true, metalness: .85, roughness: .22 }), 0, 0, 0, g);
  /* handle with a red grip, the frame and four castor wheels */
  K.box(.08, .08, .96, red, -.86, .42, 0, g); for (const z of [-.42, .42]) { const a = K.box(.3, .035, .035, chrome, -.74, .34, z, g); a.rotation.z = -.5; }
  for (const z of [-.3, .3]) { K.box(1.25, .04, .04, chrome, -.05, -.42, z, g); }
  for (const sx of [-.5, .48]) for (const sz of [-.3, .3]) { K.box(.04, .14, .04, chrome, sx, -.47, sz, g); const wh = K.cyl(.09, .09, .06, 10, dark, sx, -.55, sz, g); wh.rotation.x = Math.PI / 2; K.cyl(.035, .035, .07, 6, grey, sx, -.55, sz, g).rotation.x = Math.PI / 2; }
  K.box(.28, .02, .76, red, .3, .26, 0, g);
  /* firework rockets strapped on both sides, striped, with cone tips and flames */
  const flames = [], fm = new THREE.MeshBasicMaterial({ color: 0xffb347 }), fm2 = new THREE.MeshBasicMaterial({ color: 0xfff2a8 }), stripe = K.mat(0xffffff, { roughness: .4 });
  for (const sz of [-.54, .54]) {
    for (let i = 0; i < 4; i++) K.cyl(.1, .1, .17, 10, i % 2 ? stripe : red, -.45 + i * .17, -.02, sz, g).rotation.z = Math.PI / 2;
    K.mesh(new THREE.ConeGeometry(.1, .24, 10), K.mat(0xffc62e, { metalness: .5, roughness: .3 }), .33, -.02, sz, g).rotation.z = -Math.PI / 2;
    K.box(.04, .2, .04, K.mat(0xc9a36a), -.1, -.02, sz * .9, g);
    const f = K.mesh(new THREE.ConeGeometry(.12, .7, 8), fm, -1, -.02, sz, g); f.rotation.z = Math.PI / 2; f.castShadow = false;
    const f2 = K.mesh(new THREE.ConeGeometry(.06, .4, 6), fm2, .1, 0, 0, f); f2.castShadow = false; flames.push(f);
  }
  /* Nana sits in the basket */
  const nana = K.granny(); nana.scale.setScalar(.56); nana.position.set(-.12, -.32, 0); nana.rotation.y = -.45; g.add(nana); K.pose(nana, 'sit');
  nana.userData.arms[0].rotation.z = 2.2; nana.userData.arms[1].rotation.z = .7;
  /* bargains she is carrying pile up in the front of the basket */
  const loot = [], LC = [0xffc62e, 0xff4f6d, 0x33d1b5, 0x4fb3ff, 0xa373e0, 0xff9a4d, 0x58c26a, 0xff6f91];
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Group(), w = .22 + (i % 3) * .05; b.position.set(.38 - (i % 2) * .2 - (i > 5 ? .45 : 0), -.12 + Math.floor(i / 2) % 3 * .16, (i % 2 ? .15 : -.15) + (i > 3 ? .06 : 0)); b.rotation.y = i * .7;
    K.box(w, .18, .2, K.mat(LC[i], { roughness: .5 }), 0, 0, 0, b); K.box(w * .5, .06, .21, K.mat(0xffffff), 0, .02, 0, b); K.box(.08, .08, .01, K.mat(0xffe14a, { emissive: 0xffc62e, emissiveIntensity: .4 }), 0, .03, .106, b);
    b.visible = false; g.add(b); loot.push(b);
  }
  g.userData = { flames: flames, bag: nana.userData.bag, nana: nana, loot: loot };
  return g;
}

/* a shopper: body parts with shared vertex-painted geometry, so a crowd costs little */
const SHOP = (function () {
  const shirts = [0x4fb3ff, 0xff6f91, 0x58c26a, 0xffc62e, 0xa373e0, 0xff9a4d, 0x33d1b5, 0xe8434f], skins = [0xf6cda3, 0xd9a27a, 0x9c6a48, 0xf2c19a, 0x7a4e33], hairs = [0x2a1d18, 0x6b4226, 0xd9b26a, 0x8a8a8a, 0x1a1a1a];
  let cache = null;
  function geos() {
    if (cache) return cache; const A = K.art, r = K.rng(5150); cache = [];
    for (let v = 0; v < 8; v++) {
      const sh = shirts[v], sk = skins[v % 5], hr = hairs[(v * 3) % 5], pant = v % 3 ? 0x2f4a7a : 0x4a4458, staff = v === 7;
      const torso = A.paint(A.jit(new THREE.CylinderGeometry(.2, .24, .62, 7, 2), .02, r), staff ? function (x, y, z) { return z > .1 && y > -.1 ? 0x1f5fd0 : 0x2a6fe0; } : sh, .07, r); torso.translate(0, 1.18, 0);
      const head = A.paint(new THREE.IcosahedronGeometry(.15, 1), function (x, y) { return y > .04 ? hr : sk; }, .06, r); head.translate(.02, 1.66, 0);
      const neck = A.paint(new THREE.CylinderGeometry(.06, .07, .1, 6), sk, .04, r); neck.translate(0, 1.52, 0);
      const hips = A.paint(new THREE.CylinderGeometry(.21, .2, .16, 7), pant, .05, r); hips.translate(0, .84, 0);
      const leg = A.paint(new THREE.BoxGeometry(.13, .78, .14, 1, 3, 1), function (x, y) { return y < -.34 ? 0x2a2333 : pant; }, .06, r); leg.translate(0, -.39, 0);
      const arm = A.paint(new THREE.BoxGeometry(.1, .56, .11, 1, 2, 1), function (x, y) { return y < -.22 ? sk : staff ? 0x2a6fe0 : sh; }, .06, r); arm.translate(0, -.28, 0);
      cache.push({ parts: [torso, head, neck, hips], leg: leg, arm: arm });
    }
    return cache;
  }
  return function (v, withCart) {
    const G = geos()[v % 8], g = new THREE.Group(), A = K.art;
    for (const p of G.parts) A.m(p, 0, 0, 0, g);
    const legs = [], arms = [];
    for (const z of [-.1, .1]) { const l = A.m(G.leg, 0, .8, z, g); legs.push(l); const a = A.m(G.arm, .02, 1.44, z * 2.6, g); arms.push(a); }
    if (withCart) {
      const c = new THREE.Group(); c.position.set(.95, 0, 0); g.add(c); const ch = K.mat(0xd9e0ea, { metalness: .7, roughness: .3 }), rd = K.mat(0xe8434f);
      K.box(.9, .5, .6, K.mat(0xd9e0ea, { metalness: .6, roughness: .3, transparent: true, opacity: .55 }), 0, .75, 0, c); K.box(.06, .06, .64, rd, -.5, 1.05, 0, c);
      for (const sx of [-.35, .35]) for (const sz of [-.25, .25]) K.cyl(.06, .06, .04, 8, K.mat(0x2a2333), sx, .08, sz, c).rotation.x = Math.PI / 2;
      K.box(.04, .45, .04, ch, -.35, .3, 0, c); K.box(.04, .45, .04, ch, .35, .3, 0, c);
      for (let i = 0; i < 3; i++) K.box(.22, .2, .18, K.mat(shirts[(v + i * 3) % 8]), -.2 + i * .2, 1.02, (i - 1) * .1, c);
    }
    g.userData = { legs: legs, arms: arms, cart: withCart };
    return g;
  };
})();

/* ---------- the level ---------- */
function create(G) {
  const FOV = 30, TH = Math.tan(FOV / 2 * Math.PI / 180), CY = 5.1, D = 6.3 / TH;
  const L = { len: LEN, S: newState() }, scene = new THREE.Scene(), PPU = 720 / (2 * D * TH), ZF = 2.4, KF = (D - ZF) / D;
  const HAZE = 0xe6edf5;
  scene.background = new THREE.Color(HAZE); scene.fog = new THREE.Fog(HAZE, 60, 175);
  const cam = new THREE.PerspectiveCamera(FOV, 16 / 9, 1, 300); cam.position.set(6, CY, D); cam.lookAt(6, CY, 0);
  scene.environment = DW.K.env();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cbb8, 1.25));
  const sun = new THREE.DirectionalLight(0xfff8ee, 2.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3;
  const sc = sun.shadow.camera; sc.left = -20; sc.right = 30; sc.top = 18; sc.bottom = -10; sc.near = 1; sc.far = 90; sun.shadow.bias = -.0015; scene.add(sun, sun.target);
  const vr = K.rng(42), XL = -60, XR = LEN + 90, XW = XR - XL, XC = (XL + XR) / 2, M = new THREE.Matrix4(), A = K.art;

  /* ---------- the superstore, Dead Weight style: every facet its own tone, built in 48 m chunks around Nana ----------
     z = 0 is Nana's lane. Behind it: a walkway, then the main run of pallet racking (blue uprights, orange beams) with
     retail shelves at the bottom and shrink-wrapped pallets above. Every chunk ends in a cross-aisle that looks deep into
     the store: more racking rows, end-cap displays, shoppers, a forklift, and the back wall. Above it all: a high roof
     with trusses, light strips, ducts and hanging banners. */
  const SEG = 48, ar = K.rng(7), BLUE = 0x1d5fd0, ORANGE = 0xff7a1a, RZ = -9, RD = 1.5, BAY = 2.8, ROOF = 15.5;
  const DEPTS = [
    { name: 'GROCERY', lip: 0x2f9e44, kind: 'boxes' },
    { name: 'BAKERY', lip: 0xd96a1f, kind: 'bread' },
    { name: 'DRINKS', lip: 0x1f6fc9, kind: 'bottles' },
    { name: 'SNACKS', lip: 0xd9304f, kind: 'snacks' },
    { name: 'DAIRY', lip: 0x2f9fd0, kind: 'dairy' },
    { name: 'TINS', lip: 0xe0a10c, kind: 'cans' },
    { name: 'PRODUCE', lip: 0x2f9e44, kind: 'fruit' }
  ];
  const FROZEN = { name: 'FROZEN', lip: 0x4fb3ff, kind: 'freezer' };
  const deptAt = function (x) { if (inZone(FOG, x)) return FROZEN; const i = Math.floor((x - XL) / SEG); return DEPTS[((i % DEPTS.length) + DEPTS.length) % DEPTS.length]; };

  /* product templates: painted once, stamped thousands of times */
  const VIV = [0xff4f6d, 0xff9a4d, 0xffc62e, 0x33d1b5, 0x4fb3ff, 0xa373e0, 0xff6f91, 0x58c26a, 0xffffff];
  const T = { cans: [], bottles: [], boxes: [], snacks: [], dairy: [], bread: [], fruit: [] };
  for (let i = 0; i < 6; i++) {
    const a = VIV[i], b = VIV[(i + 3) % VIV.length];
    T.cans.push(A.tpl(new THREE.CylinderGeometry(.2, .2, .52, 8, 3, true), function (x, y) { return y > .22 || y < -.22 ? 0xdfe5ee : Math.abs(y) < .08 ? 0xffffff : a; }, .05, ar));
    T.bottles.push(A.tpl(new THREE.LatheGeometry([[.17, 0], [.17, .48], [.1, .62], [.065, .7], [.065, .84], [0, .84]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 6), function (x, y) { return y > .72 ? b : y > .2 && y < .42 ? 0xffffff : a; }, .05, ar));
    T.boxes.push(A.tpl(new THREE.BoxGeometry(.5, .78, .3, 1, 4, 1), function (x, y, z) { return z > .14 ? (y > .14 && y < .3 ? 0xffffff : y < -.25 ? b : a) : A.mix(a, 0x000000, .15); }, .05, ar));
    T.snacks.push(A.tpl(A.jit(new THREE.BoxGeometry(.48, .62, .22, 2, 3, 1), .035, ar), function (x, y, z) { return y > .24 ? 0xdfe5ee : z > .05 && Math.abs(y) < .1 ? b : a; }, .06, ar));
    T.dairy.push(i % 2 ? A.tpl(new THREE.CylinderGeometry(.16, .18, .42, 7, 2, true), function (x, y) { return y > .17 ? b : 0xfff8ec; }, .04, ar)
      : A.tpl(new THREE.BoxGeometry(.3, .6, .3, 1, 3, 1), function (x, y, z) { return y > .2 ? b : z > .14 && y > -.12 && y < .08 ? a : 0xffffff; }, .04, ar));
    T.bread.push(i % 3 === 0 ? A.tpl(A.jit(new THREE.CapsuleGeometry(.17, .45, 1, 5).rotateZ(Math.PI / 2), .03, ar), function (x, y) { return y > .08 ? 0xc9782f : 0xe9a95a; }, .07, ar)
      : i % 3 === 1 ? A.tpl(new THREE.CylinderGeometry(.27, .27, .32, 8, 2), function (x, y) { return y > .1 ? 0xffffff : y > -.02 ? a : 0xfff0d6; }, .05, ar)
      : A.tpl(new THREE.TorusGeometry(.17, .08, 4, 8).rotateX(Math.PI / 2), function (x, y) { return y > .02 ? a : 0xe9a95a; }, .06, ar));
  }
  for (const hex of [0xff8a1f, 0xff3b4f, 0xffe14a, 0x7fd34a, 0xff5a3c, 0xb5e04a]) T.fruit.push(A.tpl(new THREE.IcosahedronGeometry(.17, 0), hex, .08, ar));
  const crateG = A.tpl(new THREE.BoxGeometry(1.2, .4, .9, 3, 1, 1), function (x, y) { return Math.abs(y) < .1 ? 0xc98d55 : 0xb87a43; }, .08, ar);
  const KINDS = { cans: [.44, T.cans], bottles: [.38, T.bottles], boxes: [.54, T.boxes], snacks: [.5, T.snacks], dairy: [.36, T.dairy], bread: [.62, T.bread] };
  const SH = [.12, 1.08, 2.04], PS = 1.2;

  /* racking parts and pallet loads, all templates */
  const upTall = A.tpl(new THREE.BoxGeometry(.16, 10.6, .16), function (x, y) { return y > 10.3 ? 0xffc62e : BLUE; }, .05, ar);
  const beamG = A.tpl(new THREE.BoxGeometry(BAY, .24, .12), ORANGE, .05, ar);
  const braceG = A.tpl(new THREE.BoxGeometry(.06, .06, RD), BLUE, .05, ar);
  const deckG = A.tpl(new THREE.BoxGeometry(BAY - .1, .05, RD), 0x8a93a3, .04, ar);
  const palletG = A.tpl(new THREE.BoxGeometry(1.2, .14, 1.1, 5, 1, 1), function (x, y) { return y > 0 || Math.abs(x) % .4 < .2 ? 0xd2a46a : 0x9a6f3f; }, .1, ar);
  const LOADS = [], LOADS_LO = [], cartonCols = [0xc99a5b, 0xbf8f52, 0xd4a868];
  /* pallet loads: brown cartons, printed cartons, water packs, big appliance boxes */
  (function () {
    for (let v = 0; v < 6; v++) {
      const parts = [], pc = VIV[v], r = K.rng(300 + v);
      if (v < 2) { for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 2; k++) { parts.push({ g: new THREE.BoxGeometry(.56, .5, .52), m: K.T(-.29 + i * .58, .39 + j * .52, -.27 + k * .54, 0, (r() - .5) * .08, 0), c: cartonCols[(i + j + k) % 3] }); parts.push({ g: new THREE.BoxGeometry(.57, .06, .1), m: K.T(-.29 + i * .58, .64 + j * .52, -.27 + k * .54), c: 0xe9d6a8 }); } }
      else if (v < 4) { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { parts.push({ g: new THREE.BoxGeometry(.37, .5, 1), m: K.T(-.39 + i * .39, .39 + j * .52, 0), c: j % 2 ? pc : VIV[(v + 4) % 8] }); parts.push({ g: new THREE.BoxGeometry(.2, .14, .02), m: K.T(-.39 + i * .39, .42 + j * .52, .51), c: 0xffffff }); } }
      else if (v === 4) { for (let j = 0; j < 3; j++) parts.push({ g: new THREE.BoxGeometry(1.12, .46, 1.02, 4, 1, 1), m: K.T(0, .37 + j * .48, 0), c: j === 2 ? 0x2f6fd0 : 0x8fd3ff }); }
      else { parts.push({ g: new THREE.BoxGeometry(1.1, 1.5, 1), m: K.T(0, .9, 0), c: 0xf2efe8 }); parts.push({ g: new THREE.BoxGeometry(.8, .7, .02), m: K.T(0, 1, .51), c: pc }); parts.push({ g: new THREE.BoxGeometry(1.12, .12, 1.02), m: K.T(0, 1.55, 0), c: 0x2a2333 }); }
      parts.push({ g: new THREE.BoxGeometry(1.2, .14, 1.1, 4, 1, 1), m: K.T(0, .07, 0), c: 0xc99a5b });
      const geo = K.merge(parts), c = geo.attributes.color.array;
      for (let i = 0; i < c.length; i += 9) { const k = 1 + (r() - .5) * .16; for (let j = 0; j < 9; j++) c[i + j] = Math.min(1, c[i + j] * k); }
      LOADS[v] = geo;
    }
    for (let v = 0; v < 6; v++) { const pc = VIV[v], r = K.rng(400 + v), cc = cartonCols[v % 3];
      const g = A.tpl(new THREE.BoxGeometry(1.15, 1.7, 1.05, 2, 3, 1), function (x, y, z) { return y < .14 ? 0xc99a5b : v === 4 ? (y % .5 < .1 ? 0x2f6fd0 : 0x8fd3ff) : v > 1 && v < 4 ? (z > .5 && y % .55 < .2 ? 0xffffff : pc) : v === 5 ? (y > 1.5 ? 0x2a2333 : 0xf2efe8) : cc; }, .08, r);
      LOADS_LO.push(g); }
  })();
  const ctr = function (geo, hex, vary) { return A.paint(geo, hex, vary, ar); };
  const lipGs = {}, lipG = function (hex) { return lipGs[hex] || (lipGs[hex] = ctr(new THREE.BoxGeometry(BAY, .16, .05), hex, .05)); };
  const diagA = ctr(new THREE.BoxGeometry(.1, 1.9, .1).rotateX(.9), 0x9aa3b2, .04), diagB = ctr(new THREE.BoxGeometry(.1, 1.9, .1).rotateX(-.9), 0x9aa3b2, .04);
  const chordG = ctr(new THREE.BoxGeometry(.25, .25, 64), 0x8892a2, .04), chordG2 = ctr(new THREE.BoxGeometry(.2, .2, 64), 0x8892a2, .04);
  const housingG = ctr(new THREE.BoxGeometry(4.6, .14, .5), 0xd9dee6, 0), rodG = ctr(new THREE.CylinderGeometry(.03, .03, ROOF - TOP - .4, 4), 0x9aa3b2, 0);
  const postG = A.tpl(new THREE.CylinderGeometry(.05, .08, 2.2, 6), 0x9aa3b2, .03, ar), promoG = new THREE.PlaneGeometry(2.2, .6);
  const tagG = A.tpl(new THREE.BoxGeometry(.42, .26, .03), function (x, y) { return y > .18 ? 0xe8384f : 0xffe14a; }, .03, ar);

  /* text materials: banners and wall signs, shared by every chunk */
  const bannerMat = function (s, bg, fg, w, h) { return new THREE.MeshStandardMaterial({ map: K.tex(w || 512, h || 128, function (c, W, H) { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, 0, W, H * .12); c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(0, H * .88, W, H * .12); K.text2d(c, s, W / 2, H * .7, H / 14, fg, { align: 'center' }); }), roughness: .6, side: THREE.DoubleSide }); };
  const BANNERS = [['LOW PRICES', '#1d5fd0', '#ffe14a'], ['SAVE MORE', '#ffc62e', '#1d5fd0'], ['BIG DEALS', '#e8384f', '#ffffff'], ['NEW LOW PRICE', '#1d5fd0', '#ffffff'], ['PRICE DROP', '#2f9e44', '#ffffff'], ['EVERY DAY', '#ffffff', '#1d5fd0']].map(function (b) { return bannerMat(b[0], b[1], b[2]); });
  const storeSign = bannerMat('MEGA VALUE', '#1d5fd0', '#ffffff', 1024, 160);
  const ledMat = new THREE.MeshStandardMaterial({ map: K.tex(256, 96, function (c, W, H) { c.fillStyle = '#10141c'; c.fillRect(0, 0, W, H); K.text2d(c, '$0.99', W / 2, 70, 6, '#ff3b3b', { align: 'center' }); }), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0, roughness: .3 });
  ledMat.emissiveMap = ledMat.map; ledMat.emissiveIntensity = 1;
  const capMat = K.mat(0xffc62e, { metalness: .4, roughness: .35 }), poleMat = K.mat(0x9aa3b2, { metalness: .6, roughness: .35 });
  const lampG = A.tpl(new THREE.BoxGeometry(4.5, .1, .35), 0xffffff, 0, ar), lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), deckMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .55, metalness: .25 });

  /* tall pallet racking along x at depth z: the warehouse wall at the back of the store */
  function rackRun(B, x0, x1, z, r) {
    const levels = [3.3, 5.9, 8.5];
    for (let x = x0; x <= x1 + .01; x += BAY) { B.add(upTall, x, 0, z + RD / 2, 0, 1); B.add(upTall, x, 0, z - RD / 2, 0, 1); for (let y = .6; y < 10.4; y += 1.3) B.add(braceG, x, y, z, 0, 1); }
    for (let x = x0 + BAY / 2; x < x1; x += BAY) {
      B.add(LOADS_LO[(r() * 6) | 0], x - .65, 0, z, 0, 1); B.add(LOADS_LO[(r() * 6) | 0], x + .65, 0, z, 0, 1);
      for (const ly of levels) {
        B.add(beamG, x, ly - .24, z + RD / 2, 0, 1);
        if (r() < .9) B.add(LOADS_LO[(r() * 6) | 0], x - .65, ly, z, (r() - .5) * .1, 1);
        if (r() < .9) B.add(LOADS_LO[(r() * 6) | 0], x + .65, ly, z, (r() - .5) * .1, 1);
      }
    }
  }
  /* store shelving (gondolas): base, pegboard back, shelves, a coloured header; stock added by the caller */
  const GH = 2.75, GD = 1.3, GSH = [.14, .78, 1.42, 2.06];
  const gBase = ctr(new THREE.BoxGeometry(BAY, .14, GD), 0x5a6273, .04), gBack = ctr(new THREE.BoxGeometry(BAY, GH, .08, 6, 6, 1), function (x, y) { return (Math.round(x * 4) + Math.round(y * 4)) % 2 ? 0xe9edf3 : 0xdfe4eb; }, .02);
  const gPost = ctr(new THREE.BoxGeometry(.07, GH + .1, GD), 0xc9d0da, .03), gShelf = ctr(new THREE.BoxGeometry(BAY - .06, .05, GD / 2 - .04), 0xd3d9e2, .03);
  const hdrGs = {}, hdrG = function (hex) { return hdrGs[hex] || (hdrGs[hex] = ctr(new THREE.BoxGeometry(BAY, .34, .1, 2, 1, 1), function (x, y) { return y > .1 ? A.mix(hex, 0xffffff, .2) : hex; }, .04)); };
  /* cheap product facings for the far rows: one strip of coloured packs per shelf */
  const FACE = [];
  for (let v = 0; v < 8; v++) { const r = K.rng(600 + v), cols = []; for (let i = 0; i < 12; i++) cols.push(VIV[(r() * 8) | 0]);
    FACE.push(ctr(new THREE.BoxGeometry(BAY - .12, .5, .4, 12, 2, 1).translate(0, .25, 0), function (x, y, z) { const c = cols[Math.min(11, Math.max(0, Math.floor((x + BAY / 2) / (BAY / 12))))]; return y > .42 ? A.mix(c, 0xffffff, .35) : z < .1 ? A.mix(c, 0x000000, .2) : c; }, .06)); }
  function gondola(B, g, x0, x1, z, dp, near, r) {
    for (let x = x0; x <= x1 + .01; x += BAY) B.add(gPost, x, GH / 2, z, 0, 1);
    for (let x = x0 + BAY / 2; x < x1; x += BAY) {
      B.add(gBase, x, .07, z, 0, 1); B.add(gBack, x, GH / 2, z, 0, 1); B.add(hdrG(dp.lip), x, GH + .12, z + GD / 2 - .05, 0, 1);
      for (const sy of GSH) {
        B.add(gShelf, x, sy, z + GD / 4, 0, 1); B.add(lipG(dp.lip), x, sy - .02, z + GD / 2, 0, 1);
        if (!near) { B.add(FACE[(r() * 8) | 0], x, sy + .03, z + GD / 4, 0, 1); continue; }
        for (let tx = x - BAY / 2 + .45; tx < x + BAY / 2 - .2; tx += 1.1 + r() * .4) B.add(tagG, tx, sy - .12, z + GD / 2 + .04, 0, 1);
        if (dp.kind === 'fruit') { const ft = T.fruit[(r() * T.fruit.length) | 0]; for (let k = 0; k < 9; k++) B.add(ft, x - 1.1 + k * .27, sy + .04, z + GD / 4 + (k % 2) * .12, r() * 6, .85); continue; }
        const kd = KINDS[dp.kind], pw = kd[0] * PS * .78; let px = x - BAY / 2 + .1 + pw / 2, run = 0, tp = null;
        while (px < x + BAY / 2 - .1 - pw / 2) { if (run <= 0) { tp = kd[1][(r() * kd[1].length) | 0]; run = 2 + (r() * 4 | 0); } if (r() > .06) B.add(tp, px, sy + .03, z + GD / 4, (r() - .5) * .2, PS * .74); px += pw; run--; }
      }
      if (r() < .5) B.add(LOADS_LO[(r() * 6) | 0], x + (r() - .5) * .8, GH + .3, z, (r() - .5) * .3, .55);
    }
  }
  const ROWS = [-16, -23, -30, -37, -44];

  const chunks = {}, floorMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .2, metalness: .08 });
  const OPEN = 7;
  function buildChunk(ci) {
    const c0 = XL + ci * SEG, c1 = c0 + SEG, ar = K.rng(700 + ci), cg = new THREE.Group(), sway = [], spin = [];
    const B = A.batch(), g = new THREE.Group(), gap = c1 - OPEN, gx = gap + OPEN / 2;
    /* polished concrete: big slabs with joints, yellow walkway lines and painted arrows */
    const fp = [], fc = [];
    for (let x = c0; x < c1; x += 3) for (let z = 8; z > -56; z -= 3) {
      const k = (Math.round(x / 3) * 7 + Math.round(z / 3) * 3) % 5, hex = A.mix(0xe2e0da, 0xcfccc5, k / 5);
      A.quad(fp, fc, [x + .04, 0, z - .04], [x + 2.96, 0, z - .04], [x + 2.96, 0, z - 2.96], [x + .04, 0, z - 2.96], hex, .02, ar);
      A.quad(fp, fc, [x, -.01, z], [x + 3, -.01, z], [x + 3, -.01, z - 3], [x, -.01, z - 3], 0xa3a09a, 0, ar);
    }
    for (let x = c0; x < gap; x += 1) for (const lz of [-3.4, RZ + GD / 2 + 1.5]) A.quad(fp, fc, [x, .012, lz], [x + .8, .012, lz], [x + .8, .012, lz - .25], [x, .012, lz - .25], 0xffc62e, .04, ar);
    for (let x = c0 + 6; x < gap - 4; x += 12) { A.quad(fp, fc, [x, .012, -1.9], [x + 1.4, .012, -1.9], [x + 1.4, .012, -2.4], [x, .012, -2.4], 0xffffff, 0, ar); fp.push(x + 1.4, .012, -1.5, x + 2.2, .012, -2.15, x + 1.4, .012, -2.8); for (let i = 0; i < 3; i++) fc.push(1, 1, 1); }
    cg.add(A.tri(fp, fc, floorMat));

    /* the shelving along the walkway, fully stocked; freezer cases in the FROZEN zone */
    for (let x = c0; x < gap - .01; x += BAY) {
      const dp = deptAt(x + BAY / 2);
      if (dp.kind === 'freezer') {
        A.m(A.paint(new THREE.BoxGeometry(BAY - .05, 2.6, 1.4), function (x, y) { return y > 1.05 ? 0x2f9fd0 : 0xe6eef6; }, .04, ar), x + BAY / 2, 1.3, RZ, g);
        for (let d = 0; d < 2; d++) { const dx = x + BAY / 4 + d * BAY / 2; A.m(A.paint(new THREE.BoxGeometry(BAY / 2 - .12, 2, .08), function (x) { return Math.abs(x) > BAY / 4 - .14 ? 0xf2f6fb : 0xb8ecff; }, .05, ar), dx, 1.2, RZ + .74, g);
          for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) B.add(T.boxes[(k + j + d) % 6], dx - .3 + j * .6, .3 + k * .62, RZ + .45, 0, .62); }
        continue;
      }
      gondola(B, g, x, Math.min(gap - .01, x + BAY), RZ, dp, true, ar);
    }
    /* rows of shelving stretching back into the store, then the tall racking against the back wall */
    ROWS.forEach(function (z, ri) { const dp = DEPTS[(ci * 2 + ri) % DEPTS.length]; gondola(B, g, c0, gap - .01, z, dp, false, ar); });
    rackRun(B, c0, c1, -51, ar);
    /* end caps on every row at the cross-aisle, stacked with promo stock under a price board */
    [RZ].concat(ROWS).forEach(function (z, ri) {
      for (const s of [-1, 1]) { const ex = s < 0 ? gap : c1;
        A.m(A.paint(new THREE.BoxGeometry(.5, GH, GD + .2), function (x, y) { return y > GH / 2 - .4 ? 0xffc62e : 0x1d5fd0; }, .04, ar), ex, GH / 2, z, g);
        for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) B.add(T.boxes[(k + j + ci + ri) % 6], ex + s * .5, .02 + k * .82, z - .3 + j * .6, s * Math.PI / 2, 1); }
    });
    /* promo pallets on the walkway with a price board on a stand */
    for (let px = c0 + 5 + ar() * 4; px < gap - 4; px += 10 + ar() * 6) {
      const pz = -6.6 - ar() * .8; B.add(LOADS[(ar() * 6) | 0], px, 0, pz, (ar() - .5) * .3, 1); if (ar() < .6) B.add(LOADS[(ar() * 6) | 0], px + 1.3, 0, pz - .2, (ar() - .5) * .3, 1);
      B.add(postG, px - 1, 0, pz + .7, 0, 1); const pb = new THREE.Mesh(promoG, BANNERS[(ci + (px | 0)) % BANNERS.length]); pb.position.set(px - 1, 2.6, pz + .72); pb.userData.keep = 1; cg.add(pb);
    }
    /* a cable tray hung from the roof marks the top of the lane */
    A.m(A.paint(new THREE.BoxGeometry(SEG, .22, .5), function (x, y) { return y > 0 ? 0xb8c0cc : 0x8892a2; }, .04, ar), c0 + SEG / 2, TOP + .26, -.4, g);
    for (let x = c0 + 3; x < c1; x += 6) B.add(rodG, x, (ROOF + TOP) / 2 + .2, -.4, 0, 1);
    /* back wall with the store name */
    A.m(A.paint(new THREE.BoxGeometry(SEG + 2, ROOF, .6), function (x, y) { return y > 4.2 && y < 4.8 ? 0xffffff : y > 4.8 ? 0x1d5fd0 : 0xe9ecf2; }, .03, ar), c0 + SEG / 2, ROOF / 2, -55, g);
    if (ci % 2 === 0) { const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.9), storeSign); sign.position.set(c0 + SEG / 2, ROOF - 1.4, -54.65); cg.add(sign); }
    /* roof: deck, trusses across the depth, light strips, a big round duct */
    { const rp = [], rc = []; for (let x = c0; x < c1; x += 2) for (let z = 4; z > -56; z -= 8) A.quad(rp, rc, [x, ROOF, z], [x, ROOF, z - 8], [x + 2, ROOF, z - 8], [x + 2, ROOF, z], (x / 2) % 2 ? 0xd5dbe4 : 0xc6cfda, .03, ar); cg.add(A.tri(rp, rc, deckMat)); }
    const RB = A.batch();
    for (let x = c0 + 4; x < c1; x += 8) { RB.add(chordG, x, ROOF - 1.6, -26, 0, 1); RB.add(chordG2, x, ROOF - .1, -26, 0, 1);
      for (let z = 4; z > -55; z -= 3) RB.add(Math.round(z / 3) % 2 ? diagA : diagB, x, ROOF - .85, z, 0, 1); }
    for (const z of [-8, -20, -32, -44]) A.m(A.paint(new THREE.BoxGeometry(SEG, .22, .22), 0x9aa3b2, .04, ar), c0 + SEG / 2, ROOF - .2, z, g);
    const LB = A.batch(); for (const z of [-12, -19.5, -26.5, -33.5, -40.5, -47.5]) for (let x = c0 + 2; x < c1; x += 7) { LB.add(lampG, x + 2.2, ROOF - 2.4, z, 0, 1); RB.add(housingG, x + 2.2, ROOF - 2.27, z, 0, 1); }
    { const lm = LB.mesh(lampMat); lm.castShadow = false; cg.add(lm); const rm = RB.mesh(); rm.castShadow = false; cg.add(rm); }
    A.m(A.paint(new THREE.CylinderGeometry(.75, .75, SEG, 10, 6, true).rotateZ(Math.PI / 2), function (x) { return Math.abs(x % 4) < .2 ? 0xa8b2c0 : 0xd8dee8; }, .03, ar), c0 + SEG / 2, ROOF - 1.2, -22, g);
    /* hanging department signs over the rows, and promo banners nearer the front; both sway */
    ROWS.forEach(function (z, ri) { if (ri % 2) return; const dp = DEPTS[(ci * 2 + ri) % DEPTS.length], sx = c0 + 7 + ri * 8 + (ci % 2) * 6, board = new THREE.Group(); board.position.set(sx, 7.6 + ri * .25, z - 3.5); cg.add(board);
      const w = dp.name.length * .86 + 1.2; A.m(A.paint(new THREE.BoxGeometry(w, 1.45, .25), function (x, y, z) { return y < -.48 ? 0xffc62e : BLUE; }, .03, ar), 0, 0, 0, board);
      const t = K.text3d(dp.name, { size: .12, depth: .2, face: 0xffffff, side: 0x0f3a8a }); t.position.set(0, -.3, .2); board.add(t);
      const ch = ROOF - board.position.y; for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(.03, ch, .03), lampMat); c.position.set(s * (w / 2 - .4), ch / 2 + .7, 0); board.add(c); }
      sway.push(board); });
    for (let k = 0; k < 2; k++) {
      const bx = c0 + 10 + k * 20 + ar() * 4, bz = -11 - k * 2.5, bm = new THREE.Group(); bm.position.set(bx, ROOF - .3, bz); cg.add(bm);
      const w = 5.2, h = 1.4, plate = new THREE.Mesh(new THREE.PlaneGeometry(w, h), BANNERS[(ci * 3 + k) % BANNERS.length]); plate.position.y = -(ROOF - 11.6 - k * .5); bm.add(plate);
      for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(.02, -plate.position.y - h / 2, .02), lampMat); c.position.set(s * w * .45, (plate.position.y + h / 2) / 2, 0); bm.add(c); }
      sway.push(bm);
    }
    /* the department sign over the walkway shelving */
    { const sx = c0 + (gap - c0) / 2, dp = deptAt(sx), board = new THREE.Group(); board.position.set(sx, GH + .95, RZ - .2); cg.add(board);
      A.m(A.paint(new THREE.BoxGeometry(dp.name.length * .62 + .9, 1.05, .2), function (x, y, z) { return y < -.34 ? 0xffc62e : BLUE; }, .03, ar), 0, 0, 0, board);
      const t = K.text3d(dp.name, { size: .085, depth: .14, face: 0xffffff, side: 0x0f3a8a }); t.position.set(0, -.22, .16); board.add(t); }
    /* a spinning SALE drum on the end cap, and a flickering LED price board */
    { const dr = new THREE.Group(); dr.position.set(gap + .1, GH + 1.3, RZ); cg.add(dr);
      const dm = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 1.1, 8, 1, true), BANNERS[2]); dr.add(dm); K.cyl(.92, .92, .08, 8, capMat, 0, .58, 0, dr); K.cyl(.92, .92, .08, 8, capMat, 0, -.58, 0, dr);
      K.cyl(.05, .05, 1.2, 5, poleMat, 0, -1.2, 0, dr); spin.push(dr);
      const led = new THREE.Mesh(new THREE.BoxGeometry(1.8, .7, .1), ledMat); led.position.set(gap - 1.6, GH + .75, RZ + .3); cg.add(led); }
    cg.add(A.bake(g)); if (B.n) { const bm = B.mesh(); bm.castShadow = true; bm.receiveShadow = true; cg.add(bm); }
    cg.userData = { sway: sway, spin: spin, gx: gx };
    scene.add(cg); return cg;
  }
  function stream(x) {
    const k = Math.floor((x - XL) / SEG);
    let built = 0;
    for (let i = k - 1; i <= k + 2; i++) if (i >= 0 && XL + i * SEG < XR && !chunks[i] && (i <= k + 1 || !built)) { chunks[i] = buildChunk(i); built++; }
    for (const i in chunks) if (i - k > 3 || k - i > 1) { chunks[i].traverse(function (o) { if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); scene.remove(chunks[i]); delete chunks[i]; }
  }

  /* the crowd: a pool of shoppers, staff and a forklift, moved into whichever cross-aisle is on screen */
  const crowd = [];
  for (let i = 0; i < 10; i++) { const p = SHOP(i, i % 3 !== 2); p.visible = false; scene.add(p); crowd.push(p); }
  const browsers = [];
  for (let i = 0; i < 4; i++) { const p = SHOP(i + 3, false); p.visible = false; p.rotation.y = Math.PI / 2; scene.add(p); browsers.push(p); }
  const walkers = []; for (let i = 0; i < 5; i++) { const p = SHOP(i + 1, i % 2 === 0); p.visible = false; scene.add(p); walkers.push(p); }
  const fork = new THREE.Group(); scene.add(fork);
  { const y = K.mat(0xffc62e, { roughness: .45 }), dk = K.mat(0x2a2333), st = K.mat(0x9aa3b2, { metalness: .6, roughness: .35 });
    K.box(1.9, .9, 1.2, y, 0, .75, 0, fork); K.box(1, .9, 1.1, dk, -.55, 1.6, 0, fork); K.box(.08, 1.2, .08, dk, .1, 2.1, .5, fork); K.box(.08, 1.2, .08, dk, .1, 2.1, -.5, fork); K.box(1.2, .08, 1.2, y, -.25, 2.7, 0, fork);
    for (const sx of [-.6, .6]) for (const sz of [-.6, .6]) K.cyl(.3, .3, .2, 10, dk, sx, .3, sz, fork).rotation.x = Math.PI / 2;
    K.box(.12, 3.6, .9, st, 1.05, 1.8, 0, fork); const carr = new THREE.Group(); carr.position.set(1.15, .3, 0); fork.add(carr);
    K.box(1.2, .06, .12, st, .6, 0, .3, carr); K.box(1.2, .06, .12, st, .6, 0, -.3, carr); carr.add(K.mesh(LOADS[1], K.art.vmat, .65, .05, 0));
    K.mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff8a1f }), -.5, 2.85, 0, fork); fork.userData.carr = carr; fork.rotation.y = Math.PI / 2; }
  const ladder = new THREE.Group(); scene.add(ladder);
  { const st = K.mat(0x9aa3b2, { metalness: .6, roughness: .35 }); for (const s of [-1, 1]) { const r = K.box(.08, 3.4, .08, st, -.6, 1.7, s * .35, ladder); r.rotation.z = -.18; }
    for (let i = 0; i < 7; i++) K.box(.08, .05, .72, st, -.88 + i * .1 + .3, .3 + i * .42, 0, ladder);
    K.box(.6, .06, .8, st, .05, 3, 0, ladder); const w = SHOP(7, false); w.position.set(.05, 3.03, 0); w.rotation.y = 0; ladder.add(w); ladder.userData.w = w; }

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
  const HM = [], tinGeos = {}, tinMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: .4, metalness: .25 }), TC = [0xff4f6d, 0x33d1b5, 0x4fb3ff, 0xffc62e, 0xa373e0];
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
  /* tills: a checkout lane behind Nana's lane, a lit lane number, and a green cash-in zone near the floor */
  const zoneMat = new THREE.MeshBasicMaterial({ color: 0x4bd16a, transparent: true, opacity: .2, depthWrite: false }), zoneEdge = new THREE.MeshBasicMaterial({ color: 0x7dff9a, transparent: true, opacity: .75, depthWrite: false });
  const tillGs = [];
  TILLS.forEach(function (tx, i) {
    const t = new THREE.Group(), g = new THREE.Group(), r = K.rng(90 + i); t.position.set(tx, 0, 0); scene.add(t);
    A.m(A.paint(new THREE.BoxGeometry(5, 1, 1.2), function (x, y, z) { return y > .45 ? 0x2a2333 : z > .55 ? 0x1d5fd0 : 0xe6eaf0; }, .04, r), 0, .5, -2.6, g);
    A.m(A.paint(new THREE.BoxGeometry(4.6, .06, .9), 0x14161c, .04, r), 0, 1.03, -2.6, g);
    A.m(A.paint(new THREE.BoxGeometry(.7, .55, .55), 0x333c47, .04, r), 1.6, 1.3, -2.7, g);
    A.m(A.paint(new THREE.BoxGeometry(.5, .35, .06), 0x7fe3ff, 0, r), 1.6, 1.75, -2.5, g);
    A.m(A.paint(new THREE.CylinderGeometry(.08, .08, 4.4, 6), 0x9aa3b2, .03, r), -2.6, 2.2, -2.7, g);
    A.m(A.paint(new THREE.BoxGeometry(2.4, 1.1, .2), function (x, y, z) { return z > .05 && Math.abs(y) < .45 && Math.abs(x) < 1.1 ? 0x2f9e44 : 0xffffff; }, .02, r), -2.6, 4.6, -2.7, g);
    for (let k = 0; k < 4; k++) A.m(A.paint(new THREE.BoxGeometry(.35, .3, .3), VIV[(k + i * 2) % 8], .05, r), -1.6 + k * .75, 1.2, -2.6, g);
    t.add(A.bake(g));
    const n = K.text3d('TILL ' + (i + 1), { size: .055, depth: .1, face: 0xffffff, side: 0x1f6b31 }); n.position.set(-2.6, 4.4, -2.52); t.add(n);
    const z = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.4, 1.6), zoneMat); z.position.set(0, 1.2, 0); t.add(z);
    const e = new THREE.Mesh(new THREE.BoxGeometry(4.4, .08, 1.62), zoneEdge); e.position.set(0, 2.4, 0); t.add(e);
    const cashier = SHOP(6, false); cashier.position.set(0, 0, -3.7); cashier.rotation.y = -Math.PI / 2; t.add(cashier);
    tillGs.push({ g: t, zone: z, edge: e, cashier: cashier });
  });

  /* bargains: a gold star burst with a boxed product on it; a small pool reused as Nana flies along */
  const star = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = i % 2 ? .38 : .62; if (i) star.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else star.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const starG = new THREE.ExtrudeGeometry(star, { depth: .1, bevelEnabled: false }); starG.translate(0, 0, -.12);
  const starM = K.mat(0xffc62e, { metalness: .55, roughness: .3, emissive: 0xffa400, emissiveIntensity: .45 }), barHalo = new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: .22, depthWrite: false });
  const barPool = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group(), sp = new THREE.Group(); g.add(sp);
    K.mesh(starG, starM, 0, 0, 0, sp);
    K.box(.42, .34, .26, K.mat(VIV[i], { roughness: .4 }), 0, 0, .06, sp); K.box(.43, .1, .27, K.mat(0xffffff), 0, .05, .06, sp); K.box(.16, .12, .02, K.mat(0xe8384f), .08, -.08, .2, sp);
    const h = new THREE.Mesh(new THREE.SphereGeometry(.85, 12, 8), barHalo); g.add(h);
    g.visible = false; g.userData.sp = sp; scene.add(g); barPool.push(g);
  }
  const nana = hero(); scene.add(nana); const nanaL = mkLight(yelL);
  let vt = 0, pTk = -1, pFin = false, pFire = false, gvx = 30, gvy = 1, banR = 0, pLoad = 0, pBank = 0, pDrop = 0, punch = 0, flash = 0;

  L.scene = scene; L.camera = cam;
  L.reset = function () { L.S = newState(); pTk = -1; pFin = false; gvx = 30; banR = 0; pLoad = 0; pBank = 0; pDrop = 0; punch = 0; };
  L.step = function (inp) { step(L.S, !!inp.hold, true); };
  L.progress = function () { return Math.min(1, L.S.x / LEN); };
  L.simInfo = function () { return L.S.banked + '+' + L.S.load + '/' + BAR.length; };
  L.makeBot = function (kind, round, Q) { return makeBot(L, kind, round, Q); };
  L.warp = function (p) { const S = L.S; S.x = p * LEN; S.fin = S.x >= FAKE; S.y = 5; while (S.ei < EV.length && EV[S.ei].x < S.x) S.ei++; };
  L.causeText = function () { return { tins: 'HIT A TIN PYRAMID', sign: 'HIT A PRICE SIGN', pol: 'HIT THE FLOOR POLISHER', coupon: 'HIT BY A COUPON', taser: 'HIT BY THE TASER', quota: 'NOT ENOUGH BARGAINS CASHED IN' }[L.S.cause] || ''; };
  L.tip = function () {
    const S = L.S; if (S.load > 0 && TILLS.some(function (t) { return t - S.x > 0 && t - S.x < 40; })) return 'FLY LOW THROUGH THE GREEN TILL ZONE TO CASH IN';
    if (S.load >= 5) return 'A FULL BASKET IS HEAVY. CASH IN BEFORE IT COSTS YOU';
    if (!S.fin && FAKE - S.x < 34 && FAKE - S.x > -2) return 'TRICK: THAT FINISH IS FAKE. KEEP FLYING, IT GETS 20% FASTER';
    for (let i = S.hi; i < HZ.length && HZ[i].x < S.x + 30; i++) if (HZ[i].t === 'sample' && i > S.tk) return 'TRICK: FREE SAMPLE INVERTS THRUST FOR 5 SECONDS. DODGE IT';
    if (!inZone(WET, S.x) && inZone(WET, S.x + 30)) return 'TRICK: WET FLOOR AHEAD. GRAVITY REVERSES UNTIL IT ENDS';
    if (!inZone(FOG, S.x) && inZone(FOG, S.x + 30)) return 'FREEZER FOG AHEAD: ONLY THE RED WARNING LIGHTS SHOW';
    return '';
  };

  L.sync = function (dt) {
    const S = L.S, t = S.t, cx = S.x + 6; vt += dt; stream(cx);
    punch = Math.max(0, punch - dt * 1.6);
    cam.fov = FOV - 3.2 * Math.sin(Math.min(1, punch) * Math.PI / 2); cam.updateProjectionMatrix();
    cam.position.set(cx + Math.sin(vt * .37) * .9, CY + Math.sin(vt * .29) * .22, D); cam.lookAt(cx, CY, 0);
    sun.position.set(cx - 8, 22, 16); sun.target.position.set(cx, 0, 0); sun.target.updateMatrixWorld();
    nana.visible = !(S.hurt > 0 && (vt * 14 | 0) % 2); nana.position.set(S.x, S.y, 0); nana.rotation.z = S.vy * .028; nana.rotation.x = S.inv > 0 ? Math.sin(vt * 14) * .25 : 0;
    nana.userData.bag.rotation.z = Math.sin(vt * 9) * .5;
    const flip = (S.inv > 0) !== inZone(WET, S.x), burn = G.state === 'play' && (S.hold !== flip);
    for (const f of nana.userData.flames) { const k = burn ? 1 + Math.sin(vt * 50) * .25 : .25; f.scale.set(k, k, k); f.position.x = -.65 - .35 * k; }
    if (G.state === 'play') G.hum(S.hold ? .16 : .03);
    const lu = nana.userData.loot; for (let i = 0; i < lu.length; i++) lu[i].visible = i < S.load;
    if (S.load > pLoad) G.tone(880 + S.load * 60, .12, 'square', .1, 1400);
    if (S.banked > pBank) { G.tone(660, .1, 'square', .12, 990); G.tone(990, .25, 'square', .1, 1320); punch = 1; flash = 1; }
    if (S.drop > pDrop) { G.noise(.25, .25, 900); punch = .8; }
    pLoad = S.load; pBank = S.banked; pDrop = S.drop; flash = Math.max(0, flash - dt * 2);
    let bp = 0;
    for (let i = S.bi; i < BAR.length && bp < barPool.length; i++) { const b = BAR[i]; if (b.x > cx + 16) break; if (S.got && S.got[i]) continue;
      const m = barPool[bp++]; m.visible = true; m.position.set(b.x, b.y + Math.sin(vt * 3 + i) * .1, 0); m.userData.sp.rotation.y = Math.sin(vt * 2.2 + i) * .6; m.userData.sp.rotation.z = vt * .8; }
    for (; bp < barPool.length; bp++) barPool[bp].visible = false;
    tillGs.forEach(function (tg) { const on = S.load > 0; zoneMat.opacity = on ? .2 + Math.sin(vt * 8) * .08 : .08; tg.edge.visible = on || (vt * 2 | 0) % 2 === 0; tg.cashier.userData.arms[0].rotation.z = Math.sin(vt * 5) * .6 - .6; tg.cashier.userData.arms[1].rotation.z = Math.cos(vt * 5) * .6 - .6; });
    /* the cross-aisle on screen gets the crowd, the forklift and the stocker */
    const ci = Math.round((cx - XL - SEG + OPEN / 2) / SEG), ax = XL + ci * SEG + SEG - OPEN / 2, ax2 = ax + (cx > ax ? SEG : -SEG), aisles = [ax, ax2];
    crowd.forEach(function (p, i) {
      const a = aisles[i % 2], dir = i % 4 < 2 ? 1 : -1, spd = .9 + (i % 3) * .25, u = ((vt * spd + i * 7.3) % 36 + 36) % 36, z = dir > 0 ? -12 - u : -48 + u;
      p.visible = true; p.position.set(a + (dir > 0 ? -1.4 : 1.4) + (i % 3 - 1) * .35, 0, z); p.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const ph = vt * 6 * spd + i, sw = Math.sin(ph) * .5; p.userData.legs[0].rotation.z = sw; p.userData.legs[1].rotation.z = -sw;
      if (p.userData.cart) { p.userData.arms[0].rotation.z = 1.2; p.userData.arms[1].rotation.z = 1.2; } else { p.userData.arms[0].rotation.z = -sw; p.userData.arms[1].rotation.z = sw; }
    });
    browsers.forEach(function (p, i) { const bx = ax - 9 - i * 11 + (i % 2) * 3; p.visible = true; p.position.set(bx, 0, RZ + GD / 2 + .9); p.rotation.y = Math.PI / 2 + Math.sin(vt * .7 + i) * .25;
      p.userData.arms[0].rotation.z = 1.1 + Math.sin(vt * 1.3 + i) * .35; p.userData.arms[1].rotation.z = .1; });
    walkers.forEach(function (p, i) { const dir = i % 2 ? 1 : -1, u = ((i * 10.3 + vt * 1.3 * dir) % 44 + 44) % 44; p.visible = true; p.position.set(cx - 22 + u, 0, -4.4 - (i % 3) * .9); p.rotation.y = dir > 0 ? 0 : Math.PI;
      const sw = Math.sin(vt * 7 + i) * .5; p.userData.legs[0].rotation.z = sw; p.userData.legs[1].rotation.z = -sw; if (p.userData.cart) { p.userData.arms[0].rotation.z = 1.2; p.userData.arms[1].rotation.z = 1.2; } else { p.userData.arms[0].rotation.z = -sw; p.userData.arms[1].rotation.z = sw; } });
    { const fu = (vt * .12) % 2, fz = fu < 1 ? -17 - fu * 25 : -42 + (fu - 1) * 25; fork.position.set(ax + .2, 0, fz); fork.rotation.y = fu < 1 ? Math.PI / 2 : -Math.PI / 2; fork.userData.carr.position.y = .3 + Math.max(0, Math.sin(vt * .5)) * 2.6; }
    ladder.position.set(ax - 4, 0, -49.3); ladder.rotation.y = Math.PI / 2; { const w = ladder.userData.w; w.userData.arms[0].rotation.z = 2.4 + Math.sin(vt * 2) * .4; w.userData.arms[1].rotation.z = 2.2 + Math.cos(vt * 2) * .4; }
    for (const k in chunks) { const u = chunks[k].userData; u.sway.forEach(function (b, j) { b.rotation.z = Math.sin(vt * .9 + j * 1.7 + +k) * .025; b.rotation.x = Math.sin(vt * .7 + j) * .04; }); u.spin.forEach(function (d) { d.rotation.y = vt * 1.6; }); }
    ledMat.emissiveIntensity = (vt * 7 | 0) % 11 === 0 ? .25 : 1;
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
    K.topHud(ctx, '1 PENSION DAY', p, S.hp, 'BARGAINS', S.banked + '/' + GOAL);
    for (const t of TILLS) { const tx = 44 + 340 * t / LEN; ctx.fillStyle = '#4bd16a'; ctx.fillRect(tx - 2, 60, 4, 32); }
    K.panel(ctx, 1000, 116, 256, 64); K.text2d(ctx, 'BASKET ' + S.load, 1020, 146, 2.2, S.load >= 6 ? '#ff8a80' : '#bfe6ff', { align: 'left' });
    K.bar(ctx, 1020, 154, 216, 16, S.load / MAXL, S.load >= 6 ? '#ff4f5e' : S.load >= 3 ? '#ffb347' : '#7fe3a0');
    if (flash > 0) { ctx.fillStyle = 'rgba(75,209,106,' + (flash * .25) + ')'; ctx.fillRect(0, 0, 1280, 720); }
    const fx = 44 + 340 * .8; ctx.fillStyle = S.fin ? '#ff4f5e' : '#7fe3a0'; ctx.fillRect(fx - 2, 58, 4, 36);
    K.text2d(ctx, S.fin ? 'NOT YET' : 'FINISH', 384, 52, 1.8, S.fin ? '#ff8a80' : '#7fe3a0', { align: 'right' });
    if (G.state !== 'play') return;
    const wet = inZone(WET, S.x), inv = S.inv > 0;
    const tillAhead = TILLS.some(function (t) { return t - S.x > -2 && t - S.x < 26; });
    if (tillAhead && S.load > 0) { if ((vt * 5 | 0) % 2) tag('TILL AHEAD: FLY LOW TO CASH IN', 124, '#2f9e44', '#ffffff'); }
    else if (wet && inv) tag('THRUST NORMAL ' + S.inv.toFixed(1), 124, '#7048e8', '#ffffff');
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
  rules: ['CASH IN ' + GOAL + ' BARGAINS AT THE TILLS', 'EVERY BARGAIN MAKES NANA HEAVIER', 'A HIT COSTS A HEART AND YOUR BASKET'],
  music: { bpm: 132, bass: [36, 0, 0, 43, 0, 0, 36, 0, 41, 0, 0, 48, 0, 0, 41, 0, 38, 0, 0, 45, 0, 0, 38, 0, 43, 0, 0, 50, 0, 43, 47, 0], lead: [72, 0, 76, 0, 79, 0, 76, 72, 0, 77, 0, 81, 0, 77, 0, 0, 74, 0, 77, 0, 81, 0, 77, 74, 0, 79, 0, 83, 0, 86, 83, 0] }
};
})();
