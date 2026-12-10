/* NANA GOES FERAL level 3: Hill Run. Side view: Nana drives a little red car over farmland hills.
   The car is one rigid body on two spring wheels over the height field H(x). step() owns the rules; sync() and hud() draw. */
(function () {
'use strict';
const DT = 1 / 60, SUB = 6, LEN = 1000, HP = 3, clamp = K.clamp, GRAV = 15, WB = .95, WR = .42, INER = .5, CP = 200;
const HEAD = [-.22, 1.42], BELLY = [[0, -.08], [1.2, .15], [-1.2, .15]];

/* ---------- the hills: gentle at first, steeper later, flat at the start and finish ---------- */
/* jump ramps: a rising kicker, a sharp drop, then a dip to land in. Hold gas in the air and she flips onto her head */
const RAMPS = []; for (let x = 140; x < LEN - 60; x += 105) RAMPS.push(x);
function kick(x) {
  for (const R of RAMPS) { const u = x - R; if (u < -12 || u > 18) continue; if (u <= 0) return 2.8 * Math.pow((u + 12) / 12, 2); if (u <= 4) return 2.8 - 4.4 * u / 4; return -1.6 * Math.pow(1 - (u - 4) / 14, 2); }
  return 0;
}
function H(x) {
  const ramp = clamp(x / 60, 0, 1), end = clamp((LEN + 15 - x) / 40, 0, 1), a = (1 + x / 450) * ramp * end;
  return kick(x) * end + a * (1.2 * Math.sin(x / 11) + .55 * Math.sin(x / 5.3 + 1.7) + .14 * Math.sin(x / 2.3 + .4)) + 3.5 * Math.sin(x / 47) * ramp * end + Math.max(0, Math.min(x, LEN + 15)) * .01;
}
function dH(x) { return (H(x + .05) - H(x - .05)) / .1; }
const LAY = (function () {
  const cans = [], coins = [], flags = [];
  for (let x = 95; x < LEN - 30; x += 115) cans.push(x);
  for (let x = CP; x < LEN; x += CP) flags.push(x);
  for (let x = 30; x < LEN - 20; x += 23) for (let i = 0; i < 4; i++) { const cx = x + i * 1.6; coins.push({ x: cx, y: H(cx) + 1.3 }); }
  return { cans: cans, coins: coins, flags: flags };
})();
const NC = LAY.coins.length;

/* ---------- simulation ---------- */
function place(S, x) { S.x = x; S.a = Math.atan(dH(x)); S.y = H(x) + WR + .25; S.vx = S.vy = S.w = 0; S.fuel = 1; S.stall = 0; }
function newState() {
  const S = { t: 0, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, fuel: 1, gas: false, brake: false, gr: 0, cp: 0, hp: HP, crash: 0, stall: 0, coins: 0, got: new Uint8Array(NC), can: LAY.cans.map(function () { return 0; }),
    spin: 0, dead: false, won: false, cause: '', fx: [] };
  place(S, 4); return S;
}
function local(S, lx, ly) { const c = Math.cos(S.a), s = Math.sin(S.a); return [S.x + c * lx - s * ly, S.y + s * lx + c * ly]; }
function lose(S, why) {
  S.hp--; S.cause = why; S.fx.push('crash');
  if (S.hp <= 0) { S.dead = true; return; }
  S.crash = 1.1;
}
function step(S, gas, brake) {
  if (S.dead || S.won) return;
  S.t += DT;
  if (S.crash > 0) { S.crash -= DT; if (S.crash <= 0) { place(S, S.cp ? S.cp : 4); S.fx.push('respawn'); } return; }
  S.gas = gas && S.fuel > 0; S.brake = brake;
  const h = DT / SUB; let grounded = 0;
  for (let k = 0; k < SUB; k++) {
    const c = Math.cos(S.a), s = Math.sin(S.a); let fx = 0, fy = -GRAV, tq = 0; grounded = 0;
    const contact = function (lx, ly, r, drive) {
      const rx = c * lx - s * ly, ry = s * lx + c * ly, px = S.x + rx, py = S.y + ry, sl = dH(px), nl = Math.hypot(1, sl), nx = -sl / nl, ny = 1 / nl;
      const pen = r - (py - H(px)) * ny; if (pen <= 0) return false;
      const qx = rx - nx * r, qy = ry - ny * r, vcx = S.vx - S.w * qy, vcy = S.vy + S.w * qx, vn = vcx * nx + vcy * ny, tx = ny, ty = -nx, vt = vcx * tx + vcy * ty;
      let fn = 900 * pen - 40 * vn; if (fn < 0) fn = 0;
      let ft = -vt * (drive ? .15 : 2.5);
      if (drive) {
        if (S.gas) ft += 11 * Math.max(0, 1 - vt / 15);
        if (S.brake) ft += vt > .3 ? -14 : vt > -4 ? -5 : 0;
      }
      ft = clamp(ft, -fn * 1.1, fn * 1.1);
      const Fx = fn * nx + ft * tx, Fy = fn * ny + ft * ty; fx += Fx; fy += Fy; tq += qx * Fy - qy * Fx; return true;
    };
    if (contact(-WB, 0, WR, true)) grounded++;
    if (contact(WB, 0, WR, true)) grounded++;
    for (const b of BELLY) contact(b[0], b[1], .12, false);
    if (!grounded) { if (S.gas) tq += 10; if (S.brake) tq -= 9; tq -= S.w * .5; }
    S.vx += fx * h; S.vy += fy * h; S.w += tq / INER * h; S.w = clamp(S.w, -7, 7);
    S.x += S.vx * h; S.y += S.vy * h; S.a += S.w * h;
  }
  S.gr = grounded; S.spin += S.vx * DT / WR;
  if (S.gas) S.fuel = Math.max(0, S.fuel - DT / 19);
  if (S.x < -2) { S.x = -2; S.vx = Math.max(0, S.vx); }
  const hd = local(S, HEAD[0], HEAD[1]);
  if (hd[1] < H(hd[0]) + .05) { lose(S, 'crash'); return; }
  if (S.fuel <= 0 && Math.hypot(S.vx, S.vy) < .6) { S.stall += DT; if (S.stall > 2) { lose(S, 'fuel'); return; } } else S.stall = 0;
  for (const f of LAY.flags) if (S.x >= f && S.cp < f) { S.cp = f; S.fx.push('flag'); }
  LAY.cans.forEach(function (cx, i) { if (!S.can[i] && Math.abs(cx - S.x) < 1.4) { S.can[i] = 1; S.fuel = 1; S.fx.push('fuel'); } });
  for (let i = 0; i < NC; i++) { const q = LAY.coins[i]; if (!S.got[i] && Math.abs(q.x - S.x) < 1.2 && Math.abs(q.y - S.y - .5) < 1.4) { S.got[i] = 1; S.coins++; S.fx.push('coin'); } }
  if (S.x >= LEN) { S.won = true; S.fx.push('win'); }
}

/* ---------- autopilots. good: keeps the car level in the air and backs off gas before a wheelie flips it.
   naive: the same idea but late and clumsy. none / hold: nothing / gas held the whole way ---------- */
function makeBot(L, kind, round) {
  if (kind === 'none') return function () { return { keys: {} }; };
  if (kind === 'hold') return function () { return { keys: { Space: true } }; };
  const naive = kind === 'naive', rr = K.rng(900 + round * 17), lag = [], DL = naive ? 14 : 0; let lapse = 0;
  return function () {
    const S = L.S; lag.push({ a: S.a, gr: S.gr, rel: S.a - Math.atan(dH(S.x)), w: S.w }); if (lag.length > DL + 1) lag.shift(); const v = lag[0];
    if (lapse > 0) { lapse--; return { keys: { Space: true } }; }
    if (naive && rr() < .004) { lapse = 30; }
    let gas = true, brake = false;
    if (!v.gr) { const p = v.a + v.w * .25; if (p > .3) { gas = false; brake = true; } else if (p < -.35) gas = true; else gas = p < 0; }
    else if (v.rel + v.w * .2 > (naive ? .7 : .45)) gas = false;
    return { keys: { Space: gas, KeyB: brake } };
  };
}

/* ---------- the level ---------- */
function create(G) {
  const L = {}, scene = new THREE.Scene(), P = K.PAL, r = K.rng(31), X0 = -40, X1 = LEN + 90;
  scene.background = K.skyTex([[0, '#2a86e6'], [.45, '#6cc4ff'], [.8, '#bfe9ff'], [1, '#f2fbff']]); scene.fog = new THREE.Fog(0xcdeeff, 110, 560);
  const cam = new THREE.PerspectiveCamera(38, 16 / 9, 1, 1200), rig = K.art.light(scene, 26, [-.4, 1, .7], { ground: 0x86b85e, hemi: 1.05, sun: 2.4 });
  const A = K.art, ss = A.ss;
  /* ---------- scenery in Dead Weight's style: every facet its own tone, hand-cut rocks and foliage, baked in 100 m chunks ---------- */
  /* farmland height behind the track: it blends out of the hill into soft rolling fields */
  function MH(x, z) { const b = H(x) * .55 + 1.5 + 2.8 * Math.sin(x / 31 + z / 17) + 1.7 * Math.sin(x / 13 - z / 9 + 1) + (-z - 3) * .07; return H(x) + (b - H(x)) * ss(-3, -22, z); }
  /* where the flower fields and wheat fields lie: [x0, x1, z0, z1, kind] */
  const FIELDS = []; for (let x = X0 + 20; x < X1 - 30; x += 70 + r() * 50) FIELDS.push([x, x + 26 + r() * 22, -13 - r() * 4, -30 - r() * 10, r() < .6 ? 'tulip' : r() < .5 ? 'wheat' : 'plough']);
  const inField = function (x, z) { for (const f of FIELDS) if (x > f[0] - 3 && x < f[1] + 3 && z < f[2] + 3 && z > f[3] - 3) return true; return false; };

  (function () {
    for (let c0 = X0; c0 < X1; c0 += 100) {
      const c1 = Math.min(X1, c0 + 100), pos = [], col = [], STEP = .5;
      /* the track and its verges: mown grass stripes, a dusty dirt road with two worn ruts */
      const rows = [[3, 'g'], [1.75, 'e'], [1.45, 'd'], [.8, 'r'], [.45, 'd'], [-.45, 'r'], [-.8, 'd'], [-1.45, 'e'], [-1.75, 'g'], [-3, null]];
      for (let x = c0; x < c1; x += STEP) {
        const x2 = x + STEP, h1 = H(x), h2 = H(x2), stripe = Math.floor(x / 2.5) % 2;
        for (let i = 0; i < rows.length - 1; i++) {
          const k = rows[i][1], hex = k === 'g' ? (stripe ? 0x7fcf5a : 0x6cc24e) : k === 'e' ? 0x9cc65a : k === 'd' ? 0xe6c07e : 0xc99a5e, za = rows[i][0], zb = rows[i + 1][0];
          A.quad(pos, col, [x, h1, za], [x2, h2, za], [x2, h2, zb], [x, h1, zb], hex, .05, r);
        }
        /* the cliff face: soil strata with wavy edges and a little relief */
        const D = [0, .3, 1.1, 2.4, 3.6, 5.2, 6.6, 8.6, 10.5, 13, 17, 24, 34], SC = [0x5fae4a, 0x8f5f34, 0xd08a48, 0xeab46a, 0xc0653a, 0xe09a55, 0x9a6448, 0xd4a070, 0xb98a62, 0x8a5a3a, 0x7a4f35, 0x6a4430];
        const bd = function (j, xx) { if (j === 0) return 0; const g = D[j + 1] ? Math.min(D[j + 1] - D[j], D[j] - D[j - 1]) : 2; return D[j] + Math.min(.45, g * .38) * (Math.sin(xx * (.35 + j * .07) + j * 1.7) * .7 + Math.sin(xx * 1.3 + j) * .3); };
        const rz = function (j, xx) { return j === 0 ? 3 : 3 + .2 * Math.sin(xx * 1.1 + j * 1.9) * Math.sin(xx * .37 + j); };
        for (let j = 0; j < D.length - 1; j++) {
          const a1 = bd(j, x), a2 = bd(j, x2), b1 = bd(j + 1, x), b2 = bd(j + 1, x2);
          A.quad(pos, col, [x, h1 - b1, rz(j + 1, x)], [x2, h2 - b2, rz(j + 1, x2)], [x2, h2 - a2, rz(j, x2)], [x, h1 - a1, rz(j, x)], SC[j], .045, r);
        }
      }
      /* the meadow behind the track */
      const ZS = [-3, -4.2, -5.6, -7.2, -9, -11, -13.5, -16.5, -20, -24, -29, -35, -42, -50, -60, -72, -86];
      for (let x = c0; x < c1; x += 2) for (let j = 0; j < ZS.length - 1; j++) {
        const za = ZS[j], zb = ZS[j + 1], x2 = x + 2, n = .5 + .5 * Math.sin(x * .07 + za * .11) * Math.sin(x * .023 - za * .05);
        A.quad(pos, col, [x, MH(x, za), za], [x2, MH(x2, za), za], [x2, MH(x2, zb), zb], [x, MH(x, zb), zb], A.mix(0x5fb84a, 0xa6dc62, n), .05, r);
      }
      const ground = A.tri(pos, col); scene.add(ground);

      /* fields: rows of tulips, golden wheat or ploughed earth, laid over the meadow */
      const fp = [], fc = [];
      for (const f of FIELDS) {
        if (f[0] >= c1 || f[0] < c0) continue;
        const TUL = [0xff4f6d, 0xffd23c, 0xff8fc0, 0xffffff, 0xb18cff, 0xff8a3d];
        let row = 0;
        for (let z = f[2]; z > f[3]; z -= .9, row++) {
          const hex = f[4] === 'tulip' ? TUL[(row + (f[0] | 0)) % TUL.length] : f[4] === 'wheat' ? (row % 2 ? 0xf2c94c : 0xe7b53a) : (row % 2 ? 0x8a5a34 : 0xa8723f);
          for (let x = f[0]; x < f[1]; x += 2) { const x2 = Math.min(f[1], x + 2), zz = z - .6, lift = f[4] === 'plough' ? .05 : .22;
            A.quad(fp, fc, [x, MH(x, z) + lift, z], [x2, MH(x2, z) + lift, z], [x2, MH(x2, zz) + lift, zz], [x, MH(x, zz) + lift, zz], hex, .08, r); }
        }
      }
      if (fp.length) scene.add(A.tri(fp, fc));

      /* things standing on the land */
      const g = new THREE.Group(), far = new THREE.Group();
      /* grass tufts and flowers along the front lip and the verges */
      for (let x = c0; x < c1; x += .45) { A.tuft(r, g, x + r() * .3, H(x), 2.75 + r() * .2, .9 + r() * .5); if (r() < .3) A.flower(r, g, x + r() * .4, H(x), 2.2 + r() * .7); if (r() < .25) A.flower(r, g, x, H(x), -1.9 - r() * 1); }
      /* rocks bedded in the cliff */
      for (let x = c0 + r() * 5; x < c1; x += 4 + r() * 6) { const rr = .5 + r() * 1.3, m = A.m(A.rock(r, rr, r() < .5 ? 0xa9a39a : 0xdcb684), x, H(x) - 1 - r() * 11, 3.15, g); m.scale.z = .6; m.castShadow = false; }
      /* fence along the back of the road */
      for (let x = c0; x < c1; x += 2.5) { const y = MH(x, -3.6), y2 = MH(x + 2.5, -3.6), a = Math.atan2(y2 - y, 2.5);
        A.m(A.paint(new THREE.BoxGeometry(.14, 1.1, .14), 0xf4efe2, .06, r), x, y + .55, -3.6, g);
        for (const hy of [.45, .85]) { const rail = A.m(A.paint(new THREE.BoxGeometry(2.6, .1, .06), 0xf4efe2, .06, r), x + 1.25, (y + y2) / 2 + hy, -3.6, g); rail.rotation.z = a; } }
      /* trees, bushes, rocks and flowers on the meadow */
      for (let i = 0; i < 26; i++) { const x = c0 + r() * 100, z = -6 - r() * 50; if (inField(x, z)) continue; const y = MH(x, z) - .1, s = .9 + r() * .8;
        const t = z < -30 && r() < .6 ? A.pine(r, s * 1.2) : A.tree(r, s, r() < .2 ? [0x2f8a5a, 0x3fbf8a, 0x9be3b0] : r() < .15 ? [0xd9802f, 0xf2a93b, 0xffd56b] : undefined);
        t.position.set(x, y, z); t.rotation.y = r() * 6; (z < -20 ? far : g).add(t); }
      for (let i = 0; i < 9; i++) { const x = c0 + r() * 100, z = -7 - r() * 10; if (inField(x, z)) continue; const t = A.tree(r, .8 + r() * .5); t.position.set(x, MH(x, z) - .1, z); g.add(t); }
      for (let i = 0; i < 22; i++) { const x = c0 + r() * 100, z = -4.5 - r() * 14; if (inField(x, z)) continue; const b = A.bush(r, .9 + r() * .6, r() < .3 ? 0x5fa84a : 0x3fae5a); b.position.set(x, MH(x, z), z); g.add(b); }
      for (let i = 0; i < 40; i++) { const x = c0 + r() * 100, z = -4 - r() * 12; if (!inField(x, z)) A.flower(r, g, x, MH(x, z), z); }
      for (let i = 0; i < 6; i++) { const x = c0 + r() * 100, z = -5 - r() * 20, rr = .3 + r() * .7; A.m(A.rock(r, rr, 0xb3aca0), x, MH(x, z) + rr * .3, z, g); }
      /* sheep in the near meadow */
      for (let i = 0; i < 3; i++) { const x = c0 + r() * 100, z = -5 - r() * 5; if (inField(x, z)) continue; const s = new THREE.Group(), y = MH(x, z);
        for (let k = 0; k < 5; k++) A.m(A.paint(new THREE.IcosahedronGeometry(.32, 1), 0xfbfbf6, .05, r), (k % 3 - 1) * .3, .72 + (k > 2 ? .22 : 0), (k % 2 - .5) * .25, s);
        A.m(A.paint(new THREE.IcosahedronGeometry(.2, 0), 0x2a2333, .05, r), .55, .82, 0, s); for (const lx of [-.25, .25]) for (const lz of [-.14, .14]) A.m(A.paint(new THREE.BoxGeometry(.08, .42, .08), 0x2a2333, 0, r), lx, .21, lz, s);
        s.position.set(x, y, z); s.rotation.y = r() * 6; g.add(s); }
      /* a farm: a red barn with white trim, a farmhouse with a chimney, a silo */
      { const x = c0 + 25 + r() * 50, z = -24 - r() * 8; if (!inField(x, z)) { const y = MH(x, z) - .3, f = new THREE.Group();
        A.m(A.paint(new THREE.BoxGeometry(8, 5, 6), 0xd9493f, .05, r), 0, 2.5, 0, f);
        const roof = A.m(A.paint(new THREE.CylinderGeometry(4.4, 4.4, 6.4, 4, 1, false, 0, Math.PI), 0x5a3a3a, .06, r), 0, 5, 0, f); roof.rotation.x = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.scale.set(1, 1, .55);
        A.m(A.paint(new THREE.BoxGeometry(3, 3.4, .2), 0xf4efe2, .04, r), 0, 1.7, 3.05, f); A.m(A.paint(new THREE.BoxGeometry(2.4, 2.9, .22), 0xb3362f, .04, r), 0, 1.5, 3.08, f);
        for (const s of [-1, 1]) { const b = A.m(A.paint(new THREE.BoxGeometry(.18, 3.4, .24), 0xf4efe2, 0, r), s * .6, 1.5, 3.12, f); b.rotation.z = s * .7; }
        A.m(A.paint(new THREE.BoxGeometry(8.2, .25, 6.2), 0xf4efe2, 0, r), 0, 5, 0, f);
        A.m(A.paint(new THREE.CylinderGeometry(1.6, 1.6, 9, 10), 0xc9d2dc, .05, r), 6, 4.5, -1, f); A.m(A.paint(new THREE.SphereGeometry(1.65, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x8a9aa8, .05, r), 6, 9, -1, f);
        const hx = -10; A.m(A.paint(new THREE.BoxGeometry(6, 3.6, 5), 0xfff3d6, .04, r), hx, 1.8, 0, f);
        const hr = A.m(A.paint(new THREE.ConeGeometry(4.6, 2.6, 4), 0x3f7fb8, .06, r), hx, 4.9, 0, f); hr.rotation.y = Math.PI / 4; hr.scale.z = .8;
        A.m(A.paint(new THREE.BoxGeometry(.8, 1.8, .8), 0xb8643a, .05, r), hx + 1.6, 5.4, -.8, f);
        for (const wx of [-1.6, 1.6]) { A.m(A.paint(new THREE.BoxGeometry(1.1, 1, .1), 0x9fd8ff, 0, r), hx + wx, 2.2, 2.52, f); A.m(A.paint(new THREE.BoxGeometry(1.3, .14, .14), 0xffffff, 0, r), hx + wx, 1.66, 2.56, f); }
        A.m(A.paint(new THREE.BoxGeometry(1, 2, .1), 0x8a5a32, 0, r), hx, 1, 2.52, f);
        for (let k = 0; k < 4; k++) { const hb = A.m(A.paint(new THREE.CylinderGeometry(.75, .75, 1.2, 10), 0xf0cf6a, .07, r), 4 + k * 1.7, .75, 4 + (k % 2), f); hb.rotation.x = Math.PI / 2; }
        f.position.set(x, y, z); f.rotation.y = (r() - .5) * .5; far.add(f); } }
      scene.add(A.bake(g)); scene.add(A.bake(far, false));
    }

    /* far rolling hills dotted with trees, then blue mountains with snow */
    [[-120, 0x7cc95a, 10, 1], [-190, 0x8fcf7a, 18, 1.6], [-280, 0x9fd3a0, 30, 2.4]].forEach(function (lay, li) {
      const pos = [], col = [], z = lay[0], hf = function (x) { return lay[2] * (.6 + .4 * Math.sin(x * .02 / lay[3] + li) + .3 * Math.sin(x * .053 / lay[3] + li * 2)); };
      for (let x = X0 - 300; x < X1 + 300; x += 6) for (const [za, zb] of [[z + 8, z], [z, z - 30]]) {
        const ya = za === z ? hf(x) : -5, yb = zb === z ? hf(x) : -5, ya2 = za === z ? hf(x + 6) : -5, yb2 = zb === z ? hf(x + 6) : -5;
        A.quad(pos, col, [x, ya, za], [x + 6, ya2, za], [x + 6, yb2, zb], [x, yb, zb], lay[1], .05, r);
      }
      const m = A.tri(pos, col); m.receiveShadow = false; scene.add(m);
      const tg = new THREE.Group();
      for (let x = X0 - 280; x < X1 + 280; x += 7 + r() * 14) { const s = (1.6 + r() * 1.4) * lay[3], t = r() < .5 ? A.pine(r, s) : A.tree(r, s); t.position.set(x, hf(x) - .5, z - r() * 4); tg.add(t); }
      scene.add(A.bake(tg, false));
    });
    const mg = new THREE.Group();
    for (let x = X0 - 500; x < X1 + 500; x += 90 + r() * 90) {
      const h = 70 + r() * 70, rr = 60 + r() * 50, geo = A.paint(A.jit(new THREE.ConeGeometry(rr, h, 9, 4), 7, r), function (x2, y) { const k = (y / h) + .5; return k > .78 ? 0xffffff : k > .66 ? 0xdde9f5 : A.mix(0x6f8fb8, 0x9fb6d8, k); }, .06, r);
      A.m(geo, x, h / 2 - 8, -420 - r() * 60, mg);
    }
    scene.add(A.bake(mg, false));
  })();

  /* windmills: a faceted white tower and a cap; the sails turn */
  const sails = [];
  for (let c0 = X0 + 100; c0 < X1; c0 += 200) { const x = c0 + 50, z = -37.5, y = MH(x, z) - .5, tw = new THREE.Group();
    A.m(A.paint(new THREE.CylinderGeometry(1.4, 2.3, 11, 8), 0xf7f2e6, .06, r), 0, 5.5, 0, tw); A.m(A.paint(new THREE.ConeGeometry(2, 2.4, 8), 0xb8643a, .06, r), 0, 12.2, 0, tw);
    A.m(A.paint(new THREE.BoxGeometry(.8, 1.4, .1), 0x5a3a3a, 0, r), 0, .7, 2.05, tw); tw.position.set(x, y, z); scene.add(A.bake(tw, false));
    const s = new THREE.Group(); s.position.set(x, y + 11.6, z + 2.1);
    for (let i = 0; i < 4; i++) { const p = new THREE.Group(); p.rotation.z = i * Math.PI / 2; s.add(p); A.m(A.paint(new THREE.BoxGeometry(.25, 7.5, .12), 0x8a5a32, 0, r), 0, 3.9, 0, p); A.m(A.paint(new THREE.BoxGeometry(1.4, 5.5, .06), 0xfff3d6, .05, r), .8, 4.6, 0, p); }
    A.m(A.paint(new THREE.CylinderGeometry(.35, .35, .5, 8), 0x5a3a3a, 0, r), 0, 0, 0, s).rotation.x = Math.PI / 2;
    scene.add(s); sails.push(s); }
  const clouds = new THREE.Group(); scene.add(clouds);
  for (let i = 0; i < 18; i++) { const c = A.cloud(r, 14 + r() * 14); c.position.set(-200 + r() * 600, 60 + r() * 90, -380 - r() * 160); clouds.add(c); }
  /* flags, fuel cans, coins, the finish */
  const flags = LAY.flags.map(function (x) { const g = new THREE.Group(), y = H(x); g.position.set(x, y, -1.8); K.cyl(.06, .06, 3, 8, K.mat(0xf7f8fb, { metalness: .4, roughness: .3 }), 0, 1.5, 0, g); K.sph(.12, K.mat(0xffc62e, { metalness: .5, roughness: .3 }), 0, 3.05, 0, g); K.cyl(.35, .45, .25, 8, K.mat(0xb3aca0), 0, .1, 0, g); const f = K.box(1.1, .7, .05, K.mat(0xff4f5e), .55, 2.6, 0, g); g.userData.f = f; scene.add(g); return g; });
  const cans = LAY.cans.map(function (x) { const g = new THREE.Group(), red = K.mat(0xff3b4f, { roughness: .35, metalness: .2 }), dk = K.mat(0xc91f35); g.position.set(x, H(x) + .05, 0); K.box(.62, .82, .32, red, 0, .41, 0, g); for (const z of [-.165, .165]) for (const a of [-.62, .62]) { const b = K.box(.06, .82, .02, dk, 0, .41, z, g); b.rotation.z = a; } K.box(.66, .06, .36, dk, 0, .8, 0, g); for (const x2 of [-.2, 0, .2]) K.box(.06, .16, .26, K.mat(0x2a2333), x2 - .05, .9, 0, g); const sp = K.cyl(.06, .07, .22, 8, K.mat(0xffd23c, { metalness: .5, roughness: .3 }), .24, .9, 0, g); sp.rotation.z = -.5; const glow = K.mesh(new THREE.TorusGeometry(.75, .04, 6, 24), new THREE.MeshBasicMaterial({ color: 0xfff2a0, transparent: true, opacity: .55 }), 0, .45, 0, g); glow.castShadow = false; scene.add(g); return g; });
  const coinM = new THREE.InstancedMesh(new THREE.LatheGeometry([[0, -.05], [.28, -.05], [.32, -.025], [.32, .025], [.28, .05], [.2, .05], [.18, .03], [0, .03]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 16), K.mat(0xffc62e, { roughness: .28, metalness: .55, emissive: 0xb86a00, emissiveIntensity: .35 }), NC); scene.add(coinM);
  (function () { const g = new THREE.Group(), y = H(LEN); for (const z of [-2, 2]) K.box(.4, 4.5, .4, K.mat(0xffffff), LEN, y + 2.25, z, g); for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) K.box(.1, .5, .44, K.mat((i + j) % 2 ? 0x1c1c26 : 0xffffff), LEN, y + 4.2 - j * .5, -2 + i * .44, g); scene.add(K.bake(g)); })();

  /* Nana's little red car */
  const car = new THREE.Group(); scene.add(car);
  const sh = new THREE.Shape(); sh.moveTo(-1.35, .05); sh.lineTo(1.35, .05); sh.quadraticCurveTo(1.46, .25, 1.4, .45); sh.quadraticCurveTo(1.2, .6, .9, .62); sh.lineTo(.55, .62); sh.lineTo(.3, 1.0); sh.lineTo(.2, .62); sh.lineTo(-.9, .62); sh.quadraticCurveTo(-1.3, .62, -1.35, .5); sh.lineTo(-1.35, .05);
  const bodyGeo = new THREE.ExtrudeGeometry(sh, { depth: 1.3, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 2, curveSegments: 6 }); bodyGeo.translate(0, 0, -.65);
  const paint = K.mat(0xff4f5e, { roughness: .32, metalness: .15 }), chrome = K.mat(0xe8eef5, { roughness: .2, metalness: .85 }), cream = K.mat(0xfff3d6), tyre = K.mat(0x2a2333, { roughness: .9 }), dark = K.mat(0x3a2a3a);
  K.mesh(bodyGeo, paint, 0, 0, 0, car);
  for (const z of [-.73, .73]) { K.box(2.6, .09, .02, cream, 0, .34, z, car); K.box(.5, .05, .02, chrome, .55, .5, z, car); }
  K.box(.06, .34, 1.12, K.mat(0xbfe6ff, { roughness: .1, metalness: .2, transparent: true, opacity: .75 }), .3, .82, 0, car); K.box(.05, .05, 1.2, chrome, .32, 1.0, 0, car);
  for (const x of [1.47, -1.43]) { const bp = K.cyl(.075, .075, 1.5, 10, chrome, x, .17, 0, car); bp.rotation.x = Math.PI / 2; }
  K.box(.04, .2, .6, dark, 1.43, .36, 0, car); for (let i = 0; i < 4; i++) K.box(.05, .02, .6, chrome, 1.45, .29 + i * .05, 0, car);
  for (const z of [.45, -.45]) { K.sph(.12, K.mat(0xfff2a0, { emissive: 0xffe066, emissiveIntensity: .8 }), 1.4, .42, z, car); const rim = K.mesh(new THREE.TorusGeometry(.12, .025, 5, 12), chrome, 1.43, .42, z, car); rim.rotation.y = Math.PI / 2;
    K.box(.05, .14, .2, K.mat(0xff3b3b, { emissive: 0xff2020, emissiveIntensity: .6 }), -1.41, .42, z * 1.05, car); }
  for (const x of [-WB, WB]) for (const z of [-.68, .68]) { const mg = K.mesh(new THREE.TorusGeometry(WR + .08, .07, 5, 14, Math.PI), K.mat(0xd9304f, { roughness: .4 }), x, .02, z, car); }
  const ex = K.cyl(.05, .05, .35, 8, chrome, -1.45, .08, .4, car); ex.rotation.z = Math.PI / 2;
  /* luggage on the back: a strapped suitcase and a hatbox */
  K.box(.55, .42, .95, K.mat(0x8a5c32), -.95, .84, 0, car); for (const z of [-.25, .25]) K.box(.57, .44, .06, dark, -.95, .84, z, car); K.box(.18, .06, .06, chrome, -.95, 1.07, 0, car);
  K.cyl(.22, .22, .2, 12, K.mat(0xff9ac2), -.95, 1.15, .15, car); K.cyl(.23, .23, .05, 12, K.mat(0xffe066), -.95, 1.26, .15, car);
  const wheels = [];
  for (const x of [-WB, WB]) for (const z of [-.62, .62]) { const w = new THREE.Group(); w.position.set(x, 0, z); car.add(w);
    const t = K.cyl(WR, WR, .26, 16, tyre, 0, 0, 0, w); t.rotation.x = Math.PI / 2;
    const tr = K.mesh(new THREE.TorusGeometry(WR - .02, .045, 4, 16), tyre, 0, 0, z > 0 ? .13 : -.13, w);
    const hc = K.cyl(.24, .24, .28, 12, cream, 0, 0, 0, w); hc.rotation.x = Math.PI / 2;
    const cc = K.cyl(.07, .07, .3, 8, K.mat(0xff4f5e), 0, 0, 0, w); cc.rotation.x = Math.PI / 2;
    for (let k = 0; k < 5; k++) { const sp = K.box(.04, .2, .29, chrome, 0, 0, 0, w); sp.rotation.z = k * Math.PI * 2 / 5; sp.position.set(Math.sin(k * 1.2566) * .1, Math.cos(k * 1.2566) * .1, 0); }
    wheels.push(w); }
  const nana = K.granny(); nana.scale.setScalar(.85); nana.position.set(-.25, .12, 0); car.add(nana); K.pose(nana, 'sit');
  const scarf = K.box(.5, .08, .12, K.mat(0xffe066), -.75, 1.25, .12, car);
  const D = new THREE.Object3D(); D.rotation.order = 'YXZ'; let vt = 0, flash = 0, cy = 0, cz = 20;

  L.scene = scene; L.camera = cam;
  L.reset = function () { L.S = newState(); flash = 0; cy = L.S.y; cz = 20; };
  L.step = function (inp) { const k = inp.keys || {}; step(L.S, !!(k.Space || k.ArrowRight || k.KeyW || k.ArrowUp), !!(k.KeyB || k.ArrowLeft || k.KeyS || k.ArrowDown)); if (G.invincible && L.S.hp < 1) L.S.hp = 1; };
  L.progress = function () { return clamp(L.S.x / LEN, 0, 1); };
  L.makeBot = function (kind, round, Q) { return makeBot(L, kind, round, Q); };
  L.warp = function (pr) { const x = pr * LEN; place(L.S, x); for (const f of LAY.flags) if (f <= x) L.S.cp = f; };
  L.causeText = function () { return { crash: 'LANDED ON HER HEAD', fuel: 'OUT OF FUEL' }[L.S.cause] || ''; };
  L.tip = function () { const S = L.S; if (!S.gr && S.a > .35) return 'TOO FAR BACK: TAP B'; if (!S.gr && S.a < -.35) return 'NOSE DOWN: HOLD SPACE'; return ''; };
  function event(k) {
    if (k === 'coin') { G.tone(1320, .06, 'square', .05); G.tone(1760, .08, 'square', .04); }
    else if (k === 'fuel') { G.tone(520, .1, 'square', .08); G.tone(780, .16, 'square', .08); }
    else if (k === 'flag') { G.tone(660, .12, 'square', .08); G.tone(880, .12, 'square', .08); G.tone(1100, .2, 'square', .08); }
    else if (k === 'crash') { flash = .5; G.noise(.5, .35, 400); G.tone(200, .4, 'sawtooth', .12, 60); }
  }
  L.sync = function (dt) {
    const S = L.S; vt += dt; for (const e of S.fx) event(e); S.fx.length = 0; if (flash > 0) flash -= dt;
    G.hum(G.state === 'play' && S.gas && S.crash <= 0 ? .12 + Math.min(.15, Math.abs(S.vx) * .01) : 0);
    car.position.set(S.x, S.y, 0); car.rotation.z = S.a + (S.crash > 0 ? (1.1 - S.crash) * 3 : 0);
    for (const w of wheels) w.rotation.z = -S.spin;
    car.visible = !(S.crash > 0 && (vt * 10 | 0) % 2);
    scarf.rotation.y = Math.sin(vt * 12) * .3;
    const sp = Math.hypot(S.vx, S.vy); cy += (S.y + 1.5 - cy) * Math.min(1, dt * 3); cz += (20 + sp * .5 - cz) * Math.min(1, dt * 2);
    cam.position.set(S.x + 5, cy + 2.4, cz); cam.lookAt(S.x + 5, cy, 0); rig.place(S.x + 4, S.y, 0); clouds.position.x = S.x * .85;
    for (const s of sails) s.rotation.z = vt * .6;
    flags.forEach(function (g, i) { g.userData.f.material.color.set(S.cp >= LAY.flags[i] ? 0x58c26a : 0xff4f5e); });
    cans.forEach(function (g, i) { g.visible = !S.can[i]; g.rotation.y = Math.sin(vt * 2) * .4; });
    for (let i = 0; i < NC; i++) { const c = LAY.coins[i]; D.position.set(c.x, c.y, 0); D.rotation.set(Math.PI / 2, vt * 3 + i * .3, 0); D.scale.setScalar(S.got[i] || Math.abs(c.x - S.x) > 45 ? 0 : 1); D.updateMatrix(); coinM.setMatrixAt(i, D.matrix); }
    coinM.instanceMatrix.needsUpdate = true;
  };
  L.hud = function (ctx) {
    const S = L.S; K.topHud(ctx, '2 HILL RUN', L.progress(), S.hp, 'COINS', S.coins);
    K.panel(ctx, 24, 120, 380, 58); K.text2d(ctx, 'FUEL', 44, 158, 2.6, '#bfe6ff', { align: 'left' });
    const low = S.fuel < .25; K.bar(ctx, 140, 134, 244, 30, S.fuel, low ? ((vt * 4 | 0) % 2 ? '#ff4f5e' : '#ffc62e') : '#7fe3a0');
    if (S.crash > 0) K.text2d(ctx, 'BACK TO THE LAST FLAG', 640, 300, 4, '#ffffff', { align: 'center' });
    if (flash > 0) { ctx.fillStyle = 'rgba(255,60,80,' + (flash * .9).toFixed(2) + ')'; ctx.fillRect(0, 0, 1280, 16); ctx.fillRect(0, 704, 1280, 16); ctx.fillRect(0, 0, 16, 720); ctx.fillRect(1264, 0, 16, 720); }
  };
  return L;
}

LEVELS[1] = {
  name: 'HILL RUN', color: '#7fe3a0', create: create,
  controls: ['HOLD SPACE: GAS', 'HOLD B: BRAKE AND REVERSE', 'IN THE AIR: SPACE TILTS BACK, B FORWARD', 'P OR ESC: PAUSE'],
  rules: ['RAMPS LAUNCH YOU. GAS IN THE AIR FLIPS YOU BACK', 'GRAB FUEL CANS BEFORE THE TANK RUNS DRY', 'A CRASH SENDS YOU BACK TO THE LAST FLAG'],
  music: { bpm: 120, bass: [43, 0, 50, 0, 47, 0, 50, 0, 48, 0, 52, 0, 50, 0, 47, 0, 43, 0, 50, 0, 47, 0, 50, 0, 45, 0, 50, 0, 50, 0, 54, 0], lead: [67, 0, 71, 74, 0, 71, 67, 0, 72, 0, 76, 79, 0, 76, 72, 0, 74, 0, 71, 67, 0, 71, 74, 0, 72, 71, 69, 0, 66, 0, 0, 0] }
};
})();
