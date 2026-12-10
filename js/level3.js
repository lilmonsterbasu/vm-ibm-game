/* Level 3: CARGO RAID. Nana's mini-sub rises under cargo ships, lifts crates off their hooks and out of the cargo net,
   and dives back to her hideout on the seabed to stash them. Rules and art come from Dead Weight's Cargo Raid.
   Hold to blow the tanks and rise, let go to flood them and sink. Crates are heavy, air runs out, anchors and depth charges hurt.
   Game coordinates: x right, y DOWN, in pixels of a 960x540 field. Water surface y = 96, seabed y = 500. World = (x, -y, 0). */
(function () {
'use strict';
if (!window.DW || !DW.K || !DW.models.sub) return;
const DK = DW.K, P = DK.PAL, W = 960, SURF = 96, FLOOR = 500, DX = 250, DT = 1 / 60, TAU = Math.PI * 2;
const TOP = 150,        // highest the sub may float in open water
  HULL = 232,           // highest under a ship: pressed against the keel or the cargo net
  BOT = 428,            // resting on the hideout
  KEEL = 166, FUSE = 345, MAXLOAD = 4,
  GOAL = 12,             // crates to stash
  ROUND = 46,           // seconds before the navy arrives
  GRAV = 400, LIFT = 760, HEAVY = .3,   // each crate adds 30% to the sub's weight
  AIRSEC = 6, AIRLOAD = .5, REFILL = .35,
  STUN = 1.2, ALERT = 5, SINK = 175,
  GX = 56, GY = 30, NETX = 20, NETW = 58, NETN = 5,
  LASTSHIP = 10.5, BG = 80, BOWX = -165,
  HI = 262, MID = 296, LO = 330;

/* seeded random numbers kept inside the state */
function R(S) { S.rs = (Math.imul(S.rs, 1664525) + 1013904223) >>> 0; return S.rs / 4294967296; }
function rnd(S, a, b) { return a + (b - a) * R(S); }
function fx(S, k, a) { if (S.fx.length < 40) S.fx.push(a ? [k, a] : [k]); }
function pop(S, x, y, txt, col) { if (S.pops.length < 12) S.pops.push({ x: x, y: y, txt: txt, col: col, t: 0 }); }

function newState(seed) {
  return { rs: seed >>> 0, t: 0, time: ROUND, y: 318, vy: 0, vest: 0, air: 1, load: 0, banked: 0, inv: 0, stun: 0, netT: 0, grab: 0, tilt: 0, hold: false,
    ships: [], charges: [], booms: [], takes: [], shipN: 0, nextShip: 0, hp: 3, hits: 0, alarms: 0, alarmT: 9, heavyPop: 0, dry: false, docked: false, full: true,
    everBanked: false, everGrab: false, scroll: 0, shake: 0, dead: false, won: false, cause: '', fx: [], pops: [] };
}
const shipSpeed = function (S) { return 106 + S.t * .45; };
function spawnShip(S) {
  const i = S.shipN++, anchor = i >= 1 && (i === 1 || R(S) < .75) ? rnd(S, 318, 352) : 0, n = i === 0 ? 2 : i < 4 || R(S) < .5 ? 3 : 4;
  const a = anchor ? -45 : -125, b = anchor ? 172 : 158, pat = i === 0 ? -1 : i === 1 ? 1 : R(S) * 4 | 0, crates = [];
  for (let k = 0; k < n; k++) { const u = n > 1 ? k / (n - 1) : .5;
    const y = pat < 0 ? MID : pat === 0 ? HI : pat === 1 ? HI + (LO - HI) * u : pat === 2 ? LO - (LO - HI) * u : k % 2 ? LO : HI;
    crates.push({ ox: a + (b - a) * u, y: Math.round(y), got: false, ph: R(S) * 6 }); }
  S.ships.push({ x: i === 0 ? 935 : W + 236, i: i, crates: crates, anchor: anchor, net: NETN, alarm: -1, chN: i === 0 ? 0 : i < 3 ? 3 : 4, chT: 0, ph: R(S) * 6 });
}
/* a crate comes off its hook or out of the net. The first theft from a ship raises its alarm. */
function take(S, s, cx, cy) {
  if (S.load >= MAXLOAD) { if (S.heavyPop <= 0) { S.heavyPop = .9; pop(S, DX + 10, S.y - 46, 'TOO HEAVY', '#ff7b6b'); fx(S, 'heavy'); } return false; }
  S.load++; S.grab = 1; S.everGrab = true; S.takes.push({ x: cx, y: cy, t: 0 }); fx(S, 'grab', S.load);
  if (s.chN > 0 && s.alarm < 0) { s.alarm = 0; s.chT = .15; S.alarms++; S.alarmT = 0; pop(S, Math.max(120, Math.min(840, s.x)), KEEL + 44, 'ALARM', '#ff6b5e'); fx(S, 'alarm'); }
  return true;
}
/* an anchor or a depth charge: one heart, the whole load, a third of the air, and the tanks jam for a moment */
function hit(S, word) {
  if (S.inv > 0) return;
  S.inv = 1.7; S.stun = STUN; S.shake = .45; S.vy = 260; S.air = Math.max(0, S.air - .3); S.hits++; S.hp--; S.cause = word;
  S.time = Math.max(0, S.time - ALERT); pop(S, W - 92, SURF + 40, '-' + ALERT + ' SEC', '#ff6b5e');
  pop(S, DX, S.y - 44, S.load ? word + ' -' + S.load : word, '#ff6b5e'); S.load = 0; fx(S, 'hit');
  if (S.hp <= 0) S.dead = true;
}
function ceilingAt(S, x) { let c = TOP; for (const s of S.ships) { const d = (Math.abs(s.x - x) - 262) / 60; if (d < 1) c = Math.max(c, HULL - (HULL - TOP) * Math.max(0, d)); } return c; }

function step(S, hold) {
  const dt = DT; S.t += dt; S.time -= dt; S.hold = hold;
  S.heavyPop = Math.max(0, S.heavyPop - dt); S.inv = Math.max(0, S.inv - dt); S.stun = Math.max(0, S.stun - dt); S.netT = Math.max(0, S.netT - dt); S.grab = Math.max(0, S.grab - dt * 2.2); S.alarmT += dt; S.shake = Math.max(0, S.shake - dt);
  const vs = shipSpeed(S); S.scroll += BG * dt;
  for (const b of S.booms) b.t += dt; S.booms = S.booms.filter(function (b) { return b.t < .55; });
  for (const k of S.takes) k.t += dt; S.takes = S.takes.filter(function (k) { return k.t < .22; });
  for (const p of S.pops) p.t += dt; S.pops = S.pops.filter(function (p) { return p.t < 1.1; });

  /* tanks and air: blowing the tanks spends air, and a heavy net spends it faster */
  const blow = hold && S.air > 0 && S.stun <= 0;
  if (blow) { S.air = Math.max(0, S.air - dt * (1 + AIRLOAD * S.load) / AIRSEC); if (S.air <= 0 && !S.dry) { S.dry = true; pop(S, DX, S.y - 44, 'OUT OF AIR', '#ff7b6b'); fx(S, 'dry'); } }
  S.vest = blow ? Math.min(1, S.vest + dt * 4) : Math.max(0, S.vest - dt * 5);
  S.vy += (GRAV * (1 + HEAVY * S.load) - LIFT * S.vest) * dt; S.vy *= Math.exp(-2 * dt); S.y += S.vy * dt;
  const ceil = ceilingAt(S, DX);
  if (S.y < ceil) { S.y = ceil; if (S.vy < 0) S.vy = 0; }
  if (S.y > BOT) { S.y = BOT; if (S.vy > 0) S.vy = 0; }
  S.tilt += (Math.max(-.32, Math.min(.32, S.vy / 600)) - S.tilt) * Math.min(1, dt * 7);

  /* the hideout: stash the load, refill the air with the button released */
  S.docked = S.y >= BOT - 5;
  if (S.docked) {
    if (S.load > 0) { S.banked += S.load; S.everBanked = true; pop(S, DX + 70, FLOOR - 62, 'STASHED +' + S.load, '#7dffb0'); fx(S, 'bank'); S.load = 0; if (S.banked >= GOAL) { S.won = true; return; } }
    if (!hold && S.air < 1) { S.air = Math.min(1, S.air + dt * REFILL); S.dry = false; S.full = false; if (S.air >= 1) { S.full = true; fx(S, 'full'); } }
  }

  /* ships: one at a time along the surface */
  S.nextShip -= dt;
  if (S.nextShip <= 0) {
    spawnShip(S); const left = S.time - LASTSHIP; let gap = S.shipN > 2 && R(S) < .35 ? 5.5 : 7.9 - S.t * .012 + rnd(S, 0, .7);
    if (left < 1) gap = 3.5; else if (left - gap < 2) gap = left; else if (left - gap < 4.5) gap = left / 2;
    S.nextShip = gap;
  }
  for (const s of S.ships) {
    s.x -= vs * dt;
    if (S.inv <= 0) for (const c of s.crates) { if (c.got) continue; const cx = s.x + c.ox; if (Math.abs(cx - DX) < GX && Math.abs(c.y - S.y) < GY) c.got = take(S, s, cx, c.y); }
    if (S.inv <= 0 && s.net > 0 && S.netT <= 0 && Math.abs(s.x + NETX - DX) < NETW && S.y < HULL + 8 && take(S, s, s.x + NETX, HULL - 30)) { s.net--; S.netT = .4; }
    if (s.anchor && S.inv <= 0 && Math.abs(s.x + BOWX - DX) < 70 && S.y - 24 < s.anchor) hit(S, 'ANCHOR');
    if (s.alarm >= 0) { s.alarm += dt; s.chT -= dt;
      if (s.chN > 0 && s.chT <= 0) { s.chN--; s.chT = .9; const ox = Math.max(-195, Math.min(195, DX + rnd(S, 40, 125) + vs * .9 - s.x)); S.charges.push({ s: s, ox: ox, w: .75, x: s.x + ox, y: SURF + 14, vy: 0, live: false, ph: R(S) * 6 }); fx(S, 'flag'); } }
  }
  S.ships = S.ships.filter(function (s) { return s.x > -270; });

  for (const c of S.charges) {
    if (!c.live) { c.x = c.s.x + c.ox; c.w -= dt; if (c.w <= 0) { c.live = true; fx(S, 'drop'); } continue; }
    c.vy += (SINK - c.vy) * Math.min(1, dt * 3); c.y += c.vy * dt; c.x -= BG * dt;
    const dx = c.x - DX, dy = c.y - S.y;
    if (S.inv <= 0 && (dx * dx) / (74 * 74) + (dy * dy) / (44 * 44) < 1) { c.dead = true; S.booms.push({ x: c.x, y: c.y, t: 0 }); hit(S, 'BOOM'); }
    else if (c.y >= FUSE) { c.dead = true; S.booms.push({ x: c.x, y: c.y, t: 0 }); fx(S, 'boom'); S.shake = Math.max(S.shake, .12);
      if (S.inv <= 0 && Math.abs(dx) < 100 && Math.abs(dy) < 60) hit(S, 'BOOM'); }
  }
  S.charges = S.charges.filter(function (c) { return !c.dead && c.x > -60; });

  if (S.time <= 0 && !S.won) { S.time = 0; S.dead = true; S.cause = 'time'; }
}

/* ---------- autopilots ----------
   good: Dead Weight's pilot, which reads every warning early.
   naive: a first-timer. Reacts late to anchors and charges, grabs everything it can, forgets that a full net climbs slowly, and drifts off now and then. */
function makeBot(L, kind, round) {
  if (kind === 'none') return function () { return { hold: false }; };
  if (kind === 'hold') return function () { return { hold: true }; };
  const naive = kind === 'naive', rr = DK.rng(500 + round * 77); let lapse = 0, last = false;
  function decide(S) {
    if (S.air < .05 || S.stun > 0) return false;
    for (const c of S.charges) {
      if (naive ? (c.live && c.y > SURF + 14 + SINK * .45 && (c.ph * 100 | 0) % 4 !== 0 && c.x > DX - 60 && c.x < DX + 90 && c.y < S.y + 30) : ((c.live || c.w < .45) && c.x > DX - 100 && c.x < DX + 160 && c.y < S.y + 55)) return false;
    }
    if (S.load >= MAXLOAD || (S.load > 0 && S.time < .65 + (BOT - S.y) / (190 + 45 * S.load))) return false;
    if (naive && S.load >= 3) return false;
    let want = 999, best = 1e9;
    for (const s of S.ships) {
      const ax = s.x + BOWX - DX, guard = s.anchor && ax > -85 && ax < (naive ? 150 : 420) ? s.anchor + 66 : 0;
      for (const c of s.crates) { if (c.got) continue; const dx = s.x + c.ox - DX; if (dx < -45 || dx > 320 || dx >= best) continue; best = dx; want = Math.max(c.y + 6, guard); }
      const nx = s.x + NETX - DX; if (s.net > 0 && S.load < 3 && nx > -45 && nx < 170 && nx < best && !guard) { best = nx; want = HULL - 9; }
    }
    if (best > 235) return false;
    if (S.air < .16 && !S.docked) return false;
    if (!naive && S.load >= 3 && want < S.y - 12) return false;
    return S.y > want;
  }
  return function () {
    const S = L.S;
    if (naive) { if (lapse > 0) { lapse--; return { hold: last }; } if (rr() < .004) { lapse = 25 + (rr() * 25 | 0); return { hold: last }; } }
    last = decide(S); return { hold: last };
  };
}

/* ---------- 3D ---------- */
function make(name, args) {
  const f = DW.models[name];
  if (f) { try { const m = f.apply(null, args || []); return m.isObject3D ? { group: m, update: function () {} } : { group: m.group, update: m.update || function () {} }; } catch (e) { console.error('model ' + name, e); } }
  const g = new THREE.Group(); g.add(DK.mesh(new THREE.IcosahedronGeometry(12, 0), 0xff00ff)); return { group: g, update: function () {}, missing: true };
}
function gradientPlane(w, y0, y1, z, stops) {
  const P3 = [], C3 = [], c = new THREE.Color(), row = function (k) { const yy = y0 + stops[k][0] * (y1 - y0); c.set(stops[k][1]); return [[-w / 2, yy, c.r, c.g, c.b], [w / 2, yy, c.r, c.g, c.b]]; };
  for (let k = 0; k < stops.length - 1; k++) { const a = row(k), b = row(k + 1); for (const q of [a[0], a[1], b[1], a[0], b[1], b[0]]) { P3.push(q[0], q[1], 0); C3.push(q[2], q[3], q[4]); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C3, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: THREE.DoubleSide })); m.position.set(480, 0, z); m.renderOrder = -10; m.frustumCulled = false; return m;
}
const SLEN = 2400;
function buildSand() {
  let geo = new THREE.PlaneGeometry(SLEN * 2, 2500, 120, 50); geo.rotateX(-Math.PI / 2); geo.translate(SLEN, 0, -1250 + 430);
  const p = geo.attributes.position, kx = TAU / SLEN;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), f = Math.max(0, Math.min(1, (Math.abs(z + 15) - 80) / 150));
    const h = (Math.sin(x * kx * 3 + z * .013) * 15 + Math.sin(x * kx * 7 + 1.3 + z * .021) * 7 + Math.sin(z * .017 + x * kx * 2) * 11) * f + (z < -250 ? (-z - 250) * .03 : 0) + (z > 120 ? -(z - 120) * .12 : 0);
    p.setY(i, -508 + h); }
  geo = geo.toNonIndexed(); const q = geo.attributes.position, col = [], a = new THREE.Color(P.sand), b = new THREE.Color(P.sandWet), c = new THREE.Color();
  for (let i = 0; i < q.count; i += 3) { const cx = (q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3, cz = (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3;
    const n = .5 + .5 * Math.sin(cx * kx * 11 + cz * .05) * Math.sin(cz * .031 + cx * kx * 5); c.copy(a).lerp(b, n * .55 + (Math.abs(cz + 15) < 70 ? -.12 : .1)); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95 })); m.receiveShadow = true; return m;
}

