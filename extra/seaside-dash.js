/* NANA GOES FERAL level 1: Seaside Dash. A three-lane runner along a sunny seafront, seen from behind.
   The rules live in lane/distance terms in step(); sync() and hud() only draw them. World z = -distance. */
(function () {
'use strict';
const DT = 1 / 60, LX = [-2.3, 0, 2.3], LEN = 1100, clamp = K.clamp, JV = 8.4, GRAV = 24, STAND = 1.7, LOW = .8, CARV = 7, HP = 3;
/* obstacle kinds: [bottom, top, length]. low: jump it. high: duck under it. block / train: change lane. car: a scooter driving at you */
const KIND = { low: [0, .85, .5], high: [1.05, 3, .5], block: [0, 3, 3], train: [0, 3, 14], car: [0, 1.9, 1.7] };

/* ---------- the fixed layout: every row leaves at least one way through ---------- */
const LAY = (function () {
  const r = K.rng(1101), ob = [], coins = [], hearts = [];
  const add = function (k, l, d) { const o = { k: k, l: l, to: l, d: d, y0: KIND[k][0], y1: KIND[k][1], len: KIND[k][2], ci: -1 }; ob.push(o); return o; };
  const line = function (l, d0, n, arc) { for (let i = 0; i < n; i++) coins.push({ l: l, d: d0 + i * 2, y: arc ? .9 + Math.sin(i / (n - 1) * Math.PI) * 1.5 : .9 }); };
  let d = 50, hi = 0, nc = 0;
  while (d < LEN - 45) {
    const f = d / LEN, q = r(), free = (r() * 3) | 0, o1 = (free + 1) % 3, o2 = (free + 2) % 3; let p;
    const pk = function (w) { let a = 0; for (const k in w) { a += w[k]; if (q < a) return k; } return 'one'; };
    if (d < 150) p = pk({ one: .5, alllow: .25, allhigh: .25 });
    else if (f < .4) p = pk({ one: .16, two: .18, alllow: .1, allhigh: .1, mix: .16, cars: .16, double: .14 });
    else p = pk({ two: .13, mix: .15, combo: .2, cars: .2, double: .14, alllow: .06, allhigh: .06, one: .06 });
    if (hi < 2 && f > (hi ? .66 : .33) && (p === 'one' || p === 'two')) { hearts.push({ l: free, d: d, y: 1 }); hi++; }
    if (p === 'one') { add(['low', 'high', 'block'][(r() * 3) | 0], o1, d); line(free, d - 4, 5); }
    else if (p === 'two') { add('block', o1, d); add('block', o2, d); line(free, d - 4, 5); }
    else if (p === 'alllow') { for (let l = 0; l < 3; l++) add('low', l, d); line(free, d - 4, 5, true); }
    else if (p === 'allhigh') { for (let l = 0; l < 3; l++) add('high', l, d); line(free, d - 4, 5); }
    else if (p === 'mix') { add('block', free, d); add('low', o1, d); add('high', o2, d); line(o1, d - 4, 5, true); }
    else if (p === 'combo') { add('low', free, d); add('high', free, d + 11); add('train', o1, d + 5.5); add('train', o2, d + 5.5); line(free, d + 3, 4); d += 11; }
    else if (p === 'double') { for (let l = 0; l < 3; l++) { add('low', l, d); add('low', l, d + 12); } line(free, d + 2, 5, true); d += 12; }
    else {
      /* scooters: the first one flashes its indicator and swerves into the next lane; the coins in that lane are bait */
      const a = add('car', o1, d + 35), b = add('car', free, d + 66); a.ci = nc++; b.ci = nc++;
      a.to = o1 === 1 ? (r() < .5 ? 0 : 2) : 1; b.to = r() < .5 ? free : free === 1 ? (r() < .5 ? 0 : 2) : 1;
      line(a.to, d + 6, 8); d += 64;
    }
    d += 18 - 6 * f;
  }
  return { ob: ob, coins: coins, hearts: hearts, cars: ob.filter(function (o) { return o.k === 'car'; }) };
})();
const OB = LAY.ob, NC = LAY.coins.length;

/* ---------- simulation ---------- */
function newState() {
  return { t: 0, d: 0, lane: 1, x: 0, y: 0, vy: 0, duck: 0, jb: 0, hp: HP, inv: 0, slow: 0, coins: 0, got: new Uint8Array(NC), hg: [0, 0],
    car: LAY.cars.map(function (o) { return o.d; }), cx: LAY.cars.map(function (o) { return LX[o.l]; }), dead: false, won: false, cause: '', fx: [] };
}
function speed(S) { return (12 + 5 * Math.min(1, S.d / LEN)) * (S.slow > 0 ? .6 : 1); }
function od(S, o) { return o.k === 'car' ? S.car[o.ci] : o.d; }
function ox(S, o) { return o.k === 'car' ? S.cx[o.ci] : LX[o.l]; }
function step(S, inp) {
  if (S.dead || S.won) return;
  const h = inp.hit || {};
  const tap = function (codes) { let on = false; for (const c of codes) if (h[c]) { h[c] = false; on = true; } return on; };
  if (tap(['ArrowLeft', 'KeyA'])) { S.lane = Math.max(0, S.lane - 1); S.fx.push('lane'); }
  if (tap(['ArrowRight', 'KeyD'])) { S.lane = Math.min(2, S.lane + 1); S.fx.push('lane'); }
  if (tap(['Space', 'ArrowUp', 'KeyW'])) S.jb = .16;
  if (tap(['ArrowDown', 'KeyS'])) { if (S.y > 0) S.vy = Math.min(S.vy, -15); S.duck = .65; S.jb = 0; S.fx.push('duck'); }
  const sp = speed(S); S.t += DT; S.d += sp * DT;
  S.x += clamp(LX[S.lane] - S.x, -14 * DT, 14 * DT);
  if (S.jb > 0) { S.jb -= DT; if (S.y <= 0) { S.vy = JV; S.y = .001; S.jb = 0; S.duck = 0; S.fx.push('jump'); } }
  if (S.y > 0) { S.vy -= GRAV * DT; S.y += S.vy * DT; if (S.y <= 0) { S.y = 0; S.vy = 0; } }
  if (S.duck > 0) S.duck -= DT; if (S.inv > 0) S.inv -= DT; if (S.slow > 0) S.slow -= DT;
  for (let i = 0; i < S.car.length; i++) {
    if (S.car[i] - S.d < 60) S.car[i] -= CARV * DT;
    const o = LAY.cars[i]; if (o.to !== o.l && S.car[i] - S.d < 26) S.cx[i] += clamp(LX[o.to] - S.cx[i], -6 * DT, 6 * DT);
  }
  const top = S.y + (S.duck > 0 ? LOW : STAND);
  if (S.inv <= 0) for (const o of OB) {
    const c = od(S, o); if (Math.abs(c - S.d) > o.len / 2 + .3 || Math.abs(S.x - ox(S, o)) > 1.25 || S.y >= o.y1 || top <= o.y0) continue;
    S.hp--; S.inv = 1.6; S.slow = .7; S.cause = o.k; S.fx.push('hit');
    if (S.hp <= 0) { S.dead = true; return; }
    break;
  }
  for (let i = 0; i < NC; i++) { const c = LAY.coins[i]; if (!S.got[i] && Math.abs(c.d - S.d) < .9 && Math.abs(LX[c.l] - S.x) < .9 && c.y > S.y - .3 && c.y < top + .4) { S.got[i] = 1; S.coins++; S.fx.push('coin'); } }
  LAY.hearts.forEach(function (c, i) { if (!S.hg[i] && Math.abs(c.d - S.d) < .9 && Math.abs(LX[c.l] - S.x) < .9) { S.hg[i] = 1; S.hp = Math.min(HP, S.hp + 1); S.fx.push('heart'); } });
  if (S.d >= LEN) { S.won = true; S.fx.push('win'); }
}

/* ---------- autopilots. good: looks 2 s ahead, reacts on time. naive: a first-timer, looks 1.1 s ahead, reacts late and
   sometimes freezes for a moment. none / hold: no input / jump held down ---------- */
function makeBot(L, kind, round) {
  if (kind === 'none') return function () { return { keys: {} }; };
  if (kind === 'hold') return function () { return { keys: { Space: true }, hit: { Space: true } }; };
  const naive = kind === 'naive', rr = K.rng(77 + round * 31), HZ = naive ? 1.0 : 2.0; let lapse = 0;
  function ahead(S, l, kinds) {
    let best = 1e9, bo = null; const sp = speed(S);
    for (const o of OB) {
      if (kinds.indexOf(o.k) < 0) continue;
      if (o.k === 'car') { const near = Math.abs(ox(S, o) - LX[l]) < 1.3; if (!(near || (!naive && o.to === l))) continue; } else if (o.l !== l) continue;
      const c = od(S, o);
      if (c + o.len / 2 < S.d - .3) continue;
      const t = Math.max(0, c - o.len / 2 - S.d - .3) / (sp + (o.k === 'car' ? CARV : 0));
      if (t < best) { best = t; bo = o; }
    }
    return [best, bo];
  }
  return function () {
    const S = L.S, hit = {};
    if (lapse > 0) { lapse--; return { keys: {}, hit: hit }; }
    if (naive && rr() < .004) { lapse = 24; return { keys: {}, hit: hit }; }
    const bl = [0, 1, 2].map(function (l) { return ahead(S, l, ['block', 'train', 'car'])[0]; }), cur = S.lane;
    if (bl[cur] < HZ && Math.abs(S.x - LX[cur]) < .2) {
      let best = cur;
      for (const l of [cur - 1, cur + 1, cur - 2, cur + 2]) if (l >= 0 && l < 3 && bl[l] > bl[best] + .1 && (Math.abs(l - cur) < 2 || bl[1] > .35)) best = l;
      if (best !== cur) hit[best < cur ? 'ArrowLeft' : 'ArrowRight'] = true;
    }
    const a = ahead(S, cur, ['low', 'high']);
    if (a[1]) {
      const late = naive ? rr() * .13 : 0;
      if (a[1].k === 'low' && a[0] < .2 - late && S.y <= 0) hit.Space = true;
      if (a[1].k === 'high' && a[0] < .24 - late && S.duck < .1) hit.ArrowDown = true;
    }
    return { keys: {}, hit: hit };
  };
}

/* ---------- the level ---------- */
function create(G) {
  const L = {}, scene = new THREE.Scene(), P = K.PAL, r = K.rng(9);
  scene.background = K.skyTex([[0, '#3fa6f0'], [.55, '#8fd8ff'], [1, '#e4f7ff']]); scene.fog = new THREE.Fog(0xd6f1ff, 70, 230);
  const cam = new THREE.PerspectiveCamera(58, 16 / 9, .3, 400), rig = K.sunRig(scene, 28, [-.45, 1, .35]);
  const BACK = 30, FAR = LEN + 140;

  /* promenade tiles with lane lines */
  const tile = K.tex(256, 64, function (c, w, h) {
    c.fillStyle = '#efe7d2'; c.fillRect(0, 0, w, h); c.fillStyle = '#e2d7bb';
    for (let i = 0; i < 8; i++) c.fillRect(i * 32, 0, 2, h); c.fillRect(0, 0, w, 2); c.fillRect(0, 32, w, 2);
    c.fillStyle = '#9fd3e8'; c.fillRect(93, 8, 5, 24); c.fillRect(158, 8, 5, 24);
  });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(1, (FAR + BACK) / 2.25);
  K.box(9, .4, FAR + BACK, new THREE.MeshStandardMaterial({ map: tile, roughness: .9 }), 0, -.2, -(FAR - BACK) / 2, scene);
  K.box(2.2, .5, FAR + BACK, K.mat(P.stoneShade), -5.6, -.15, -(FAR - BACK) / 2, scene);
  K.box(2.2, .5, FAR + BACK, K.mat(P.stoneShade), 5.6, -.15, -(FAR - BACK) / 2, scene);
  K.box(12, .6, FAR + BACK, K.mat(P.sand), 12.7, -.9, -(FAR - BACK) / 2, scene);
  const seaGeo = new THREE.PlaneGeometry(420, FAR + 400, 60, 140); seaGeo.rotateX(-Math.PI / 2);
  const sp = seaGeo.attributes.position; for (let i = 0; i < sp.count; i++) sp.setY(i, (r() - .5) * .35); seaGeo.computeVertexNormals();
  const sea = new THREE.Mesh(seaGeo, K.mat(P.sea, { roughness: .35, metalness: .05 })); sea.position.set(228, -1.1, -(FAR - BACK) / 2); sea.receiveShadow = true; scene.add(sea);

  /* scenery in 100 m chunks, each baked into one mesh: houses on the left; railings, palms and lamps on the right */
  const HC = [P.pink, P.lemon, P.mint, 0x9fd8ff, P.peach, P.lilac, 0xfff3e0], RC = [0xd9534f, 0x5a6ea8, 0x3f9a8a, 0xb5653a];
  function house(g, z, w) {
    const h = 4 + r() * 4.5, dep = 6, x = -6.7 - dep / 2, col = HC[(r() * HC.length) | 0], white = K.mat(0xffffff), glass = K.mat(0x5aa9d6);
    K.box(dep, h, w - .2, K.mat(col), x, h / 2, z, g);
    const sh = new THREE.Shape(); sh.moveTo(-dep / 2 - .3, 0); sh.lineTo(dep / 2 + .3, 0); sh.lineTo(0, 1.6 + r()); sh.lineTo(-dep / 2 - .3, 0);
    const roof = K.mesh(new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }), K.mat(RC[(r() * RC.length) | 0]), x, h, z - w / 2, g);
    const fl = Math.floor(h / 2.3), nw = Math.max(1, Math.floor(w / 1.9));
    for (let f = 0; f < fl; f++) for (let i = 0; i < nw; i++) {
      const zz = z - w / 2 + (i + .5) * w / nw, yy = 1.4 + f * 2.3; if (f === 0 && i === 0) { K.box(.1, 2, .9, K.mat(0x8a4b2c), x + dep / 2 + .02, 1, zz, g); continue; }
      K.box(.08, 1.1, .85, white, x + dep / 2 + .02, yy, zz, g); K.box(.1, .9, .65, glass, x + dep / 2 + .03, yy, zz, g);
    }
    if (r() < .45) { const ac = r() < .5 ? P.red : P.blue; for (let i = 0; i < 4; i++) { const a = K.box(1.1, .1, w / 4 - .02, K.mat(i % 2 ? 0xffffff : ac), x + dep / 2 + .5, 2.9, z - w / 2 + (i + .5) * w / 4, g); a.rotation.z = -.35; } }
    for (let i = 0; i < r() * 3; i++) K.box(.6, .6, .3, K.mat(0x8a8f98), x + (r() - .5) * 3, h + .5, z + (r() - .5) * w * .6, g);
  }
  for (let c0 = -BACK; c0 < FAR; c0 += 100) {
    const g = new THREE.Group();
    for (let d = c0; d < c0 + 100;) { const w = 5 + r() * 3; house(g, -(d + w / 2), w); d += w; }
    for (let d = c0; d < c0 + 100; d += 2) { K.box(.12, .9, .12, K.mat(0xffffff), 6.55, .45, -d, g); }
    K.box(.1, .1, 100, K.mat(0xffffff), 6.55, .9, -(c0 + 50), g); K.box(.08, .08, 100, K.mat(0xffffff), 6.55, .5, -(c0 + 50), g);
    for (let d = c0 + 4; d < c0 + 100; d += 18) { const p = K.palm(r); p.position.set(5.6, 0, -d); p.rotation.y = r() * 6; g.add(p); }
    for (let d = c0 + 13; d < c0 + 100; d += 18) { K.cyl(.07, .1, 4.2, 6, K.mat(0x3d5a73), -5.2, 2.1, -d, g); K.box(.9, .1, .1, K.mat(0x3d5a73), -4.8, 4.2, -d, g); K.sph(.2, K.mat(0xfff4c2, { emissive: 0xffe9a0, emissiveIntensity: .5 }), -4.4, 4.05, -d, g); }
    for (let k = 0; k < 2; k++) { const u = K.mat(P.red), bx = 9 + r() * 5, bz = -(c0 + r() * 100); K.box(.8, .05, 1.8, K.mat(0xffffff), bx, -.55, bz, g); const um = K.cyl(.02, .02, 1.8, 4, K.mat(0xffffff), bx, .3, bz, g); um.rotation.z = .2; K.cyl(.05, 1, .4, 8, u, bx - .18, 1.2, bz, g); }
    scene.add(K.bake(g));
  }
  /* islands and boats out at sea, clouds that drift with the camera */
  for (let d = 60; d < FAR; d += 170) {
    const g = new THREE.Group(), x = 70 + r() * 60, s = 7 + r() * 8;
    const hill = K.sph(s, K.mat(P.grass), x, -s * .55, -d, g); hill.scale.set(1.8, .7, 1.2); K.cyl(s * 1.7, s * 1.9, .6, 10, K.mat(P.sand), x, -.9, -d, g);
    for (let i = 0; i < 3; i++) { const p = K.palm(r); p.scale.setScalar(1.5); p.position.set(x + (r() - .5) * s, s * .05, -d + (r() - .5) * s * .6); g.add(p); }
    const bx = 30 + r() * 30, bz = -d - 60; K.box(4, .8, 1.6, K.mat(0xffffff), bx, -.6, bz, g); K.box(3.6, .3, 1.4, K.mat(0xd9534f), bx, -.95, bz, g); K.box(.12, 4, .12, K.mat(0x7a5a3a), bx, 1.6, bz, g);
    const sail = K.mesh(new THREE.ConeGeometry(1.2, 3.4, 3), K.mat(0xfff8e8), bx + .7, 1.8, bz, g); sail.scale.z = .15;
    scene.add(K.bake(g));
  }
  const clouds = new THREE.Group(); scene.add(clouds);
  for (let i = 0; i < 14; i++) { const c = K.cloud(r, 3 + r() * 3); c.position.set(-60 + r() * 160, 26 + r() * 18, -40 - r() * 200); clouds.add(c); }
  /* finish arch */
  (function () {
    const g = new THREE.Group(); for (const x of [-4.6, 4.6]) K.box(.8, 6, .8, K.mat(0xffffff), x, 3, -LEN, g);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) K.box(.8, .6, .3, K.mat((i + j) % 2 ? 0x1c1c26 : 0xffffff), -4.4 + i * .8, 5.7 - j * .6, -LEN, g);
    scene.add(K.bake(g));
  })();

  /* ---------- obstacle models, each baked once and shared ---------- */
  function tpl(build) { const g = new THREE.Group(); build(g); return K.bake(g); }
  const T = {
    low: tpl(function (g) { for (const x of [-.85, .85]) { K.box(.12, .85, .12, K.mat(0xffffff), x, .42, 0, g); K.box(.5, .08, .4, K.mat(0x3d5a73), x, .04, 0, g); } for (let i = 0; i < 6; i++) K.box(.3, .26, .12, K.mat(i % 2 ? 0xffffff : 0xff4f5e), -.75 + i * .3, .7, 0, g); }),
    high: tpl(function (g) {
      for (const x of [-1.12, 1.12]) K.cyl(.07, .07, 3, 6, K.mat(0xffffff), x, 1.5, 0, g);
      K.box(2.3, .5, .08, K.mat(0xffe066), 0, 1.75, 0, g); K.box(2.3, .06, .1, K.mat(0x3d5a73), 0, 2.02, 0, g);
      const PC = [0xff4f5e, 0x5fa8ff, 0x7fe3c0, 0xff7aa2]; for (let i = 0; i < 8; i++) { const c = K.mesh(new THREE.ConeGeometry(.13, .34, 3), K.mat(PC[i % 4]), -1 + i * .285, 1.33, 0, g); c.rotation.x = Math.PI; }
    }),
    block: tpl(function (g) {
      K.box(1.8, 1.5, 3, K.mat(0x7fe3c0), 0, 1.05, 0, g); K.box(1.84, .2, 3.04, K.mat(0xffffff), 0, 1.6, 0, g);
      for (let i = 0; i < 6; i++) K.box(2, .14, .5, K.mat(i % 2 ? 0xffffff : 0xff7aa2), 0, 2.45, -1.25 + i * .5, g);
      for (const x of [-.85, .85]) for (const z of [-1, 1]) { K.cyl(.05, .05, .7, 4, K.mat(0xffffff), x, 2, z, g); const w = K.cyl(.3, .3, .16, 10, K.mat(0x2a2333), x, .3, z, g); w.rotation.z = Math.PI / 2; }
      K.mesh(new THREE.ConeGeometry(.35, 1, 8), K.mat(0xe2a35a), 0, 2.95, 0, g).rotation.x = Math.PI; K.sph(.4, K.mat(0xff9ec0), 0, 3.55, 0, g); K.sph(.33, K.mat(0xfff3d6), 0, 3.95, 0, g);
    }),
    train: tpl(function (g) {
      const CC = [0xff4f5e, 0xffe066, 0x5fa8ff, 0x7fe3c0];
      for (let i = 0; i < 4; i++) {
        const z = -5.25 + i * 3.5, c = CC[i];
        K.box(1.8, 1.1, 3.2, K.mat(c), 0, .85, z, g); K.box(1.9, .1, 3.3, K.mat(0xffffff), 0, 2.35, z, g);
        for (const x of [-.8, .8]) { K.cyl(.05, .05, .9, 4, K.mat(0xffffff), x, 1.85, z - 1.4, g); K.cyl(.05, .05, .9, 4, K.mat(0xffffff), x, 1.85, z + 1.4, g); for (const zz of [-1.1, 1.1]) { const w = K.cyl(.32, .32, .16, 10, K.mat(0x2a2333), x, .32, z + zz, g); w.rotation.z = Math.PI / 2; } }
        if (i < 3) K.box(.2, .15, .4, K.mat(0x3d5a73), 0, .5, z + 1.75, g);
      }
      K.box(1.8, 1.2, 1.2, K.mat(0xff4f5e), 0, 2.9, 6.4, g); K.cyl(.18, .22, .9, 8, K.mat(0x2a2333), 0, 3.9, 6.6, g);
    }),
    car: tpl(function (g) {
      K.box(1, .35, 1.5, K.mat(0xff4f5e), 0, .45, 0, g); K.box(.6, .5, .5, K.mat(0x2a2333), 0, .9, -.35, g);
      for (const x of [-.45, .45]) for (const z of [-.55, .55]) { const w = K.cyl(.22, .22, .12, 10, K.mat(0x2a2333), x, .22, z, g); w.rotation.z = Math.PI / 2; }
      K.cyl(.04, .04, .9, 4, K.mat(0x9aa7b3), 0, 1, .55, g); K.box(.7, .06, .06, K.mat(0x2a2333), 0, 1.45, .55, g); K.box(.5, .35, .35, K.mat(0xc8a46a), 0, .85, .8, g);
      K.box(.55, .65, .4, K.mat(0x5a7bd6), 0, 1.45, -.3, g); K.sph(.24, K.mat(0xf6cda3), 0, 2.0, -.25, g); K.cyl(.26, .26, .1, 10, K.mat(0x6b5a3a), 0, 2.18, -.25, g); K.box(.3, .05, .2, K.mat(0x6b5a3a), 0, 2.15, -.03, g);
      K.sph(.12, K.mat(0xffffff), 0, 2.0, -.02, g);
    })
  };
  const meshes = OB.map(function (o) { const t = T[o.k], m = new THREE.Mesh(t.geometry, t.material); m.castShadow = m.receiveShadow = true; m.position.set(LX[o.l], 0, -o.d); scene.add(m); return m; });
  const lampM = K.mat(0xfff2a0, { emissive: 0xffe066, emissiveIntensity: 1 }), lamps = LAY.cars.map(function (o) { const l = K.sph(.12, lampM, 0, .7, .8); meshes[OB.indexOf(o)].add(l); return l; });
  const blinkM = new THREE.MeshBasicMaterial({ color: 0xff9a1a }), blink = LAY.cars.map(function (o) { const s = o.to > o.l ? 1 : -1, b = new THREE.Group(); K.box(.3, .3, .3, blinkM, s * .62, .62, .75, b); K.box(.25, .25, .25, blinkM, s * .62, .62, -.75, b); meshes[OB.indexOf(o)].add(b); return b; });
  const coinM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.3, .3, .08, 14), K.mat(P.gold, { roughness: .35, metalness: .4, emissive: 0x9a5c00, emissiveIntensity: .35 }), NC); coinM.castShadow = true; scene.add(coinM);
  const hs = new THREE.Shape(); hs.moveTo(0, -.35); hs.bezierCurveTo(.5, 0, .4, .4, 0, .2); hs.bezierCurveTo(-.4, .4, -.5, 0, 0, -.35);
  const heartGeo = new THREE.ExtrudeGeometry(hs, { depth: .15, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 1 }), heartMat = K.mat(0xff4f6d, { emissive: 0xff2040, emissiveIntensity: .3 });
  const hearts = LAY.hearts.map(function (c) { const m = K.mesh(heartGeo, heartMat, LX[c.l], c.y, -c.d); m.scale.setScalar(1.6); scene.add(m); return m; });
  const nana = K.granny(); scene.add(nana);
  const D = new THREE.Object3D(); D.rotation.order = 'YXZ'; let vt = 0, cx = 0, flash = 0;

  L.scene = scene; L.camera = cam;
  L.reset = function () { L.S = newState(); cx = 0; flash = 0; };
  L.step = function (inp) { step(L.S, inp); if (G.invincible && L.S.hp < 1) L.S.hp = 1; };
  L.progress = function () { return clamp(L.S.d / LEN, 0, 1); };
  L.makeBot = function (kind, round, Q) { return makeBot(L, kind, round, Q); };
  L.warp = function (pr) { L.S.d = pr * LEN; };
  L.causeText = function () { return { low: 'TRIPPED ON A BARRIER', high: 'CAUGHT IN THE BUNTING', block: 'RAN INTO A KIOSK', train: 'RAN INTO THE LAND TRAIN', car: 'HIT BY A SCOOTER' }[L.S.cause] || ''; };
  L.tip = function () {
    const S = L.S; let best = null, bd = 30;
    for (const o of OB) { const c = od(S, o) - S.d; if (o.l === S.lane && c > 0 && c < bd) { bd = c; best = o; } }
    return best ? { low: 'JUMP: SPACE', high: 'DUCK: DOWN', block: 'CHANGE LANE', train: 'CHANGE LANE', car: 'SCOOTER: WATCH ITS ORANGE INDICATOR' }[best.k] : '';
  };
  function event(k) {
    if (k === 'jump') G.tone(420, .14, 'square', .07, 820);
    else if (k === 'duck') G.tone(300, .1, 'triangle', .07, 160);
    else if (k === 'lane') G.noise(.05, .05, 2400);
    else if (k === 'coin') { G.tone(1320, .06, 'square', .05); G.tone(1760, .08, 'square', .04); }
    else if (k === 'heart') { G.tone(660, .1, 'square', .08); G.tone(990, .18, 'square', .08); }
    else if (k === 'hit') { flash = .35; G.noise(.3, .3, 500); G.tone(220, .3, 'sawtooth', .12, 80); }
  }
  L.sync = function (dt) {
    const S = L.S; vt += dt; for (const e of S.fx) event(e); S.fx.length = 0; if (flash > 0) flash -= dt;
    const z = -S.d;
    nana.position.set(S.x, S.y, z); nana.rotation.y = Math.PI / 2 + (LX[S.lane] - S.x) * -.12;
    K.pose(nana, S.y > .05 ? 'jump' : S.duck > 0 ? 'duck' : 'run', S.d * 1.15);
    nana.visible = !(S.inv > 0 && (vt * 14 | 0) % 2 === 1);
    cx += (S.x * .55 - cx) * Math.min(1, dt * 6);
    cam.position.set(cx, 3.3 + S.y * .3, z + 6.8); cam.lookAt(cx * 1.15, 1.25 + S.y * .2, z - 9); rig.place(0, 0, z - 10);
    clouds.position.z = z * .92;
    LAY.cars.forEach(function (o, i) { const m = meshes[OB.indexOf(o)]; m.position.z = -S.car[i]; m.position.x = S.cx[i]; lamps[i].visible = (vt * 6 | 0) % 2 === 0; blink[i].visible = o.to !== o.l && (vt * 5 | 0) % 2 === 0; });
    for (let i = 0; i < NC; i++) {
      const c = LAY.coins[i]; D.position.set(LX[c.l], c.y, -c.d); D.rotation.set(Math.PI / 2, vt * 3 + i * .3, 0);
      D.scale.setScalar(S.got[i] || c.d < S.d - 8 || c.d > S.d + 160 ? 0 : 1); D.updateMatrix(); coinM.setMatrixAt(i, D.matrix);
    }
    coinM.instanceMatrix.needsUpdate = true;
    hearts.forEach(function (m, i) { m.visible = !S.hg[i]; m.rotation.y = vt * 2.5; m.position.y = LAY.hearts[i].y + Math.sin(vt * 3) * .15; });
  };
  L.hud = function (ctx) {
    const S = L.S; K.topHud(ctx, '1 SEASIDE DASH', L.progress(), S.hp, 'COINS', S.coins);
    if (flash > 0) { ctx.fillStyle = 'rgba(255,60,80,' + (flash * 1.2).toFixed(2) + ')'; ctx.fillRect(0, 0, 1280, 16); ctx.fillRect(0, 704, 1280, 16); ctx.fillRect(0, 0, 16, 720); ctx.fillRect(1264, 0, 16, 720); }
  };
  return L;
}

LEVELS[0] = {
  name: 'SEASIDE DASH', color: '#ffc62e', create: create, hero: K.granny,
  controls: ['LEFT / RIGHT: CHANGE LANE', 'SPACE: JUMP     DOWN: DUCK', 'P OR ESC: PAUSE'],
  rules: ['JUMP THE LOW BARRIERS, DUCK THE BUNTING', 'SCOOTERS WITH A FLASHING LIGHT SWERVE', '3 HEARTS. REACH THE FINISH ARCH'],
  music: { bpm: 132, bass: [48, 0, 55, 0, 52, 0, 55, 0, 53, 0, 57, 0, 55, 0, 52, 0, 45, 0, 52, 0, 48, 0, 52, 0, 43, 0, 47, 0, 50, 0, 55, 0], lead: [72, 0, 76, 79, 0, 76, 72, 0, 74, 0, 77, 81, 0, 77, 74, 0, 72, 0, 76, 79, 0, 84, 81, 0, 79, 0, 77, 74, 0, 71, 0, 0] }
};
})();
