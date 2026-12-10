/* NANA GOES FERAL level 2: Jetpack Nana. Side view along a sunny harbour: hold Space to fly, let go to fall.
   step() is pure and cloneable (the autopilot plans with clones); sync() and hud() only draw. */
(function () {
'use strict';
const DT = 1 / 60, LEN = 1000, TOP = 8.3, HP = 3, clamp = K.clamp, GULLV = 9;

/* ---------- the fixed layout ---------- */
const LAY = (function () {
  const r = K.rng(2202), zap = [], gull = [], coins = [], hearts = [];
  const Z = function (x, y, len, a, w, per) { zap.push({ x: x, y: y, len: len, a: a, w: w || 0, per: per || 0 }); };
  const line = function (x0, y, n, arc) { for (let i = 0; i < n; i++) coins.push({ x: x0 + i * 1.6, y: arc ? y + Math.sin(i / (n - 1) * Math.PI) * 1.4 : y }); };
  let x = 40, hi = 0, last = '';
  while (x < LEN - 40) {
    const f = x / LEN, q = r(); let p;
    const pool = ['vlow', 'vhigh', 'vmid', 'hor', 'diag'];
    if (f > .12) pool.push('gull', 'blink'); if (f > .25) pool.push('gate', 'rot', 'zig'); if (f > .45) pool.push('gulls', 'rot', 'blink', 'zig');
    p = pool[(q * pool.length) | 0]; if (p === last && p.indexOf('gull') === 0) p = 'vmid'; last = p;
    if (hi < 2 && f > (hi ? .68 : .36)) { hearts.push({ x: x - 8, y: 4.5 }); hi++; }
    if (p === 'vlow') { Z(x, 1.9, 3.6, Math.PI / 2); line(x - 3, 6.2, 5); }
    else if (p === 'vhigh') { Z(x, 7.1, 3.6, Math.PI / 2); line(x - 3, 1, 5); }
    else if (p === 'vmid') { Z(x, 4.6, 3.2, Math.PI / 2); line(x - 3, r() < .5 ? 1 : 8, 5); }
    else if (p === 'hor') { const y = 2.4 + r() * 4.6; Z(x, y, 4.6, 0); line(x - 3, y > 4.6 ? y - 2.6 : y + 2.6, 5); }
    else if (p === 'diag') { const y = 3.4 + r() * 2.4; Z(x, y, 4.4, r() < .5 ? .75 : -.75); line(x - 3, y > 4.6 ? 1 : 8, 5); }
    else if (p === 'rot') { Z(x, 4.6, 3.2, r() * 3, (r() < .5 ? 1 : -1) * (1.5 + 1.2 * f)); line(x - 3, r() < .5 ? 1 : 8.1, 5); }
    else if (p === 'gate') { Z(x, 7.9, 3.4, Math.PI / 2); Z(x, 1.3, 3.4, Math.PI / 2); line(x - 4, 4.6, 6); }
    else if (p === 'blink') { Z(x, 4.6, 7, Math.PI / 2, 0, 1.7); line(x - 2, 4.6, 3); }
    else if (p === 'zig') { const up = r() < .5; Z(x, up ? 2 : 7.2, 4, Math.PI / 2); Z(x + 10, up ? 7.2 : 2, 4, Math.PI / 2); Z(x + 20, up ? 2 : 7.2, 4, Math.PI / 2); line(x + 3, up ? 6.5 : 2, 4); x += 20; }
    else if (p === 'gull') { gull.push({ x: x }); line(x, 4.6, 6, true); x += 10; }
    else { gull.push({ x: x }); gull.push({ x: x + 8 }); line(x + 4, 2, 6); x += 20; }
    x += 20 - 5 * f;
  }
  return { zap: zap, gull: gull, coins: coins, hearts: hearts };
})();
const NC = LAY.coins.length;

/* ---------- simulation ---------- */
function newState() {
  return { t: 0, x: 0, y: 0, vy: 0, hold: false, hp: HP, inv: 0, coins: 0, got: new Uint8Array(NC), hg: [0, 0], g: LAY.gull.map(function () { return { st: 0, t: 0, x: 0, y: 4 }; }),
    dead: false, won: false, cause: '', hitT: -1, fx: [] };
}
function clone(S) { const o = Object.assign({}, S); o.g = S.g.map(function (q) { return Object.assign({}, q); }); o.fx = null; return o; }
function speed(S) { return 11 + 4 * Math.min(1, S.x / LEN); }
function zapAng(z, t) { return z.a + z.w * t; }
/* blinking bars are live for the first 60% of each period */
function zapOn(z, t) { return !z.per || (t + z.x * .37) % z.per < z.per * .6; }
function segDist(px, py, z, t) {
  const a = zapAng(z, t), c = Math.cos(a) * z.len / 2, s = Math.sin(a) * z.len / 2, ax = z.x - c, ay = z.y - s, dx = 2 * c, dy = 2 * s;
  const u = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(ax + dx * u - px, ay + dy * u - py);
}
/* plan = true: a planning clone (no pickups, no sounds) */
function step(S, hold, plan) {
  if (S.dead || S.won) return;
  S.t += DT; S.hold = hold; S.x += speed(S) * DT;
  S.vy = clamp(S.vy + (hold ? 36 : -24) * DT, -10, 8); S.y += S.vy * DT;
  if (S.y < 0) { S.y = 0; S.vy = 0; } if (S.y > TOP) { S.y = TOP; S.vy = Math.min(0, S.vy); }
  if (S.inv > 0) S.inv -= DT;
  const px = S.x, py = S.y + .85;
  for (let i = 0; i < S.g.length; i++) {
    const q = S.g[i], d = LAY.gull[i];
    if (q.st === 0 && S.x >= d.x) { q.st = 1; q.t = 0; if (!plan) S.fx.push('warn'); }
    if (q.st === 1) { q.t += DT; if (q.t < .6) q.y = clamp(py, .8, 9.2); if (q.t >= 1.0) { q.st = 2; q.x = S.x + 17; if (!plan) S.fx.push('gull'); } }
    else if (q.st === 2) { q.x -= GULLV * DT; if (q.x < S.x - 12) q.st = 3; }
  }
  let hit = '';
  if (S.inv <= 0) {
    for (const z of LAY.zap) if (Math.abs(z.x - px) < z.len / 2 + 1 && zapOn(z, S.t) && segDist(px, py, z, S.t) < .62) { hit = 'zap'; break; }
    if (!hit) for (const q of S.g) if (q.st === 2 && Math.hypot(q.x - px, q.y - py) < .8) { hit = 'gull'; break; }
  }
  if (hit) { S.hp--; S.inv = 1.6; S.cause = hit; S.hitT = S.t; if (!plan) S.fx.push('hit'); if (S.hp <= 0) { S.dead = true; return; } }
  if (!plan) {
    for (let i = 0; i < NC; i++) { const c = LAY.coins[i]; if (!S.got[i] && Math.abs(c.x - px) < .8 && Math.abs(c.y - py) < 1.1) { S.got[i] = 1; S.coins++; S.fx.push('coin'); } }
    LAY.hearts.forEach(function (c, i) { if (!S.hg[i] && Math.abs(c.x - px) < .9 && Math.abs(c.y - py) < 1.2) { S.hg[i] = 1; S.hp = Math.min(HP, S.hp + 1); S.fx.push('heart'); } });
  }
  if (S.x >= LEN) { S.won = true; if (!plan) S.fx.push('win'); }
}

/* ---------- autopilots: try hold/release patterns on clones and keep the safest. naive: a first-timer that looks only
   0.4 s ahead, replans less often and sometimes freezes. none / hold: no input / Space held ---------- */
function makeBot(L, kind, round) {
  if (kind === 'none') return function () { return { keys: {} }; };
  if (kind === 'hold') return function () { return { keys: { Space: true } }; };
  const naive = kind === 'naive', rr = K.rng(500 + round * 13), HOR = naive ? 24 : 48, EVERY = naive ? 6 : 3, C = [];
  for (let k = 0; k <= HOR; k += 4) { C.push([1, k]); C.push([0, k]); }
  let n = 0, plan = C[0], tk = 0, lapse = 0;
  function score(S, c) {
    const q = clone(S), hp0 = S.hp;
    for (let f = 0; f < HOR; f++) { step(q, f < c[1] ? !!c[0] : !c[0], true); if (q.hp < hp0 || q.dead) return -1e5 + f * 100; }
    return -Math.abs(q.y + .85 - 4.6) - Math.abs(q.vy) * .2;
  }
  return function () {
    const S = L.S;
    if (lapse > 0) { lapse--; return { keys: { Space: S.hold } }; }
    if (naive && rr() < .003) { lapse = 20; return { keys: { Space: S.hold } }; }
    if (n++ % EVERY === 0) { let best = -1e18; for (const c of C) { const s = score(S, c); if (s > best) { best = s; plan = c; } } tk = 0; }
    const h = tk++ < plan[1] ? !!plan[0] : !plan[0];
    return { keys: { Space: h } };
  };
}

/* ---------- the level ---------- */
function create(G) {
  const L = {}, scene = new THREE.Scene(), P = K.PAL, r = K.rng(21);
  scene.background = K.skyTex([[0, '#3fa6f0'], [.6, '#8fd8ff'], [1, '#e4f7ff']]); scene.fog = new THREE.Fog(0xd6f1ff, 60, 260);
  const cam = new THREE.PerspectiveCamera(30, 16 / 9, 1, 600), rig = K.sunRig(scene, 26, [-.35, 1, .8]), X0 = -40, X1 = LEN + 80;

  /* the boardwalk the action runs along, sea in front and behind */
  const plank = K.tex(128, 32, function (c, w, h) { c.fillStyle = '#b98457'; c.fillRect(0, 0, w, h); c.fillStyle = '#9c6a40'; for (let i = 0; i < 4; i++) c.fillRect(0, i * 8, w, 1); for (let i = 0; i < 4; i++) c.fillRect(i * 32 + (i % 2) * 11, 0, 1, h); });
  plank.wrapS = plank.wrapT = THREE.RepeatWrapping; plank.repeat.set((X1 - X0) / 4, 1);
  K.box(X1 - X0, .5, 5, new THREE.MeshStandardMaterial({ map: plank, roughness: .9 }), (X0 + X1) / 2, -.25, 0, scene);
  const seaGeo = new THREE.PlaneGeometry(X1 - X0 + 300, 500, 160, 50); seaGeo.rotateX(-Math.PI / 2);
  const sp = seaGeo.attributes.position; for (let i = 0; i < sp.count; i++) sp.setY(i, (r() - .5) * .3); seaGeo.computeVertexNormals();
  const sea = new THREE.Mesh(seaGeo, K.mat(P.sea, { roughness: .35 })); sea.position.set((X0 + X1) / 2, -1.6, -200); sea.receiveShadow = true; scene.add(sea);
  for (let c0 = X0; c0 < X1; c0 += 120) {
    const g = new THREE.Group();
    for (let x = c0; x < c0 + 120; x += 4) { K.cyl(.18, .18, 2.5, 6, K.mat(P.woodDark), x, -1.4, 2.3, g); K.cyl(.18, .18, 2.5, 6, K.mat(P.woodDark), x, -1.4, -2.3, g); }
    for (let x = c0; x < c0 + 120; x += 2.4) K.box(.1, 1, .1, K.mat(0xffffff), x, .5, -2.3, g);
    K.box(120, .1, .12, K.mat(0xffffff), c0 + 60, 1, -2.3, g);
    /* cliffs across the harbour with houses on top and a lighthouse now and then */
    for (let x = c0; x < c0 + 120; x += 14) {
      const h = 9 + r() * 10, rock = K.mesh(new THREE.IcosahedronGeometry(1, 0), K.mat(r() < .5 ? 0xc9a27a : 0xb08a66), x, h * .4, -75 - r() * 10, g);
      rock.scale.set(9 + r() * 4, h, 8); rock.rotation.y = r() * 3;
      const top = K.mesh(new THREE.IcosahedronGeometry(1, 0), K.mat(P.grass), x, h * 1.25, -75, g); top.scale.set(9, 1.4, 7);
      if (r() < .6) { const hc = [P.pink, P.lemon, P.mint, 0xffffff, P.peach][(r() * 5) | 0], hx = x + (r() - .5) * 6; K.box(4, 3, 3, K.mat(hc), hx, h * 1.25 + 2, -72, g); const rf = K.mesh(new THREE.ConeGeometry(3.2, 2, 4), K.mat(0xd9534f), hx, h * 1.25 + 4.5, -72, g); rf.rotation.y = Math.PI / 4; }
    }
    if (((c0 - X0) / 120) % 2 === 0) { const lx = c0 + 60; for (let i = 0; i < 6; i++) K.cyl(1.3 - i * .08, 1.38 - i * .08, 2, 10, K.mat(i % 2 ? 0xffffff : 0xff4f5e), lx, 1 + i * 2, -40, g); K.cyl(1, 1, 1.4, 8, K.mat(0xfff2a0, { emissive: 0xffe066, emissiveIntensity: .6 }), lx, 12.7, -40, g); K.mesh(new THREE.ConeGeometry(1.4, 1.4, 8), K.mat(0x2a2333), lx, 14.1, -40, g); K.cyl(3, 3.4, 2, 10, K.mat(0x9aa7b3), lx, -1, -40, g); }
    for (let k = 0; k < 3; k++) { const bx = c0 + r() * 120, bz = -14 - r() * 30, bc = [0xffffff, 0xff4f5e, 0x5fa8ff, 0xffe066][(r() * 4) | 0]; K.box(4.4, 1, 1.7, K.mat(bc), bx, -1.1, bz, g); K.box(1.6, 1, 1.2, K.mat(0xffffff), bx - .4, 0, bz, g); K.box(.1, 3, .1, K.mat(0x7a5a3a), bx + .8, 1, bz, g); }
    for (let k = 0; k < 2; k++) K.sph(.5, K.mat(k ? 0xff4f5e : 0xffe066), c0 + r() * 120, -1.4, -8 - r() * 6, g);
    scene.add(K.bake(g));
  }
  const clouds = new THREE.Group(); scene.add(clouds);
  for (let i = 0; i < 16; i++) { const c = K.cloud(r, 3 + r() * 3); c.position.set(-40 + r() * 140, 20 + r() * 14, -60 - r() * 120); clouds.add(c); }
  (function () { const g = new THREE.Group(); for (const y of [0, 9.6]) for (let i = 0; i < 14; i++) K.box(.6, .6, .6, K.mat(i % 2 ? 0x1c1c26 : 0xffffff), LEN, y + i * .7 - (y ? 9.6 - .3 : 0), -1, g); scene.add(K.bake(g)); })();

  /* electric bars: two posts with glowing tips and a crackling beam */
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xbff8ff }), glowMat = new THREE.MeshBasicMaterial({ color: 0x5fe8ff, transparent: true, opacity: .45, depthWrite: false });
  glowMat.userData.flick = true;
  const zaps = LAY.zap.map(function (z) {
    const g = new THREE.Group(); g.position.set(z.x, z.y, 0); scene.add(g);
    for (const s of [-1, 1]) { K.cyl(.28, .28, .5, 8, K.mat(0x3d5a73), s * z.len / 2, 0, 0, g).rotation.z = Math.PI / 2; K.sph(.24, K.mat(0xffe066, { emissive: 0xffc62e, emissiveIntensity: .8 }), s * (z.len / 2 + .25), 0, 0, g); }
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, z.len, 6), beamMat); b.rotation.z = Math.PI / 2; g.add(b);
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, z.len, 8), glowMat); gl.rotation.z = Math.PI / 2; g.add(gl);
    return { g: g, b: b, gl: gl };
  });
  /* seagulls */
  function mkGull() {
    const g = new THREE.Group(), w = K.mat(0xffffff), gr = K.mat(0x9aa7b3);
    K.sph(.35, w, 0, 0, 0, g).scale.set(1.6, .8, .8); K.sph(.2, w, -.5, .15, 0, g); const bk = K.mesh(new THREE.ConeGeometry(.07, .3, 5), K.mat(0xffa030), -.78, .12, 0, g); bk.rotation.z = Math.PI / 2;
    K.sph(.04, K.mat(0x1c1c26), -.6, .22, .12, g); K.sph(.04, K.mat(0x1c1c26), -.6, .22, -.12, g);
    const wings = []; for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(0, .1, s * .2); g.add(p); K.box(.5, .06, .9, gr, 0, 0, s * .45, p); K.box(.35, .06, .5, K.mat(0x1c1c26), .05, 0, s * 1.05, p); wings.push(p); }
    g.userData.wings = wings; g.scale.setScalar(1.3); g.visible = false; scene.add(g); return g;
  }
  const gulls = LAY.gull.map(mkGull);
  const coinM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.3, .3, .08, 14), K.mat(P.gold, { roughness: .35, metalness: .4, emissive: 0x9a5c00, emissiveIntensity: .35 }), NC); scene.add(coinM);
  const hs = new THREE.Shape(); hs.moveTo(0, -.35); hs.bezierCurveTo(.5, 0, .4, .4, 0, .2); hs.bezierCurveTo(-.4, .4, -.5, 0, 0, -.35);
  const hearts = LAY.hearts.map(function (c) { const m = K.mesh(new THREE.ExtrudeGeometry(hs, { depth: .15, bevelEnabled: false }), K.mat(0xff4f6d, { emissive: 0xff2040, emissiveIntensity: .3 }), c.x, c.y, 0); m.scale.setScalar(1.6); scene.add(m); return m; });
  /* Nana with a jetpack made of two flasks */
  const nana = K.granny(); scene.add(nana);
  const pack = new THREE.Group(); pack.position.set(-.36, .95, 0); nana.userData.body.add(pack); const flames = [];
  for (const z of [-.15, .15]) { K.cyl(.13, .13, .6, 8, K.mat(0xd9dee5, { metalness: .4, roughness: .4 }), 0, 0, z, pack); K.cyl(.14, .14, .14, 8, K.mat(0xff4f5e), 0, .3, z, pack); const fl = new THREE.Mesh(new THREE.ConeGeometry(.12, .7, 7), new THREE.MeshBasicMaterial({ color: 0xffb347 })); fl.position.set(0, -.65, z); fl.rotation.x = Math.PI; pack.add(fl); flames.push(fl); }
  const D = new THREE.Object3D(); D.rotation.order = 'YXZ'; const V = new THREE.Vector3(); let vt = 0, flash = 0;

  L.scene = scene; L.camera = cam;
  L.reset = function () { L.S = newState(); flash = 0; };
  L.step = function (inp) { step(L.S, !!(inp.keys && (inp.keys.Space || inp.keys.ArrowUp || inp.keys.KeyW)), false); if (G.invincible && L.S.hp < 1) L.S.hp = 1; };
  L.progress = function () { return clamp(L.S.x / LEN, 0, 1); };
  L.makeBot = function (kind, round, Q) { return makeBot(L, kind, round, Q); };
  L.warp = function (pr) { L.S.x = pr * LEN; LAY.gull.forEach(function (d, i) { if (d.x < L.S.x) L.S.g[i].st = 3; }); };
  L.causeText = function () { return { zap: 'ZAPPED BY AN ELECTRIC BAR', gull: 'HIT BY A SEAGULL' }[L.S.cause] || ''; };
  L.tip = function () { for (const q of L.S.g) if (q.st === 1) return 'SEAGULL: IT FLIES AT THE HEIGHT WHERE THE SIGN STOPS'; for (const z of LAY.zap) if (z.per && z.x > L.S.x && z.x - L.S.x < 20) return 'BLINKING BAR: GO THROUGH WHILE IT IS OFF'; return ''; };
  function event(k) {
    if (k === 'coin') { G.tone(1320, .06, 'square', .05); G.tone(1760, .08, 'square', .04); }
    else if (k === 'heart') { G.tone(660, .1, 'square', .08); G.tone(990, .18, 'square', .08); }
    else if (k === 'hit') { flash = .35; G.noise(.3, .3, 700); G.tone(180, .3, 'sawtooth', .12, 60); }
    else if (k === 'warn') G.tone(880, .12, 'square', .06);
    else if (k === 'gull') G.tone(1200, .25, 'triangle', .07, 700);
  }
  L.sync = function (dt) {
    const S = L.S; vt += dt; for (const e of S.fx) event(e); S.fx.length = 0; if (flash > 0) flash -= dt;
    G.hum(G.state === 'play' && S.hold ? .16 : 0);
    nana.position.set(S.x, S.y, 0); nana.rotation.y = 0; K.pose(nana, S.y > .02 ? 'fly' : 'run', S.y > .02 ? vt * 6 : S.x * 1.4);
    nana.visible = !(S.inv > 0 && (vt * 14 | 0) % 2 === 1);
    for (const f of flames) { f.visible = S.hold; f.scale.y = .7 + Math.random() * .6; }
    cam.position.set(S.x + 5, 4.8, 24); cam.lookAt(S.x + 5, 4.5, 0); rig.place(S.x + 4, 3, 0); clouds.position.x = S.x * .85;
    zaps.forEach(function (o, i) { const z = LAY.zap[i]; o.g.rotation.z = zapAng(z, S.t); const on = zapOn(z, S.t), warm = z.per && !on && (S.t + z.x * .37) % z.per > z.per * .85; o.b.visible = on || warm; o.gl.visible = on; o.b.scale.x = o.b.scale.z = warm ? .35 : .7 + Math.random() * .6; o.g.visible = Math.abs(z.x - S.x) < 40; });
    gulls.forEach(function (m, i) { const q = S.g[i]; m.visible = q.st === 2; if (m.visible) { m.position.set(q.x, q.y, 0); for (const w of m.userData.wings) w.rotation.x = Math.sin(vt * 18) * .7 * (w.position.z > 0 ? 1 : -1); } });
    for (let i = 0; i < NC; i++) { const c = LAY.coins[i]; D.position.set(c.x, c.y, 0); D.rotation.set(Math.PI / 2, vt * 3 + i * .3, 0); D.scale.setScalar(S.got[i] || Math.abs(c.x - S.x) > 40 ? 0 : 1); D.updateMatrix(); coinM.setMatrixAt(i, D.matrix); }
    coinM.instanceMatrix.needsUpdate = true;
    hearts.forEach(function (m, i) { m.visible = !S.hg[i]; m.rotation.y = vt * 2.5; });
  };
  L.hud = function (ctx) {
    const S = L.S; K.topHud(ctx, '2 JETPACK NANA', L.progress(), S.hp, 'COINS', S.coins);
    for (const q of S.g) if (q.st === 1) {
      V.set(S.x, q.y, 0).project(cam); const y = (1 - V.y) * 360, lock = q.t >= .6, on = lock || (vt * 8 | 0) % 2 === 0;
      if (on) { ctx.fillStyle = lock ? '#ff4f5e' : '#ffc62e'; ctx.beginPath(); ctx.moveTo(1250, y - 30); ctx.lineTo(1250, y + 30); ctx.lineTo(1196, y); ctx.fill(); K.text2d(ctx, '!', 1236, y + 14, 4, '#ffffff', { align: 'center' }); }
    }
    if (flash > 0) { ctx.fillStyle = 'rgba(255,60,80,' + (flash * 1.2).toFixed(2) + ')'; ctx.fillRect(0, 0, 1280, 16); ctx.fillRect(0, 704, 1280, 16); ctx.fillRect(0, 0, 16, 720); ctx.fillRect(1264, 0, 16, 720); }
  };
  return L;
}

LEVELS[1] = {
  name: 'JETPACK NANA', color: '#5fd8f5', create: create,
  controls: ['HOLD SPACE: FLY UP', 'LET GO: FALL', 'P OR ESC: PAUSE'],
  rules: ['BARS HURT. SOME SPIN, SOME BLINK OFF', 'A SIGN AT THE RIGHT EDGE MEANS A SEAGULL', '3 HEARTS. REACH THE FINISH FLAG'],
  music: { bpm: 140, bass: [45, 0, 45, 52, 0, 52, 48, 0, 43, 0, 43, 50, 0, 50, 47, 0, 41, 0, 41, 48, 0, 48, 45, 0, 43, 0, 43, 47, 0, 50, 52, 0], lead: [69, 72, 76, 0, 74, 72, 0, 69, 67, 71, 74, 0, 72, 71, 0, 67, 65, 69, 72, 0, 71, 69, 0, 65, 67, 71, 74, 0, 76, 0, 0, 0] }
};
})();