function create(G) {
  const L = { S: newState(1) }, scene = new THREE.Scene(), cam = DK.gameCamera(), camBase = cam.position.clone();
  DK.stage(scene, 480, -300, 720); DK.fog(scene, cam);
  let seed = 7;

  /* sky above, deep water behind, clouds and a far island */
  const sky = new THREE.Group(); scene.add(sky);
  sky.add(gradientPlane(12000, -SURF, 1500, -2900, [[0, 0xd9f6ff], [.25, 0x9fdcff], [1, 0x3f9ff0]]));
  sky.add(gradientPlane(12000, -2300, -SURF, -2895, [[0, 0x0f6a9c], [.72, 0x2aaec8], [.9, 0x3cc4d2], [1, 0x8cebec]]));
  const clouds = [], rr = DK.rng(11), white = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), shadeM = new THREE.MeshBasicMaterial({ color: 0xdff1fb, fog: false });
  for (let i = 0; i < 7; i++) { const c = new THREE.Group(), n = 3 + Math.floor(rr() * 3);
    for (let j = 0; j < n; j++) { const s = 40 + rr() * 50, m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), j % 2 ? shadeM : white); m.position.set((j - n / 2) * s * .9, rr() * 18, rr() * 20); m.scale.y = .55; c.add(m); }
    c.position.set(-1500 + i * 620 + rr() * 200, 120 + rr() * 360, -2700); c.userData.v = 4 + rr() * 6; clouds.push(c); sky.add(c); }
  (function () {
    const isle = new THREE.Group(), green = new THREE.MeshBasicMaterial({ color: 0x7fcf9a, fog: false }), sandM = new THREE.MeshBasicMaterial({ color: 0xf2e6c2, fog: false }), trunk = new THREE.MeshBasicMaterial({ color: 0xa98a66, fog: false });
    const hill = new THREE.Mesh(new THREE.SphereGeometry(300, 10, 6, 0, TAU, 0, Math.PI / 2), green); hill.scale.set(1.5, .42, .6); isle.add(hill);
    const beach = new THREE.Mesh(new THREE.CylinderGeometry(520, 560, 14, 14), sandM); beach.position.y = 4; beach.scale.z = .5; isle.add(beach);
    for (let i = 0; i < 5; i++) { const px = -300 + i * 150 + rr() * 60, h = 150 + rr() * 80, tr = new THREE.Mesh(new THREE.CylinderGeometry(7, 11, h, 5), trunk); tr.position.set(px, 70 + h / 2, 0); tr.rotation.z = (rr() - .5) * .3; isle.add(tr);
      for (let k = 0; k < 6; k++) { const lf = new THREE.Mesh(new THREE.ConeGeometry(16, 110, 4), green); lf.position.set(px + Math.cos(k * 1.05) * 46, 70 + h + 6, Math.sin(k * 1.05) * 20); lf.rotation.z = Math.PI / 2 - Math.cos(k * 1.05) * 1.1 + (k % 2 ? .3 : -.3); isle.add(lf); } }
    isle.position.set(1750, -SURF, -2600); sky.add(isle);
  })();

  /* the seabed, the sunken temple and the reef scroll by */
  const scroller = new THREE.Group(), strips = []; scene.add(scroller); scroller.add(buildSand());
  for (const name of ['templeStrip', 'reefStrip']) for (let k = 0; k < 2; k++) { const m = make(name, [SLEN]); if (m.missing) continue;
    m.group.position.x += k * SLEN; m.group.traverse(function (o) { if (o.isMesh) o.castShadow = false; }); scroller.add(m.group); strips.push(m); }

  /* the water surface, lit from above */
  let wgeo = new THREE.PlaneGeometry(5200, 3000, 52, 30); wgeo.rotateX(-Math.PI / 2); wgeo.translate(480, -SURF, -1500 + 130); wgeo = wgeo.toNonIndexed();
  wgeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(wgeo.attributes.position.count * 3), 3)); const wBase = wgeo.attributes.position.array.slice();
  const water = new THREE.Mesh(wgeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .7, side: THREE.DoubleSide, depthWrite: false })); water.renderOrder = 5; scene.add(water);
  function waveWater(t, sc) {
    const p = water.geometry.attributes.position.array, c = water.geometry.attributes.color.array;
    for (let i = 0; i < p.length; i += 3) { const x = wBase[i] + sc, z = wBase[i + 2]; p[i + 1] = -SURF + Math.sin(x * .011 + t * 1.5) * 3.2 + Math.sin(z * .019 + t * 1.1 + x * .004) * 2.6; }
    for (let i = 0; i < p.length; i += 9) { const s = (p[i + 4] - p[i + 1]) + (p[i + 7] - p[i + 1]), b = Math.max(0, Math.min(1, .42 + s * .11)), r = .30 + .66 * b, g = .82 + .18 * b, bl = .88 + .12 * b;
      for (let k = 0; k < 9; k += 3) { c[i + k] = r; c[i + k + 1] = g; c[i + k + 2] = bl; } }
    water.geometry.attributes.position.needsUpdate = true; water.geometry.attributes.color.needsUpdate = true;
  }
  const foam = new THREE.Mesh(new THREE.BoxGeometry(5200, 2.5, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, fog: false })); foam.position.set(480, -SURF + 1, 131); scene.add(foam);
  const rays = [], rayM = new THREE.MeshBasicMaterial({ color: 0xfff6cf, transparent: true, opacity: .075, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) { const r = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), rayM); r.scale.set(50 + (i * 37) % 90, 520, 1); r.position.set(i * 170 - 80, -SURF - 240, -30 - i * 55); r.rotation.z = .34; r.renderOrder = 6; rays.push(r); scene.add(r); }
  const schools = [];
  for (let i = 0; i < 3; i++) { const s = make('school', [22, 5 + i]); if (!s.missing) { s.z = -190 - i * 170; s.y = -230 - i * 70; s.v = 26 + i * 9; schools.push(s); scene.add(s.group); } }
  const bubM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, depthWrite: false }), 90); bubM.frustumCulled = false; bubM.renderOrder = 7; scene.add(bubM);
  const bub = [], dummy = new THREE.Object3D();

  /* the actors: sub, ships, crates and ropes, anchors, charges, blasts, hideout */
  const T = THREE, M = { sub: make('sub'), ships: [], crates: [], ropes: [], takes: [], pile: [], charges: [], anchors: [], booms: [], wheels: [] };
  scene.add(M.sub.group);
  const add = function (m) { m.group.visible = false; scene.add(m.group); return m; };
  for (let i = 0; i < 3; i++) { const m = add(make('cargoShip')); m.netCr = [];
    for (const c of m.group.children) if (c.isGroup) { if (Math.abs(c.position.y - 11) < 1 && c.position.x < -100) c.visible = false; else if (Math.abs(c.position.x - NETX) < 1 && c.position.y < -60) m.netCr = c.children.filter(function (k) { return k.isGroup; }); }
    M.ships.push(m); }
  for (let i = 0; i < 6; i++) M.charges.push(add(make('depthCharge')));
  const ropeG = new T.CylinderGeometry(.9, .9, 1, 5).translate(0, .5, 0), ropeM = DK.mat(P.rope), iron = DK.mat(0x47525f, { roughness: .6, metalness: .25 });
  for (let i = 0; i < 14; i++) {
    const g = new T.Group(); g.add(make('crate').group);
    g.add(DK.mesh(new T.TorusGeometry(3.4, 1.2, 4, 8), iron, 0, 17.5, 0)); g.add(DK.mesh(new T.BoxGeometry(31, 2.4, 3), ropeM, 0, 14.6, 0)); g.add(DK.mesh(new T.BoxGeometry(3, 2.4, 31), ropeM, 0, 14.6, 0));
    g.visible = false; scene.add(g); M.crates.push(g);
    const r = DK.mesh(ropeG, ropeM); r.visible = false; scene.add(r); M.ropes.push(r);
  }
  for (let i = 0; i < 4; i++) { const g = new T.Group(); g.add(make('crate').group); g.visible = false; scene.add(g); M.takes.push(g); }
  for (let i = 0; i < 3; i++) {
    const g = new T.Group(), a = new T.Group();
    a.add(new T.Mesh(new T.CylinderGeometry(2.6, 3.8, 42, 6), iron).translateY(27)); a.add(new T.Mesh(new T.TorusGeometry(4.6, 1.5, 4, 8), iron).translateY(51));
    a.add(new T.Mesh(new T.CylinderGeometry(2, 2, 30, 5).rotateZ(Math.PI / 2), iron).translateY(42));
    a.add(new T.Mesh(new T.TorusGeometry(19, 3.4, 5, 10, Math.PI).rotateZ(Math.PI), iron).translateY(22)); a.add(new T.Mesh(new T.ConeGeometry(4.4, 7, 5).rotateX(Math.PI), iron).translateY(1));
    for (let s = -1; s <= 1; s += 2) { const f = new T.Mesh(new T.ConeGeometry(7.5, 17, 4), iron); f.position.set(s * 19, 27, 0); f.rotation.z = s * .25; a.add(f); }
    g.add(DK.bake(a, iron));
    for (let s = -1; s <= 1; s += 2) g.add(DK.mesh(new T.CylinderGeometry(3, 3, 5, 6).rotateZ(Math.PI / 2), 0xff3b3b, s * 15.5, 42, 0));
    const ch = new T.Group(), linkG = new T.TorusGeometry(3.3, 1.25, 4, 6);
    for (let k = 0; k < 34; k++) { const l = new T.Mesh(linkG, iron); l.scale.y = 1.4; l.position.y = 3 + k * 6.4; l.rotation.y = k % 2 ? Math.PI / 2 : 0; ch.add(l); }
    const chain = DK.bake(ch, iron); chain.position.y = 54; g.add(chain);
    g.visible = false; scene.add(g); M.anchors.push({ group: g, chain: chain, len: 34 * 6.4 });
  }
  for (let i = 0; i < 4; i++) {
    const g = new T.Group(), m1 = new T.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: .8, depthWrite: false }), m2 = new T.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: .9, depthWrite: false });
    const o = new T.Mesh(new T.IcosahedronGeometry(1, 1), m1), c = new T.Mesh(new T.IcosahedronGeometry(.6, 0), m2); o.renderOrder = 8; c.renderOrder = 9; g.add(o, c); g.visible = false; scene.add(g); M.booms.push({ group: g, m1: m1, m2: m2 });
  }
  (function hideout() {
    const h = new T.Group(), st = new T.Group(), navy = 0x23405f, navyLite = 0x2e5278, dark = 0x1c2a3a;
    const box = function (w, hh, d, col, x, y, z) { const m = DK.mesh(new T.BoxGeometry(w, hh, d), col, x, y, z); st.add(m); return m; };
    for (let s = -1; s <= 1; s += 2) { box(176, 15, 15, dark, 0, 9.5, s * 27); box(190, 5, 17, 0x33414f, 0, 18.5, s * 27);
      for (let e = -1; e <= 1; e += 2) st.add(DK.mesh(new T.CylinderGeometry(7.5, 7.5, 15, 8).rotateX(Math.PI / 2), dark, e * 88, 9.5, s * 27)); }
    box(184, 9, 46, navy, 0, 18, 0); box(184, 3, 50, P.vest, 0, 24, 0); box(60, 15, 44, navyLite, -62, 31, 0);
    for (let s = -1; s <= 1; s += 2) { const pad = box(8, 26, 40, P.vest, s * 37, 36, 0); pad.rotation.z = s * -.22; box(5, 6, 44, dark, s * 41, 50, 0); }
    box(58, 4, 44, 0xdcb884, 66, 27.5, 0);
    for (let s = -1; s <= 1; s += 2) box(60, 12, 3, P.vestDark, 66, 31, s * 22); box(3, 12, 44, P.vestDark, 95, 31, 0);
    st.add(DK.mesh(new T.CylinderGeometry(1.8, 1.8, 38, 5), 0x9aa7b3, 92, 46, -18));
    h.add(DK.bake(st));
    const bottleM = DK.mat(0x8ff4ff, { roughness: .35, emissive: 0x2fb9d8, emissiveIntensity: .35 });
    for (let s = -1; s <= 1; s += 2) { h.add(DK.mesh(new T.CapsuleGeometry(8.5, 34, 3, 8).rotateZ(Math.PI / 2), bottleM, -62, 47, s * 11)); h.add(DK.mesh(new T.CylinderGeometry(9, 9, 5, 8).rotateZ(Math.PI / 2), 0xffc62e, -62, 47, s * 11)); }
    const lampM = new T.MeshBasicMaterial({ color: 0x7dffb0 }), lamp = new T.Mesh(new T.IcosahedronGeometry(5, 1), lampM); lamp.position.set(92, 68, -18); h.add(lamp);
    const wheelG = new T.CylinderGeometry(6, 6, 17, 6).rotateX(Math.PI / 2), wm = DK.mat(0x9aa7b3, { roughness: .5, metalness: .2 });
    for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 5; k++) { const w = DK.mesh(wheelG, wm, -72 + k * 36, 9.5, s * 27.5); h.add(w); M.wheels.push(w); }
    const spots = [[50, 0, 8], [68, 0, 9], [86, 0, 8], [52, 0, -9], [72, 0, -10], [59, 1, 8], [78, 1, 7], [62, 1, -9], [84, 0, -9], [69, 2, 5]];
    for (const sp of spots) { const g = new T.Group(); g.add(make('crate').group); g.scale.setScalar(.56); g.position.set(sp[0], 38.5 + sp[1] * 16.5, sp[2]); g.rotation.y = (sp[0] * 7 % 5 - 2) * .12; g.visible = false; h.add(g); M.pile.push(g); }
    h.position.set(DX, -508, 0); scene.add(h); M.lamp = lampM;
  })();

  let vt = 0, flash = 0, beepT = 0, popsSeen = 0;
  L.scene = scene; L.camera = cam;
  L.reset = function () { seed = (seed * 31 + 17) >>> 0; L.S = newState(seed); bub.length = 0; flash = 0; };
  L.step = function (inp) { step(L.S, !!(inp.hold || (inp.keys && inp.keys.Space))); if (G.invincible && L.S.hp < 1) { L.S.hp = 1; L.S.dead = false; } };
  L.progress = function () { return Math.min(1, L.S.banked / GOAL); };
  L.makeBot = function (kind, round, Q) { return makeBot(L, kind, round, Q); };
  L.warp = function (p) { L.S.banked = Math.min(GOAL - 1, Math.floor(p * GOAL)); };
  L.causeText = function () { return { time: 'THE NAVY ARRIVED FIRST', ANCHOR: 'HIT BY AN ANCHOR', BOOM: 'HIT BY A DEPTH CHARGE' }[L.S.cause] || ''; };
  L.tip = function () {
    const S = L.S; let anchorAhead = false; for (const s of S.ships) if (s.anchor && s.x + BOWX > DX - 40 && s.x + BOWX < 820) anchorAhead = true;
    return S.t < 5 ? 'HOLD SPACE TO RISE. LET GO TO SINK'
      : S.air <= 0 && !S.docked ? 'NO AIR: SINK TO THE HIDEOUT'
      : S.docked && S.hold && S.air < .5 ? 'LET GO TO REFILL YOUR AIR'
      : S.alarms === 1 && S.alarmT < 3.2 ? 'ALARM: DIVE CLEAR OF THE DEPTH CHARGES'
      : anchorAhead && S.hits === 0 && S.t < 32 ? 'STAY LOW UNTIL THE ANCHOR HAS PASSED'
      : S.load > 0 && !S.everBanked ? 'CRATES ARE HEAVY: DIVE TO STASH THEM'
      : !S.everGrab && S.t < 22 ? 'RISE UNDER THE SHIP AND GRAB CRATES' : '';
  };
  function sound(e) {
    const k = e[0];
    if (k === 'grab') { G.tone(220, .16, 'square', .08, 160); G.tone(660 + e[1] * 90, .12, 'triangle', .08); }
    else if (k === 'alarm') { for (let i = 0; i < 4; i++) setTimeout(function () { G.tone(i % 2 ? 620 : 880, .13, 'square', .05); }, i * 130); }
    else if (k === 'hit') { flash = .5; G.tone(160, .4, 'sawtooth', .11, 45); G.noise(.3, .14); }
    else if (k === 'bank') { [784, 988, 1319].forEach(function (f, i) { setTimeout(function () { G.tone(f, .14, 'square', .07); }, i * 70); }); }
    else if (k === 'heavy') G.tone(140, .15, 'square', .06);
    else if (k === 'dry') G.tone(200, .3, 'sawtooth', .08, 90);
    else if (k === 'full') G.tone(1175, .1, 'triangle', .06);
    else if (k === 'flag') G.tone(700, .07, 'square', .05);
    else if (k === 'drop') G.tone(320, .25, 'sine', .06, 110);
    else if (k === 'boom') { G.noise(.22, .07); G.tone(120, .25, 'sawtooth', .05, 50); }
  }
  L.sync = function (dt) {
    const S = L.S, t = vt += dt;
    for (const e of S.fx) sound(e); S.fx.length = 0; if (flash > 0) flash -= dt;
    const play = G.state === 'play';
    if (play && S.air < .22 && !S.docked) { beepT -= dt; if (beepT <= 0) { beepT = .45; G.tone(520, .08, 'square', .05); } }
    G.hum(play && S.vest > .3 ? .1 : 0);

    /* camera shake, sky, water, scenery */
    const sh = S.shake > 0 ? S.shake * 14 : 0, shx = sh ? (Math.random() - .5) * sh : 0, shy = sh ? (Math.random() - .5) * sh : 0;
    cam.position.set(camBase.x + shx, camBase.y - shy, camBase.z); cam.lookAt(497 + shx, -292 - shy, 0);
    scroller.position.x = -600 - (((S.scroll % SLEN) + SLEN) % SLEN);
    for (const s of strips) s.update(t);
    waveWater(t, S.scroll);
    for (let i = 0; i < rays.length; i++) rays[i].position.x = ((i * 170 - S.scroll * .2 + Math.sin(t * .4 + i) * 20) % 1500 + 1500) % 1500 - 200;
    for (const c of clouds) { c.position.x -= c.userData.v * dt; if (c.position.x < -2600) c.position.x += 5200; }
    for (const s of schools) { s.group.position.set((((1400 - t * s.v - S.scroll * .6 + s.z * 3) % 2200) + 2200) % 2200 - 500, s.y + Math.sin(t * .5 + s.z) * 14, s.z); s.update(t); }

    /* bubbles: from the tanks while rising, from the hideout while refilling */
    const blow = S.vest > .5;
    if (blow && Math.random() < dt * 16) bub.push({ x: DX + (Math.random() * 64 - 34), y: S.y + 16, v: 70 + Math.random() * 60, r: 1.5 + Math.random() * 2.5, ph: Math.random() * 6 });
    else if (!blow && Math.random() < dt * 3) bub.push({ x: DX - 50, y: S.y - 4, v: 40 + Math.random() * 40, r: 1.2 + Math.random() * 1.4, ph: Math.random() * 6 });
    if (S.docked && S.air < 1 && !S.hold && Math.random() < dt * 14) bub.push({ x: DX - 70 + Math.random() * 24 - 12, y: FLOOR - 30, v: 60 + Math.random() * 50, r: 1.5 + Math.random() * 2, ph: Math.random() * 6 });
    for (const c of S.charges) if (c.live && Math.random() < dt * 10) bub.push({ x: c.x, y: c.y - 18, v: 30 + Math.random() * 40, r: 1.2 + Math.random() * 1.8, ph: Math.random() * 6 });
    for (const u of bub) { u.y -= u.v * dt; u.x += Math.sin(t * 3 + u.ph) * 12 * dt - BG * dt * .3; }
    for (let i = bub.length - 1; i >= 0; i--) if (bub[i].y < SURF + 4) bub.splice(i, 1);
    while (bub.length > 90) bub.shift();
    for (let i = 0; i < bub.length; i++) { const u = bub[i]; dummy.position.set(u.x, -u.y, Math.sin(u.ph * 7) * 16); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(u.r * 1.25); dummy.updateMatrix(); bubM.setMatrixAt(i, dummy.matrix); }
    bubM.count = bub.length; bubM.instanceMatrix.needsUpdate = true;

    /* the sub */
    const blink = S.inv > 0 && Math.floor(t * 14) % 2;
    M.sub.group.visible = !blink; M.sub.group.position.set(DX, -S.y, 0); M.sub.group.rotation.z = -S.tilt;
    let reach = S.grab; for (const s of S.ships) for (const c of s.crates) if (!c.got) { const dx = s.x + c.ox - DX; if (dx > -40 && dx < 150 && c.y < S.y + 10 && S.y - c.y < 90) reach = Math.max(reach, 1 - dx / 150); }
    M.sub.update(t, { tanks: S.vest, load: Math.min(8, S.load * 2), grab: Math.min(1, reach), beam: 1 });
    for (const w of M.wheels) w.rotation.z = -S.scroll / 6;
    const stashed = Math.min(M.pile.length, S.banked); for (let i = 0; i < M.pile.length; i++) M.pile[i].visible = i < stashed;
    M.lamp.color.setHex(Math.floor(t * 2) % 2 ? 0x7dffb0 : 0x1f7a52);

    let ns = 0, nc = 0, na = 0;
    for (const s of S.ships) {
      const bob = Math.sin(t * 1.3 + s.ph) * 1.6;
      if (ns < M.ships.length) { const m = M.ships[ns++]; m.group.visible = true; m.group.position.set(s.x, -SURF + bob, 0); m.group.rotation.z = Math.sin(t * .9 + s.ph) * .012; m.update(t + s.ph); for (let k = 0; k < m.netCr.length; k++) m.netCr[k].visible = k < s.net; }
      for (const c of s.crates) { if (c.got || nc >= M.crates.length) continue; const m = M.crates[nc], r = M.ropes[nc++], cx = s.x + c.ox, sw = Math.sin(t * 1.7 + c.ph) * .05;
        const y0 = (c.ox > -34 && c.ox < 74 ? 208 : KEEL) - bob, len = c.y - 19 - y0;
        m.visible = true; m.position.set(cx + sw * len, -c.y + bob, 0); m.rotation.set(0, Math.sin(t * .6 + c.ph) * .5, sw);
        r.visible = true; r.position.set(cx, -y0, 0); r.rotation.z = Math.PI + sw; r.scale.set(1, len, 1); }
      if (s.anchor && na < M.anchors.length) { const a = M.anchors[na++], sw = Math.sin(t * 1.1 + s.ph) * .025; a.group.visible = true; a.group.position.set(s.x + BOWX, -s.anchor + bob, 22); a.group.rotation.z = sw; a.chain.scale.y = (s.anchor - 54 - 84) / a.len; }
    }
    for (; ns < M.ships.length; ns++) M.ships[ns].group.visible = false;
    for (; nc < M.crates.length; nc++) { M.crates[nc].visible = false; M.ropes[nc].visible = false; }
    for (; na < M.anchors.length; na++) M.anchors[na].group.visible = false;
    for (let i = 0; i < M.takes.length; i++) { const k = S.takes[i], m = M.takes[i]; m.visible = !!k; if (!k) continue; const u = k.t / .22, e = u * u; m.position.set(k.x + (DX - k.x) * e, -(k.y + (S.y + 34 - k.y) * e), 0); m.scale.setScalar(1 - .5 * u); m.rotation.z = u * 2; }
    let n = 0;
    for (const c of S.charges) { if (!c.live || n >= M.charges.length) continue; const m = M.charges[n++], u = Math.min(1, (c.y - SURF - 14) / 60); m.group.visible = true; m.group.position.set(c.x, -c.y, 46 * (1 - u)); m.group.rotation.z = Math.sin(t * 2.4 + c.ph) * .2; m.group.scale.setScalar(1.6); m.update(t + c.ph); }
    for (; n < M.charges.length; n++) M.charges[n].group.visible = false;
    for (let i = 0; i < M.booms.length; i++) { const b = S.booms[i], m = M.booms[i]; m.group.visible = !!b; if (!b) continue; const u = b.t / .55, e = 1 - Math.pow(1 - u, 3);
      m.group.position.set(b.x, -b.y, 12); m.group.scale.setScalar(14 + 62 * e); m.group.rotation.set(t * 3, t * 2, 0); m.m1.opacity = .8 * (1 - u); m.m2.opacity = Math.max(0, .95 - u * 1.6); }
  };

  /* HUD: the shared top bar, an air gauge, warnings over the water, the load over the sub */
  const v3 = new THREE.Vector3();
  function proj(x, y, z) { v3.set(x, -y, z || 0).project(cam); return [(v3.x * .5 + .5) * 1280, (1 - (v3.y * .5 + .5)) * 720]; }
  function tx(ctx, s, x, y, px, col, al) { K.text2d(ctx, s, x, y, px, col, { align: al || 'center' }); }
  L.hud = function (ctx) {
    const S = L.S, fast = Math.floor(vt * 10) % 2;
    K.topHud(ctx, '3 CARGO RAID', L.progress(), S.hp, 'CRATES', S.banked + '/' + GOAL);
    K.panel(ctx, 24, 120, 380, 58); tx(ctx, 'AIR', 44, 158, 2.6, '#bfe6ff', 'left');
    K.bar(ctx, 120, 134, 264, 30, S.air, S.air < .22 ? (fast ? '#ff4f5e' : '#ffc62e') : '#8ff4ff');
    K.panel(ctx, 1000, 120, 256, 58); tx(ctx, 'NAVY IN ' + Math.ceil(S.time), 1128, 158, 2.6, S.time < 10 ? '#ff8a80' : '#ffffff');
    if (G.state !== 'play') return;
    const sign = function (x, y) { ctx.fillStyle = '#04202f'; ctx.fillRect(x - 23, y - 24, 46, 48); ctx.fillStyle = '#ff4d3d'; ctx.fillRect(x - 19, y - 20, 38, 40); ctx.fillStyle = '#fff'; ctx.fillRect(x - 4, y - 13, 8, 16); ctx.fillRect(x - 4, y + 7, 8, 7); };
    for (const s of S.ships) if (s.anchor && s.x + BOWX > W - 40 && fast) { const y = proj(W - 30, s.anchor - 24, 0)[1]; sign(1244, y); tx(ctx, 'ANCHOR', 1214, y + 9, 2.4, '#ff8a80', 'right'); }
    for (const c of S.charges) if (!c.live && fast) { const p = proj(c.x, SURF + 44, 30); sign(p[0], p[1]); }
    for (const c of S.charges) if (c.live) { const p = proj(c.x, c.y, 0), r = 33 + Math.sin(vt * 12) * 5; ctx.strokeStyle = fast ? '#ff4d3d' : '#ffd0c8'; ctx.lineWidth = 4; ctx.setLineDash([9, 8]); ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.3); ctx.stroke(); ctx.setLineDash([]); }
    if (S.docked && S.air < 1 && !S.full) { const hp = proj(DX - 108, FLOOR - 58, 0); tx(ctx, 'AIR +', hp[0], hp[1], 2.4, '#9fe8ff'); }
    if (S.load > 0 && !(S.inv > 0 && fast)) {
      const p = proj(DX, S.y, 0), x = p[0], y = p[1] - 30, bw = 86, f = S.load / MAXLOAD;
      ctx.fillStyle = '#04202f'; ctx.fillRect(x - bw / 2 - 4, y - 62, bw + 8, 17); ctx.fillStyle = f > .7 ? '#ff5a4a' : f > .4 ? '#ffb13d' : '#7dffb0'; ctx.fillRect(x - bw / 2, y - 58, Math.max(8, bw * f), 9);
      tx(ctx, S.load + (S.load === 1 ? ' CRATE' : ' CRATES'), x, y - 72, 2.2, '#ffe066');
      if (f > .7 && Math.floor(vt * 5) % 2) tx(ctx, 'HEAVY', x, y - 100, 2.4, '#ff6b5e');
    }
    if (S.stun > 0 && fast) { const p = proj(DX, S.y + 46, 0); tx(ctx, 'TANKS JAMMED', p[0], p[1], 2.4, '#ff8a80'); }
    for (const q of S.pops) { const p = proj(q.x, q.y - q.t * 40, 0); if (q.t < .9 || fast) tx(ctx, q.txt, p[0], p[1], 2.8, q.col); }
    if (flash > 0) { ctx.fillStyle = 'rgba(255,60,80,' + (flash * .9).toFixed(2) + ')'; ctx.fillRect(0, 0, 1280, 16); ctx.fillRect(0, 704, 1280, 16); ctx.fillRect(0, 0, 16, 720); ctx.fillRect(1264, 0, 16, 720); }
  };
  return L;
}

LEVELS[2] = {
  name: 'CARGO RAID', color: '#8ff4ff', create: create,
  controls: ['HOLD SPACE: BLOW THE TANKS, RISE', 'LET GO: FLOOD THE TANKS, SINK', 'P OR ESC: PAUSE'],
  rules: ['GRAB ' + GOAL + ' CRATES FROM UNDER THE SHIPS', 'CRATES ARE HEAVY. DIVE TO THE HIDEOUT TO STASH THEM', 'ANCHORS AND DEPTH CHARGES COST A HEART'],
  music: { bpm: 112, bass: [38, 0, 0, 38, 45, 0, 38, 0, 36, 0, 0, 36, 43, 0, 45, 0, 38, 0, 0, 38, 45, 0, 38, 0, 41, 0, 0, 41, 40, 0, 36, 0], lead: [62, 0, 65, 0, 69, 0, 0, 67, 0, 65, 0, 62, 0, 0, 60, 0, 62, 0, 65, 0, 69, 0, 72, 0, 70, 0, 69, 0, 65, 0, 0, 0] }
};
})();
