/* NANA GOES FERAL level 2: Hill Run. Side view: Nana drives a little red car over farmland hills, across broken road, mud and ice.
   The car is one rigid body on two spring wheels over the height field H(x). step() owns the rules; sync() and hud() draw.
   One mistake ends the run: fall into a gap, land on her head, or stall with an empty tank. */
(function () {
'use strict';
const DT = 1 / 60, SUB = 6, LEN = 1000, clamp = K.clamp, GRAV = 15, WB = .95, WR = .42, INER = .5, CP = 200;
const HEAD = [-.22, 1.42], BELLY = [[0, -.08], [1.2, .15], [-1.2, .15]];

/* ---------- the road ---------- */
/* jump ramps: a kicker rising to a lip. w = 0: a sharp drop and a dip to land in. w > 0: the road is washed out for w metres
   past the lip and picks up again at height hl, then eases back down. [x, w, kicker height, landing height] */
const RAMPS = [[140, 0, 2.8], [245, 4.5, 2.8, 2.4], [350, 0, 2.8], [455, 6, 2.8, 2.2], [560, 0, 2.8], [665, 6.5, 2.8, 1.8],
  /* the double: a gap, a short ledge to land on, then a small kicker and a second gap to a higher bank. Too slow falls in the first; too fast flies past the ledge into the second */
  [870, 3.5, 2.8, 2], [877.4, 3.2, 3, 3.4]];
/* broken bridges: a timber deck over a ravine from x0 to x1, with planks missing in the holes. Broken planks curl up at the near edge of a hole */
const BRIDGES = [{ x0: 296, x1: 326, holes: [[309, 313.2]] }, { x0: 506, x1: 538, holes: [[519, 523.6]] }, { x0: 714, x1: 754, holes: [[725, 729.4], [741, 745.6]] }];
/* mud slows the car hard. On ice the brakes barely bite, and holding the gas spins the wheels: tapping it keeps grip */
const MUD = [[170, 186], [270, 284], [390, 404], [598, 614], [806, 822], [930, 948]];
const ICE = [[200, 226], [420, 442], [690, 706], [830, 852]];

function sstep(a, b, v) { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function rampAt(R, x) {
  const u = x - R[0], top = R[2], w = R[1];
  if (u < -12 || u > 40) return 0;
  if (u <= 0) return top * Math.pow((u + 12) / 12, 2);
  if (!w) { if (u <= 4) return top - (top + 1.6) * u / 4; if (u <= 18) return -1.6 * Math.pow(1 - (u - 4) / 14, 2); return 0; }
  const e = w + .4, hl = R[3];
  if (u < e) return top + (hl - top) * u / e;
  return hl * (1 - sstep(e, e + 18, u));
}
function kick(x) { let k = 0; for (const R of RAMPS) k += rampAt(R, x); return k; }
/* the open hills: gentle at first, steeper later, flat at the start and finish */
function H0(x) {
  const ramp = clamp(x / 60, 0, 1), end = clamp((LEN + 15 - x) / 40, 0, 1), a = (1 + x / 450) * ramp * end;
  return kick(x) * end + a * (1.2 * Math.sin(x / 11) + .55 * Math.sin(x / 5.3 + 1.7) + .14 * Math.sin(x / 2.3 + .4)) + 3.5 * Math.sin(x / 47) * ramp * end + Math.max(0, Math.min(x, LEN + 15)) * .01;
}
/* the road itself: the hills, with each bridge deck laid straight from bank to bank */
function H(x) {
  for (const b of BRIDGES) {
    if (x <= b.x0 - 12 || x >= b.x1 + 12) continue;
    const hd = b.hd == null ? (b.hd = (H0(b.x0) + H0(b.x1)) / 2) : b.hd;
    if (x < b.x0) return H0(x) + (hd - H0(x)) * sstep(b.x0 - 12, b.x0, x);
    if (x > b.x1) return H0(x) + (hd - H0(x)) * sstep(b.x1 + 12, b.x1, x);
    let y = hd;
    for (const q of b.holes) { const u = x - q[0], w = q[1] - q[0]; if (u > -3 && u <= 0) y += .5 * Math.pow((u + 3) / 3, 2); else if (u > 0 && u < w) y += .5 * (1 - u / w); }
    return y;
  }
  return H0(x);
}
function dH(x) { return (H(x + .05) - H(x - .05)) / .1; }
/* holes in the road (no ground at all) and the ravines under them, each with its lip height and river level */
const HOLES = [], CANYONS = [];
function survey() {
  HOLES.length = CANYONS.length = 0;
  RAMPS.forEach(function (R, i) { if (R[1] > 0) { const a = R[0] + .4, b = a + R[1]; HOLES.push([a, b]); CANYONS.push({ a: a, b: b, gap: true, ledge: i === RAMPS.length - 1 }); } });
  for (const b of BRIDGES) { b.hd = null; for (const h of b.holes) HOLES.push(h); CANYONS.push({ a: b.x0, b: b.x1, bridge: b }); }
  for (const c of CANYONS) { c.lip = Math.min(H(c.a), H(c.b)); c.river = c.lip - 10; }
}
survey();
function hole(x) { for (const h of HOLES) if (x > h[0] && x < h[1]) return true; return false; }
function surf(x) { for (const m of MUD) if (x > m[0] && x < m[1]) return 1; for (const m of ICE) if (x > m[0] && x < m[1]) return 2; return 0; }
function canyonAt(x, pad) { for (const c of CANYONS) if (x > c.a - pad && x < c.b + pad) return c; return null; }
const LAY = (function () {
  const cans = [], coins = [], flags = [];
  for (let x = 95; x < LEN - 30; x += 115) { let cx = x; while (canyonAt(cx, 4) || surf(cx) || kick(cx) > .5) cx += 2; cans.push(cx); }
  for (let x = CP; x < LEN; x += CP) flags.push(x);
  for (let x = 30; x < LEN - 20; x += 23) for (let i = 0; i < 4; i++) { const cx = x + i * 1.6; if (canyonAt(cx, 1.5)) continue; coins.push({ x: cx, y: H(cx) + 1.3 }); }
  return { cans: cans, coins: coins, flags: flags };
})();
const NC = LAY.coins.length;

/* ---------- simulation ---------- */
function place(S, x) { S.x = x; S.a = Math.atan(dH(x)); S.y = H(x) + WR + .25; S.vx = S.vy = S.w = 0; S.fuel = 1; S.stall = 0; }
function newState() {
  const S = { t: 0, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, fuel: 1, gas: false, brake: false, held: 0, lg: 0, l2: 0, safe: 4, gr: 0, sf: 0, slip: 0, cp: 0, stall: 0, coins: 0, got: new Uint8Array(NC), can: LAY.cans.map(function () { return 0; }),
    spin: 0, dead: false, won: false, cause: '', fx: [] };
  place(S, 4); return S;
}
function local(S, lx, ly) { const c = Math.cos(S.a), s = Math.sin(S.a); return [S.x + c * lx - s * ly, S.y + s * lx + c * ly]; }
function lose(S, why) { S.dead = true; S.cause = why; S.fx.push(why === 'gap' ? 'fall' : 'crash'); }
function step(S, gas, brake) {
  if (S.dead || S.won) return;
  S.t += DT;
  S.gas = gas && S.fuel > 0; S.brake = brake; S.held = S.gas ? S.held + DT : 0;
  const spun = S.held > .3;                                  // gas held this long breaks the wheels loose on ice
  const h = DT / SUB; let grounded = 0, sf = 0, slip = 0;
  for (let k = 0; k < SUB; k++) {
    const c = Math.cos(S.a), s = Math.sin(S.a); let fx = 0, fy = -GRAV, tq = 0; grounded = 0;
    const contact = function (lx, ly, r, drive) {
      const rx = c * lx - s * ly, ry = s * lx + c * ly, px = S.x + rx, py = S.y + ry;
      if (hole(px)) return false;
      const sl = dH(px), nl = Math.hypot(1, sl), nx = -sl / nl, ny = 1 / nl;
      const pen = r - (py - H(px)) * ny; if (pen <= 0 || pen > .8) return false;          // deeper than that is the wall of a gap: no grip, she drops
      const g = surf(px), qx = rx - nx * r, qy = ry - ny * r, vcx = S.vx - S.w * qy, vcy = S.vy + S.w * qx, vn = vcx * nx + vcy * ny, tx = ny, ty = -nx, vt = vcx * tx + vcy * ty;
      let fn = 900 * pen - 40 * vn; if (fn < 0) fn = 0;
      let ft = -vt * (drive ? (g === 1 ? .6 : g === 2 ? .02 : .15) : (g === 2 ? .15 : 2.5));
      if (drive) {
        if (S.gas) ft += (g === 1 ? 7 : 11) * Math.max(0, 1 - vt / 15);
        if (S.brake) ft += vt > .3 ? -14 : vt > -4 ? -5 : 0;
        if (g) sf = g;
      }
      const lim = fn * (g === 2 ? (drive && spun ? .035 : .22) : 1.1);
      if (drive && g === 2 && spun) slip = 1;
      ft = clamp(ft, -lim, lim);
      const Fx = fn * nx + ft * tx, Fy = fn * ny + ft * ty; fx += Fx; fy += Fy; tq += qx * Fy - qy * Fx; return true;
    };
    if (contact(-WB, 0, WR, true)) grounded++;
    if (contact(WB, 0, WR, true)) grounded++;
    for (const b of BELLY) contact(b[0], b[1], .12, false);
    if (!grounded) { if (S.gas) tq += 10; if (S.brake) tq -= 9; tq -= S.w * .5; }
    S.vx += fx * h; S.vy += fy * h; S.w += tq / INER * h; S.w = clamp(S.w, -7, 7);
    S.x += S.vx * h; S.y += S.vy * h; S.a += S.w * h;
  }
  S.gr = grounded; S.sf = grounded ? sf : 0; S.slip = grounded && slip ? 1 : 0;
  if (grounded) { S.lg = S.x; if (grounded === 2) S.l2 = S.x; if (!canyonAt(S.x, 10) && !surf(S.x) && kick(S.x) < .3) S.safe = S.x; }
  S.spin += (S.slip ? Math.max(S.vx, 0) + 9 : S.vx) * DT / WR;
  if (S.gas) S.fuel = Math.max(0, S.fuel - DT / 19);
  if (S.x < -2) { S.x = -2; S.vx = Math.max(0, S.vx); }
  const cy = canyonAt(S.x, 1.5);
  const why = cy && cy.ledge && S.l2 < cy.a - 3.2 ? 'over' : 'gap';
  if ((cy && S.y < cy.lip - 1.4) || S.y < H(S.x) - 4) { lose(S, why); return; }
  const hd = local(S, HEAD[0], HEAD[1]);
  if (!hole(hd[0]) && hd[1] < H(hd[0]) + .05) { lose(S, cy ? why : 'flip'); return; }
  if (S.fuel <= 0 && Math.hypot(S.vx, S.vy) < .6) { S.stall += DT; if (S.stall > 2) { lose(S, 'fuel'); return; } } else S.stall = 0;
  for (const f of LAY.flags) if (S.x >= f && S.cp < f) { S.cp = f; S.fx.push('flag'); }
  LAY.cans.forEach(function (cx, i) { if (!S.can[i] && Math.abs(cx - S.x) < 1.4) { S.can[i] = 1; S.fuel = 1; S.fx.push('fuel'); } });
  for (let i = 0; i < NC; i++) { const q = LAY.coins[i]; if (!S.got[i] && Math.abs(q.x - S.x) < 1.2 && Math.abs(q.y - S.y - .5) < 1.4) { S.got[i] = 1; S.coins++; S.fx.push('coin'); } }
  if (S.x >= LEN) { S.won = true; S.fx.push('win'); }
}

/* ---------- autopilots. good: keeps the car level in the air, taps the gas on ice and comes into each gap at the speed it wants.
   naive: a first-timer: steadies the car late, and only some rounds knows the tricks (tapping on ice, easing off for the double).
   none / hold: nothing / gas held the whole way ---------- */
/* approach speeds in m/s: [from x, to x, top speed] */
const PACE = [[812, 852, 7.2], [852, 877, 7.6]];
function pace(x) { for (const c of PACE) if (x > c[0] && x < c[1]) return c[2]; return 99; }
function makeBot(L, kind, round) {
  if (kind === 'none') return function () { return { keys: {} }; };
  if (kind === 'hold') return function () { return { keys: { Space: true } }; };
  const naive = kind === 'naive', rr = K.rng(900 + round * 17), lag = [], DL = naive ? 10 : 0, knows = kind === 'blind' ? false : !naive || rr() < .6; let lapse = 0;
  return function () {
    const S = L.S; lag.push({ a: S.a, gr: S.gr, rel: S.a - Math.atan(dH(S.x)), w: S.w }); if (lag.length > DL + 1) lag.shift(); const v = lag[0];
    if (lapse > 0) { lapse--; return { keys: { Space: true } }; }
    if (naive && rr() < .003) { lapse = 25; }
    let gas = true, brake = false;
    if (!v.gr) { const p = v.a + v.w * .25; if (p > .3) { gas = false; brake = true; } else if (p < -.35) gas = true; else gas = p < 0; }
    else {
      if (v.rel + v.w * .2 > (naive ? .7 : .45)) gas = false;
      if (knows) {
        const cap = pace(S.x); if (S.vx > cap) { gas = false; if (S.vx > cap + .8) brake = true; }
        if (gas && surf(S.x) === 2 && S.held > .22) gas = false;
      }
    }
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
  /* ravines: each gap and each bridge cuts a river valley back through the meadow, widening with distance */
  const canAt = function (x) { for (const c of CANYONS) if (x > c.a && x < c.b) return c; return null; };
  const hwAt = function (c, z) { return (c.b - c.a) / 2 + Math.max(0, -z - 3) * .3; };
  const cutK = function (x, z) { let k = 0, cc = null; for (const c of CANYONS) { const q = 1 - ss(hwAt(c, z) - 1.6, hwAt(c, z) + .2, Math.abs(x - (c.a + c.b) / 2)); if (q > k) { k = q; cc = c; } } return [k, cc]; };
  function MC(x, z) { const q = cutK(x, z), m = MH(x, z); return q[0] > 0 ? m + (q[1].river - m) * q[0] : m; }
  const nearCan = function (x) { for (const c of CANYONS) if (x > c.a - 34 && x < c.b + 34) return true; return false; };
  const free = function (x, z) { return !inField(x, z) && cutK(x, z)[0] < .01; };
  /* the rock bands of a cliff, by depth below the top, and their colours */
  const BD = [0, .3, 1.1, 2.4, 3.6, 5.2, 6.6, 8.6, 10.5, 13, 17, 24, 34], BC = [0x5fae4a, 0x8f5f34, 0xd08a48, 0xeab46a, 0xc0653a, 0xe09a55, 0x9a6448, 0xd4a070, 0xb98a62, 0x8a5a3a, 0x7a4f35, 0x6a4430];
  const WOOD = [0xc98d55, 0xb87a43, 0xa86a3a, 0xd9a066];
  /* glossy surfaces: wet mud and ice */
  const mudMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .22, metalness: .05 });
  const iceMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .06, metalness: .2, emissive: 0x2a5a7a, emissiveIntensity: .12 });
  const waterMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .16, metalness: 0, transparent: true, opacity: .94 });

  (function () {
    for (let c0 = X0; c0 < X1; c0 += 100) {
      const c1 = Math.min(X1, c0 + 100), pos = [], col = [], STEP = .5, mp = [], mc = [], ip = [], ic = [], wp = [], wc = [];
      /* the track and its verges: mown grass stripes, a dusty dirt road with two worn ruts */
      const rows = [[3, 'g'], [1.75, 'e'], [1.45, 'd'], [.8, 'r'], [.45, 'd'], [-.45, 'r'], [-.8, 'd'], [-1.45, 'e'], [-1.75, 'g'], [-3, null]];
      for (let x = c0; x < c1; x += STEP) {
        const x2 = x + STEP, h1 = H(x), h2 = H(x2), stripe = Math.floor(x / 2.5) % 2, cn = canAt(x + STEP / 2), sf = surf(x + STEP / 2);
        if (cn) { A.quad(pos, col, [x, cn.river + .3, 3.05], [x2, cn.river + .3, 3.05], [x2, cn.river - 26, 3.05], [x, cn.river - 26, 3.05], A.mix(0x7a4f35, 0x5a3a2a, r()), .05, r); continue; }
        for (let i = 0; i < rows.length - 1; i++) {
          const k = rows[i][1], za = rows[i][0], zb = rows[i + 1][0];
          const hex = sf === 1 ? (k === 'g' ? (stripe ? 0x7f9a45 : 0x718c3e) : k === 'e' ? 0x7a5a32 : k === 'd' ? 0x6b4428 : 0x553420)
            : sf === 2 ? (k === 'g' ? (stripe ? 0xf4f9ff : 0xe6f1fb) : k === 'e' ? 0xd6ebf8 : k === 'd' ? 0xc4e2f4 : 0xb2d8f0)
            : (k === 'g' ? (stripe ? 0x7fcf5a : 0x6cc24e) : k === 'e' ? 0x9cc65a : k === 'd' ? 0xe6c07e : 0xc99a5e);
          A.quad(pos, col, [x, h1, za], [x2, h2, za], [x2, h2, zb], [x, h1, zb], hex, .05, r);
        }
        /* wet mud: dark glossy slurry with puddles; ice: a pale sheet with white streaks */
        if (sf) { const Z = [1.55, .9, .3, -.3, -.9, -1.55], arr = sf === 1 ? [mp, mc] : [ip, ic], lift = sf === 1 ? .03 : .04;
          for (let q = 0; q < Z.length - 1; q++) { const hex = sf === 1 ? (r() < .25 ? 0x9a7650 : r() < .5 ? 0x6b4428 : 0x553420) : (r() < .2 ? 0xffffff : r() < .5 ? 0xb8e6ff : 0x9fd8fa);
            A.quad(arr[0], arr[1], [x, h1 + lift, Z[q]], [x2, h2 + lift, Z[q]], [x2, h2 + lift, Z[q + 1]], [x, h1 + lift, Z[q + 1]], hex, .04, r); } }
        /* the cliff face: soil strata with wavy edges and a little relief */
        const D = BD, SC = BC;
        const bd = function (j, xx) { if (j === 0) return 0; const g = D[j + 1] ? Math.min(D[j + 1] - D[j], D[j] - D[j - 1]) : 2; return D[j] + Math.min(.45, g * .38) * (Math.sin(xx * (.35 + j * .07) + j * 1.7) * .7 + Math.sin(xx * 1.3 + j) * .3); };
        const rz = function (j, xx) { return j === 0 ? 3 : 3 + .2 * Math.sin(xx * 1.1 + j * 1.9) * Math.sin(xx * .37 + j); };
        for (let j = 0; j < D.length - 1; j++) {
          const a1 = bd(j, x), a2 = bd(j, x2), b1 = bd(j + 1, x), b2 = bd(j + 1, x2);
          A.quad(pos, col, [x, h1 - b1, rz(j + 1, x)], [x2, h2 - b2, rz(j + 1, x2)], [x2, h2 - a2, rz(j, x2)], [x, h1 - a1, rz(j, x)], SC[j], .045, r);
        }
      }
      /* the walls of each ravine where the road breaks off: rock bands, roughly hewn */
      for (const c of CANYONS) for (const e of [[c.a, 1], [c.b, -1]]) {
        const wx = e[0], sg = e[1]; if (wx < c0 || wx >= c1) continue;
        const top = H(wx), ZW = [3.05, 1.8, .6, -.6, -1.8, -3.05], bx = function (y, z) { return wx + sg * (.08 + .16 * Math.sin(y * 2.1 + z * 1.3) * Math.sin(z * .9 + y * .5)); };
        for (let j = 0; j < BD.length - 1; j++) {
          const ya = top - BD[j], yb = Math.max(c.river - .3, top - BD[j + 1]); if (ya <= c.river - .3) break;
          for (let q = 0; q < ZW.length - 1; q++) A.quad(wp, wc, [bx(ya, ZW[q]), ya, ZW[q]], [bx(ya, ZW[q + 1]), ya, ZW[q + 1]], [bx(yb, ZW[q + 1]), yb, ZW[q + 1]], [bx(yb, ZW[q]), yb, ZW[q]], BC[j], .06, r);
        }
      }
      /* the meadow behind the track, cut by the ravines */
      const ZS = [-3, -4.2, -5.6, -7.2, -9, -11, -13.5, -16.5, -20, -24, -29, -35, -42, -50, -60, -72, -86];
      for (let x = c0; x < c1;) { const x2 = Math.min(c1, x + (nearCan(x) ? .5 : 2));
        for (let j = 0; j < ZS.length - 1; j++) {
          const za = ZS[j], zb = ZS[j + 1], n = .5 + .5 * Math.sin(x * .07 + za * .11) * Math.sin(x * .023 - za * .05), k = cutK(x + .25, (za + zb) / 2)[0];
          const hex = k < .02 ? A.mix(0x5fb84a, 0xa6dc62, n) : k > .97 ? 0x5a6a48 : A.mix(A.mix(0xd08a48, 0xb98a62, n), 0x7a4f35, k);
          A.quad(pos, col, [x, MC(x, za), za], [x2, MC(x2, za), za], [x2, MC(x2, zb), zb], [x, MC(x, zb), zb], hex, .05, r);
        }
        x = x2; }
      const ground = A.tri(pos, col); scene.add(ground);
      if (wp.length) scene.add(A.tri(wp, wc, A.vmat2));
      if (mp.length) scene.add(A.tri(mp, mc, mudMat));
      if (ip.length) scene.add(A.tri(ip, ic, iceMat));

      /* fields: rows of tulips, golden wheat or ploughed earth, laid over the meadow */
      const fp = [], fc = [];
      for (const f of FIELDS) {
        if (f[0] >= c1 || f[0] < c0) continue;
        const TUL = [0xff4f6d, 0xffd23c, 0xff8fc0, 0xffffff, 0xb18cff, 0xff8a3d];
        let row = 0;
        for (let z = f[2]; z > f[3]; z -= .9, row++) {
          const hex = f[4] === 'tulip' ? TUL[(row + (f[0] | 0)) % TUL.length] : f[4] === 'wheat' ? (row % 2 ? 0xf2c94c : 0xe7b53a) : (row % 2 ? 0x8a5a34 : 0xa8723f);
          for (let x = f[0]; x < f[1]; x += 2) { const x2 = Math.min(f[1], x + 2), zz = z - .6, lift = f[4] === 'plough' ? .05 : .22; if (cutK(x, z)[0] > .01 || cutK(x2, zz)[0] > .01) continue;
            A.quad(fp, fc, [x, MH(x, z) + lift, z], [x2, MH(x2, z) + lift, z], [x2, MH(x2, zz) + lift, zz], [x, MH(x, zz) + lift, zz], hex, .08, r); }
        }
      }
      if (fp.length) scene.add(A.tri(fp, fc));

      /* things standing on the land */
      const g = new THREE.Group(), far = new THREE.Group();
      /* grass tufts and flowers along the front lip and the verges */
      for (let x = c0; x < c1; x += .45) { if (canAt(x - .3) || canAt(x + .6)) continue; const sf = surf(x); if (sf === 2) { if (r() < .5) A.m(A.paint(A.jit(new THREE.IcosahedronGeometry(.22 + r() * .2, 0), .05, r), 0xf4f9ff, .04, r), x, H(x) - .05, 2.6 + r() * .4, g).scale.y = .5; continue; } A.tuft(r, g, x + r() * .3, H(x), 2.75 + r() * .2, .9 + r() * .5); if (r() < .3) A.flower(r, g, x + r() * .4, H(x), 2.2 + r() * .7); if (r() < .25) A.flower(r, g, x, H(x), -1.9 - r() * 1); }
      /* icicles under the lip and snow heaped on the back verge where the road is iced; mud splashed over the verges */
      for (const m of ICE) { if (m[1] < c0 || m[0] >= c1) continue;
        for (let x = Math.max(c0, m[0]); x < Math.min(c1, m[1]); x += .45 + r() * .3) { const l = .25 + r() * .7, ic = A.m(A.paint(new THREE.ConeGeometry(.07 + r() * .06, l, 5), r() < .5 ? 0xdff4ff : 0xaee0fb, .05, r), x, H(x) - .12 - l / 2, 3.08, g); ic.rotation.x = Math.PI;
          if (r() < .45) { const sp = A.m(A.paint(A.jit(new THREE.IcosahedronGeometry(.3 + r() * .35, 1), .06, r), 0xf6fbff, .04, r), x, MH(x, -2.4) - .05, -2.2 - r() * .9, g); sp.scale.y = .45; }
          if (r() < .08) { const cr = A.m(A.paint(new THREE.OctahedronGeometry(.25 + r() * .2, 0), 0x8fd3ff, .06, r), x, MH(x, -2.9) + .25, -2.9, g); cr.scale.y = 1.8; cr.rotation.z = (r() - .5) * .5; } } }
      for (const m of MUD) { if (m[1] < c0 || m[0] >= c1) continue;
        for (let x = Math.max(c0, m[0]); x < Math.min(c1, m[1]); x += .6 + r() * .5) for (const z of [2.2 + r() * .6, -2 - r() * .8]) { const sp = A.m(A.paint(A.jit(new THREE.IcosahedronGeometry(.18 + r() * .25, 0), .04, r), r() < .5 ? 0x4a2e1a : 0x6b4428, .05, r), x, (z > 0 ? H(x) : MH(x, z)) - .02, z, g); sp.scale.y = .3; } }
      /* rocks bedded in the cliff */
      for (let x = c0 + r() * 5; x < c1; x += 4 + r() * 6) { if (canAt(x - 2) || canAt(x + 2)) continue; const rr = .5 + r() * 1.3, m = A.m(A.rock(r, rr, r() < .5 ? 0xa9a39a : 0xdcb684), x, H(x) - 1 - r() * 11, 3.15, g); m.scale.z = .6; m.castShadow = false; }
      /* fence along the back of the road */
      for (let x = c0; x < c1; x += 2.5) { if (cutK(x, -3.6)[0] > .01 || cutK(x + 2.5, -3.6)[0] > .01) continue; const y = MH(x, -3.6), y2 = MH(x + 2.5, -3.6), a = Math.atan2(y2 - y, 2.5);
        A.m(A.paint(new THREE.BoxGeometry(.14, 1.1, .14), 0xf4efe2, .06, r), x, y + .55, -3.6, g);
        for (const hy of [.45, .85]) { const rail = A.m(A.paint(new THREE.BoxGeometry(2.6, .1, .06), 0xf4efe2, .06, r), x + 1.25, (y + y2) / 2 + hy, -3.6, g); rail.rotation.z = a; } }
      /* trees, bushes, rocks and flowers on the meadow */
      for (let i = 0; i < 26; i++) { const x = c0 + r() * 100, z = -6 - r() * 50; if (!free(x, z)) continue; const y = MH(x, z) - .1, s = .9 + r() * .8;
        const t = z < -30 && r() < .6 ? A.pine(r, s * 1.2) : A.tree(r, s, r() < .2 ? [0x2f8a5a, 0x3fbf8a, 0x9be3b0] : r() < .15 ? [0xd9802f, 0xf2a93b, 0xffd56b] : undefined);
        t.position.set(x, y, z); t.rotation.y = r() * 6; (z < -20 ? far : g).add(t); }
      for (let i = 0; i < 9; i++) { const x = c0 + r() * 100, z = -7 - r() * 10; if (!free(x, z)) continue; const t = A.tree(r, .8 + r() * .5); t.position.set(x, MH(x, z) - .1, z); g.add(t); }
      for (let i = 0; i < 22; i++) { const x = c0 + r() * 100, z = -4.5 - r() * 14; if (!free(x, z)) continue; const b = A.bush(r, .9 + r() * .6, r() < .3 ? 0x5fa84a : 0x3fae5a); b.position.set(x, MH(x, z), z); g.add(b); }
      for (let i = 0; i < 40; i++) { const x = c0 + r() * 100, z = -4 - r() * 12; if (free(x, z)) A.flower(r, g, x, MH(x, z), z); }
      for (let i = 0; i < 6; i++) { const x = c0 + r() * 100, z = -5 - r() * 20, rr = .3 + r() * .7; if (!free(x, z)) continue; A.m(A.rock(r, rr, 0xb3aca0), x, MH(x, z) + rr * .3, z, g); }
      /* sheep in the near meadow */
      for (let i = 0; i < 3; i++) { const x = c0 + r() * 100, z = -5 - r() * 5; if (!free(x, z)) continue; const s = new THREE.Group(), y = MH(x, z);
        for (let k = 0; k < 5; k++) A.m(A.paint(new THREE.IcosahedronGeometry(.32, 1), 0xfbfbf6, .05, r), (k % 3 - 1) * .3, .72 + (k > 2 ? .22 : 0), (k % 2 - .5) * .25, s);
        A.m(A.paint(new THREE.IcosahedronGeometry(.2, 0), 0x2a2333, .05, r), .55, .82, 0, s); for (const lx of [-.25, .25]) for (const lz of [-.14, .14]) A.m(A.paint(new THREE.BoxGeometry(.08, .42, .08), 0x2a2333, 0, r), lx, .21, lz, s);
        s.position.set(x, y, z); s.rotation.y = r() * 6; g.add(s); }
      /* a farm: a red barn with white trim, a farmhouse with a chimney, a silo */
      { const x = c0 + 25 + r() * 50, z = -24 - r() * 8; if (free(x, z) && free(x - 14, z) && free(x + 8, z)) { const y = MH(x, z) - .3, f = new THREE.Group();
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
      /* broken bridges: a plank deck on two stringers, rails, and a timber trestle down to the river. Where planks are missing the ends hang splintered */
      for (const B of BRIDGES) {
        if (B.x0 < c0 || B.x0 >= c1) continue;
        const inHole = function (x) { for (const q of B.holes) if (x > q[0] - .12 && x < q[1] + .12) return true; return false; };
        const riv = CANYONS.find(function (c) { return c.bridge === B; }).river;
        for (let x = B.x0 + .18; x < B.x1 - .1; x += .37) { if (inHole(x)) continue;
          const p = A.m(A.paint(A.jit(new THREE.BoxGeometry(.33, .14, 3.7, 1, 1, 3), .015, r), WOOD[(r() * 4) | 0], .1, r), x, H(x) - .07, (r() - .5) * .12, g); p.rotation.z = Math.atan(dH(x)); }
        /* solid stretches between the holes */
        const seg = [], ends = [B.x0]; for (const q of B.holes) ends.push(q[0], q[1]); ends.push(B.x1);
        for (let i = 0; i < ends.length; i += 2) seg.push([ends[i], ends[i + 1]]);
        for (const sg of seg) {
          const len = sg[1] - sg[0], mx = (sg[0] + sg[1]) / 2, a = Math.atan2(H(sg[1] - .05) - H(sg[0] + .05), len);
          for (const z of [-1.7, 1.7]) { const b = A.m(A.paint(new THREE.BoxGeometry(len, .34, .26), 0x7a5030, .06, r), mx, (H(sg[0] + .05) + H(sg[1] - .05)) / 2 - .32, z, g); b.rotation.z = a; }
          for (let x = sg[0] + .3; x < sg[1]; x += 2.4) { const y = H(x);
            A.m(A.paint(new THREE.BoxGeometry(.16, 1.15, .16), 0x8a5a32, .06, r), x, y + .5, -1.95, g); A.m(A.paint(new THREE.BoxGeometry(.14, .6, .14), 0x8a5a32, .06, r), x, y + .25, 1.95, g);
            const nx = Math.min(sg[1] - .2, x + 2.4); if (nx - x > .6) for (const rl of [[-1.95, 1.02], [-1.95, .6], [1.95, .5]]) { const ry = (H(x) + H(nx)) / 2 + rl[1], b = A.m(A.paint(new THREE.BoxGeometry(nx - x, .08, .08), 0xd9a066, .05, r), (x + nx) / 2, ry, rl[0], g); b.rotation.z = Math.atan2(H(nx) - H(x), nx - x); }
          }
          /* trestle legs with cross bracing */
          for (let x = sg[0] + 1.2; x < sg[1] - .8; x += 5) { const y = H(x) - .45, hh = y - riv + .5;
            for (const z of [-1.6, 1.6]) A.m(A.paint(A.jit(new THREE.BoxGeometry(.3, hh, .3, 1, 4, 1), .03, r), 0x6b4428, .08, r), x, y - hh / 2, z, g);
            for (let k = 0; k < hh - 2; k += 3) { const br = A.m(A.paint(new THREE.BoxGeometry(.14, 3.9, .14), 0x7a5030, .06, r), x, y - k - 1.5, 0, g); br.rotation.x = (k / 3) % 2 ? .75 : -.75; } }
        }
        /* splintered plank ends hanging into each hole, and loose boards in the river */
        for (const q of B.holes) for (const e of [[q[0] + .05, -1], [q[1] - .05, 1]]) for (let k = 0; k < 3; k++) {
          const l = .9 + r() * 1.1, pl = A.m(A.paint(new THREE.BoxGeometry(.3, .12, l), WOOD[k], .1, r), e[0] - e[1] * .1, H(e[0] + e[1] * .3) - .35 - r() * .5, -1.2 + k * 1.2 + (r() - .5) * .3, g);
          pl.rotation.z = e[1] * (1.15 + r() * .35); pl.rotation.y = (r() - .5) * .5; }
        for (let k = 0; k < 4; k++) { const pl = A.m(A.paint(new THREE.BoxGeometry(.3, .1, 2.4), WOOD[k % 4], .1, r), B.x0 + 4 + r() * (B.x1 - B.x0 - 8), riv + .75, -2 - r() * 6, g); pl.rotation.y = r() * 3; }
      }
      /* crumbled edges where the road broke away */
      for (const c of CANYONS) if (c.gap) for (const ex of [c.a, c.b]) { if (ex < c0 || ex >= c1) continue;
        for (let k = 0; k < 5; k++) { const z = (r() < .5 ? -1 : 1) * (1.6 + r() * 1.3), rr = .25 + r() * .4; A.m(A.rock(r, rr, r() < .5 ? 0xc99a5e : 0xb3aca0), ex + (ex === c.a ? -1 : 1) * r() * 1.2, H(ex) + rr * .1, z, g); }
        for (let k = 0; k < 4; k++) { const rr = .3 + r() * .5; A.m(A.rock(r, rr, 0x9a6448), ex + (ex === c.a ? 1 : -1) * (.4 + r() * 1.2), c.river + .7 + r() * 2, -1 - r() * 5, g); } }
      scene.add(A.bake(g)); scene.add(A.bake(far, false));
    }

    /* rivers along the bottom of each ravine: faceted, glossy water, with foam around the rocks */
    for (const c of CANYONS) {
      const pos = [], col = [], mid = (c.a + c.b) / 2, ZR = [3.3, 1, -1.5, -4, -7, -11, -16, -22, -30, -40, -52, -66, -86], y = c.river + .8;
      for (let j = 0; j < ZR.length - 1; j++) { const za = ZR[j], zb = ZR[j + 1], wa = hwAt(c, za) - .2, wb = hwAt(c, zb) - .2, n = 8;
        for (let i = 0; i < n; i++) { const u0 = i / n * 2 - 1, u1 = (i + 1) / n * 2 - 1, e = Math.abs(u0 + u1) / 2;
          const hex = e > .94 ? 0x9fd8f5 : A.mix(0x1f8fd6, 0x125a9a, (1 - e) * .8 + r() * .2);
          const yy = function (u, z) { return y + .06 * Math.sin(u * 9 + z * .7 + c.a); };
          A.quad(pos, col, [mid + u0 * wa, yy(u0, za), za], [mid + u1 * wa, yy(u1, za), za], [mid + u1 * wb, yy(u1, zb), zb], [mid + u0 * wb, yy(u0, zb), zb], hex, .05, r); } }
      const m = A.tri(pos, col, waterMat); m.receiveShadow = true; scene.add(m);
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
  for (let c0 = X0 + 100; c0 < X1; c0 += 200) { let x = c0 + 50; const z = -37.5; while (cutK(x, z)[0] > 0 || cutK(x + 4, z)[0] > 0 || cutK(x - 4, z)[0] > 0) x += 6; const y = MH(x, z) - .5, tw = new THREE.Group();
    A.m(A.paint(new THREE.CylinderGeometry(1.4, 2.3, 11, 8), 0xf7f2e6, .06, r), 0, 5.5, 0, tw); A.m(A.paint(new THREE.ConeGeometry(2, 2.4, 8), 0xb8643a, .06, r), 0, 12.2, 0, tw);
    A.m(A.paint(new THREE.BoxGeometry(.8, 1.4, .1), 0x5a3a3a, 0, r), 0, .7, 2.05, tw); tw.position.set(x, y, z); scene.add(A.bake(tw, false));
    const s = new THREE.Group(); s.position.set(x, y + 11.6, z + 2.1);
    for (let i = 0; i < 4; i++) { const p = new THREE.Group(); p.rotation.z = i * Math.PI / 2; s.add(p); A.m(A.paint(new THREE.BoxGeometry(.25, 7.5, .12), 0x8a5a32, 0, r), 0, 3.9, 0, p); A.m(A.paint(new THREE.BoxGeometry(1.4, 5.5, .06), 0xfff3d6, .05, r), .8, 4.6, 0, p); }
    A.m(A.paint(new THREE.CylinderGeometry(.35, .35, .5, 8), 0x5a3a3a, 0, r), 0, 0, 0, s).rotation.x = Math.PI / 2;
    scene.add(s); sails.push(s); }
  const clouds = new THREE.Group(); scene.add(clouds);
  for (let i = 0; i < 18; i++) { const c = A.cloud(r, 14 + r() * 14); c.position.set(-200 + r() * 600, 60 + r() * 90, -380 - r() * 160); clouds.add(c); }
  /* warning signs ahead of each hazard: a yellow board on a post at the back of the road */
  (function () {
    const list = [], dbl = CANYONS.find(function (c) { return c.ledge; });
    for (const c of CANYONS) { if (c.ledge) continue; if (dbl && c.b > dbl.a - 6 && c.a < dbl.a) { list.push([c.a - 40, 'SLOW']); continue; } list.push([c.a - 22, c.bridge ? 'BRIDGE' : 'GAP']); }
    for (const m of MUD) list.push([m[0] - 12, 'MUD']); for (const m of ICE) list.push([m[0] - 12, 'ICE']);
    list.sort(function (a, b) { return a[0] - b[0]; });
    let last = -99; const post = K.mat(0xc9d2dc, { metalness: .5, roughness: .35 }), board = K.mat(0xffc62e, { roughness: .45 }), rim = K.mat(0x1c1c26);
    for (const it of list) {
      let x = it[0]; while (canAt(x) || canAt(x + 1.5) || canAt(x - 1.5) || x - last < 5) x -= 2.5; last = x;
      const y = H(x), sg = new THREE.Group(); sg.position.set(x, y, -2.5); scene.add(sg);
      K.cyl(.07, .07, 2.1, 8, post, 0, 1.05, 0, sg);
      const w = Math.max(1.5, it[1].length * .5 + .5); K.box(w + .2, 1.1, .06, rim, 0, 2.15, -.02, sg); K.box(w, .9, .08, board, 0, 2.15, .02, sg);
      const t = K.text3d(it[1], { size: Math.min(.1, (w - .3) / (it[1].length * 6)), depth: .05, face: 0x1c1c26, side: 0x1c1c26 }); t.position.set(0, 2.15, .08); sg.add(t);
      for (const sx of [-w / 2 - .3, w / 2 + .3]) { const ch = K.box(.18, .18, .05, K.mat(0xff4f5e), sx, 2.15, 0, sg); ch.rotation.z = Math.PI / 4; }
    }
  })();
  /* mud spray and snow spray from the back wheel */
  const PN = 80, parts = [], pMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.1, 0), new THREE.MeshStandardMaterial({ roughness: .3, flatShading: true }), PN);
  pMesh.frustumCulled = false; scene.add(pMesh); for (let i = 0; i < PN; i++) { parts.push({ t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }); pMesh.setColorAt(i, new THREE.Color(0xffffff)); }
  let pi = 0; const pc = new THREE.Color();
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
  L.step = function (inp) { const k = inp.keys || {}; step(L.S, !!(k.Space || k.ArrowRight || k.KeyW || k.ArrowUp), !!(k.KeyB || k.ArrowLeft || k.KeyS || k.ArrowDown)); if (G.invincible && L.S.dead) { const x = L.S.safe; L.S.dead = false; L.S.cause = ''; place(L.S, x); } };
  L.progress = function () { return clamp(L.S.x / LEN, 0, 1); };
  L.makeBot = function (kind, round, Q) { return makeBot(L, kind, round, Q); };
  L.warp = function (pr) { const x = pr * LEN; place(L.S, x); L.S.safe = x; for (const f of LAY.flags) if (f <= x) L.S.cp = f; };
  L.causeText = function () { return { flip: 'FLIPPED OVER', gap: 'FELL INTO THE GAP', over: 'TOO FAST: OVERSHOT THE LEDGE', fuel: 'OUT OF FUEL' }[L.S.cause] || ''; };
  L.tip = function () {
    const S = L.S; if (!S.gr && S.a > .35) return 'TOO FAR BACK: TAP B'; if (!S.gr && S.a < -.35) return 'NOSE DOWN: HOLD SPACE';
    if (S.sf === 2 && S.slip) return 'WHEELSPIN: TAP THE GAS ON ICE';
    for (const c of CANYONS) if (c.ledge && S.x > c.a - 48 && S.x < c.a - 14 && S.vx > 8.5) return 'SHORT LEDGE AHEAD: SLOW DOWN';
    return '';
  };
  function event(k) {
    if (k === 'coin') { G.tone(1320, .06, 'square', .05); G.tone(1760, .08, 'square', .04); }
    else if (k === 'fuel') { G.tone(520, .1, 'square', .08); G.tone(780, .16, 'square', .08); }
    else if (k === 'flag') { G.tone(660, .12, 'square', .08); G.tone(880, .12, 'square', .08); G.tone(1100, .2, 'square', .08); }
    else if (k === 'crash') { flash = .5; G.noise(.5, .35, 400); G.tone(200, .4, 'sawtooth', .12, 60); }
    else if (k === 'fall') { flash = .5; G.tone(520, .8, 'sawtooth', .1, 80); G.noise(.4, .2, 300); }
  }
  L.sync = function (dt) {
    const S = L.S; vt += dt; for (const e of S.fx) event(e); S.fx.length = 0; if (flash > 0) flash -= dt;
    G.hum(G.state === 'play' && S.gas && !S.dead ? .12 + Math.min(.15, Math.abs(S.vx) * .01) + (S.slip ? .06 : 0) : 0);
    car.position.set(S.x, S.y, 0); car.rotation.z = S.a;
    for (const w of wheels) w.rotation.z = -S.spin;
    /* spray: mud flies off the back wheel under gas, snow when the wheels spin on ice */
    if (!S.dead && S.gr && ((S.sf === 1 && S.gas) || (S.sf === 2 && (S.slip || Math.abs(S.vx) > 6)))) for (let n = 0; n < 2; n++) {
      const idx = pi, p = parts[idx], wp = local(S, -WB, -WR * .6); pi = (pi + 1) % PN;
      p.t = .5 + Math.random() * .5; p.x = wp[0]; p.y = wp[1]; p.z = (Math.random() - .5) * 1.4; p.vx = S.vx * .2 - 2 - Math.random() * 3; p.vy = 2.5 + Math.random() * 3; p.vz = (Math.random() - .5) * 2;
      pMesh.setColorAt(idx, pc.set(S.sf === 1 ? (Math.random() < .5 ? 0x4a2e1a : 0x6b4428) : (Math.random() < .5 ? 0xffffff : 0xd8f2ff))); }
    for (let i = 0; i < PN; i++) { const p = parts[i]; if (p.t > 0) { p.t -= dt; p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      D.position.set(p.x, p.y, p.z); D.rotation.set(p.t * 5, p.t * 3, 0); D.scale.setScalar(p.t > 0 ? .6 + p.t : 0); D.updateMatrix(); pMesh.setMatrixAt(i, D.matrix); }
    pMesh.instanceMatrix.needsUpdate = true; if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;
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
    const S = L.S;
    /* no hearts here: one crash ends the run. The middle panel shows speed, which decides every gap */
    K.panel(ctx, 24, 18, 380, 86); K.text2d(ctx, '2 HILL RUN', 44, 52, 2.6, '#ffffff', { align: 'left' }); K.bar(ctx, 44, 64, 340, 24, L.progress(), '#ffc62e');
    for (const c of CANYONS) { const fx = 47 + 334 * clamp(c.a / LEN, 0, 1); ctx.fillStyle = '#ff4f5e'; ctx.fillRect(fx - 2, 64, 4, 24); }
    K.panel(ctx, 490, 18, 300, 86); K.text2d(ctx, 'SPEED', 640, 50, 2.4, '#bfe6ff', { align: 'center' }); K.text2d(ctx, Math.round(Math.max(0, S.vx) * 3.6) + ' KMH', 640, 92, 4.4, '#ffe066', { align: 'center' });
    K.panel(ctx, 1000, 18, 256, 86); K.text2d(ctx, 'COINS', 1128, 50, 2.4, '#bfe6ff', { align: 'center' }); K.text2d(ctx, String(S.coins), 1128, 92, 4.4, '#ffe066', { align: 'center' });
    K.panel(ctx, 24, 120, 380, 58); K.text2d(ctx, 'FUEL', 44, 158, 2.6, '#bfe6ff', { align: 'left' });
    const low = S.fuel < .25; K.bar(ctx, 140, 134, 244, 30, S.fuel, low ? ((vt * 4 | 0) % 2 ? '#ff4f5e' : '#ffc62e') : '#7fe3a0');
    if (flash > 0) { ctx.fillStyle = 'rgba(255,60,80,' + (flash * .9).toFixed(2) + ')'; ctx.fillRect(0, 0, 1280, 16); ctx.fillRect(0, 704, 1280, 16); ctx.fillRect(0, 0, 16, 720); ctx.fillRect(1264, 0, 16, 720); }
  };
  return L;
}

LEVELS[1] = {
  name: 'HILL RUN', color: '#7fe3a0', create: create,
  /* hooks for headless test runs */
  T: { newState: newState, step: step, place: place, H: H, CANYONS: CANYONS, RAMPS: RAMPS, BRIDGES: BRIDGES, LEN: LEN, survey: survey, makeBot: makeBot },
  controls: ['HOLD SPACE: GAS', 'HOLD B: BRAKE AND REVERSE', 'IN THE AIR: SPACE TILTS BACK, B FORWARD', 'P OR ESC: PAUSE'],
  rules: ['THE ROAD IS BROKEN: HIT EACH GAP WITH ENOUGH SPEED', 'MUD SLOWS YOU. ON ICE, TAP THE GAS', 'ONE CRASH ENDS THE RUN. GRAB FUEL CANS'],
  music: { bpm: 120, bass: [43, 0, 50, 0, 47, 0, 50, 0, 48, 0, 52, 0, 50, 0, 47, 0, 43, 0, 50, 0, 47, 0, 50, 0, 45, 0, 50, 0, 50, 0, 54, 0], lead: [67, 0, 71, 74, 0, 71, 67, 0, 72, 0, 76, 79, 0, 76, 72, 0, 74, 0, 71, 67, 0, 71, 74, 0, 72, 71, 69, 0, 66, 0, 0, 0] }
};
})();
