/* NANA GOES FERAL level 3: Guerrilla Warfare. A side-view jetpack arena shooter in a dusk jungle ruin.
   step() is a pure, cloneable simulation (the autopilots plan with clones of it); sync() and hud() only draw it. */
(function () {
'use strict';
const DT = 1 / 60, PI = Math.PI, clamp = K.clamp, AX = 30, TOPY = 16, HW = .4, HH = 1.5, NANA_HP = 100, BOSS_HP = 300, TRUCE_HP = 20;
/* local tuning hooks: ?lapse= and ?lapseD= for the autopilot; ?edmg= ?ebs= ?ecd= ?spt= scale enemy damage, bullet speed, pauses between attacks and spawn times */
const QS = new URLSearchParams(location.search), EDMG = +QS.get('edmg') || 1, EBS = +QS.get('ebs') || 1, ECD = +QS.get('ecd') || 1, SPT = +QS.get('spt') || .6, LEAD = QS.has('lead') ? +QS.get('lead') : 1, DEF_LAPSE = +QS.get('lapse') || .012, DEF_DELAY = QS.has('delay') ? +QS.get('delay') : 12;
/* one-way stone ledges [x0, x1, top] and solid cover blocks standing on the ground [x0, x1, top] */
const LEDGE = [[-25, -16, 4.6], [16, 25, 4.6], [-11.5, -3.5, 6.8], [3.5, 11.5, 6.8], [-4.5, 4.5, 10.4], [-28.5, -20.5, 8.8], [20.5, 28.5, 8.8]];
const COVER = [[-9.7, -8.3, 2.1], [8.3, 9.7, 2.1]];
/* monkeys. k: 0 pistol, 1 jetpack, 2 poo flinger. x: where it appears, h: its ledge (-1 ground), t: seconds into the wave,
   f: wears a red bandana and plays dead once */
const WAVES = [
  [{ k: 0, x: -28, h: -1, t: 0 }, { k: 0, x: 28, h: -1, t: 2.2 }, { k: 0, x: -28, h: -1, t: 4.4 }, { k: 0, x: 28, h: -1, t: 6.6, f: 1 }, { k: 0, x: -28, h: -1, t: 8.8 }, { k: 0, x: 28, h: -1, t: 11 }],
  [{ k: 2, x: -22, h: 0, t: 0 }, { k: 0, x: 28, h: -1, t: 1 }, { k: 2, x: 22, h: 1, t: 3 }, { k: 0, x: -28, h: -1, t: 4.5, f: 1 }, { k: 0, x: 8, h: 3, t: 7 }, { k: 0, x: 28, h: -1, t: 9 }, { k: 0, x: -28, h: -1, t: 11.5, f: 1 }, { k: 1, x: 28, h: -1, t: 14 }],
  [{ k: 1, x: -28, h: -1, t: 0 }, { k: 0, x: 28, h: -1, t: 1, f: 1 }, { k: 0, x: -8, h: 2, t: 3 }, { k: 2, x: 25, h: 6, t: 4 }, { k: 1, x: 28, h: -1, t: 6.5, f: 1 }, { k: 0, x: -28, h: -1, t: 8.5, f: 1 },
    { k: 0, x: 28, h: -1, t: 10.5 }, { k: 2, x: 0, h: 4, t: 12.5 }, { k: 1, x: -28, h: -1, t: 15 }, { k: 0, x: -28, h: -1, t: 17, f: 1 }],
  [{ k: 1, x: 28, h: -1, t: 0 }, { k: 0, x: -28, h: -1, t: 1, f: 1 }, { k: 2, x: -25, h: 5, t: 2.5, f: 1 }, { k: 0, x: 28, h: -1, t: 4 }, { k: 1, x: -28, h: -1, t: 5.5, f: 1 }, { k: 2, x: 0, h: 4, t: 7 },
    { k: 0, x: 28, h: -1, t: 8.5, f: 1 }, { k: 1, x: 28, h: -1, t: 10.5 }, { k: 0, x: -28, h: -1, t: 12.5 }, { k: 2, x: 22, h: 1, t: 14.5 }, { k: 1, x: -28, h: -1, t: 16.5, f: 1 }, { k: 0, x: 28, h: -1, t: 18.5, f: 1 }]
];
const WTOT = [0, 6, 14, 24, 36], PTOT = 45;
const SPAWN = 0, CHASE = 2, AIM = 3, HIDE = 4, DOWN = 5, UP = 6, E_HP = [7, 5, 5];
const B_ENTER = 0, B_IDLE = 1, B_SPIN = 2, B_BURST = 3, B_CROUCH = 4, B_LEAP = 5, B_LAND = 6, B_MORTAR = 7, B_FALL = 8, B_TRUCE = 9, B_RAGE = 10, B_DEAD = 11;

/* ---------- simulation ---------- */
function newState() {
  return { t: 0, live: true, fx: [], wave: 0, si: 0, wt: 0, gap: 2.5, kw: 0, kills: 0, drops: 0, pq: false, pe: false, dead: false, won: false, cause: '',
    p: { x: 0, y: 0, vx: 0, vy: 0, g: true, face: 1, ax: 1, ay: 0, aa: 0, hp: NANA_HP, fuel: 1, wpn: 0, cd: 0, gren: 3, gcd: 0, rev: 0, smear: 0, inv: 0, muz: 0, jet: false, fire: false },
    en: [], eb: [], pb: [], gr: [], pk: [], sw: [], b: null };
}
function cp(o) { return Object.assign({}, o); }
function clone(S) { const o = Object.assign({}, S); o.live = false; o.fx = null; o.p = cp(S.p); o.en = S.en.map(cp); o.eb = S.eb.map(cp); o.pb = S.pb.map(cp); o.gr = S.gr.map(cp); o.pk = S.pk.map(cp); o.sw = S.sw.map(cp); o.b = S.b ? cp(S.b) : null; return o; }
function fx(S, k, x, y, a) { if (S.live && S.fx.length < 240) S.fx.push({ k: k, x: x, y: y, a: a || 0 }); }
/* the highest surface at or below height y under x */
function surf(x, y) { let s = 0; for (const c of COVER) if (x > c[0] && x < c[1] && c[2] <= y + .02 && c[2] > s) s = c[2]; for (const l of LEDGE) if (x > l[0] && x < l[1] && l[2] <= y + .02 && l[2] > s) s = l[2]; return s; }
function inCover(x, y) { for (const c of COVER) if (x > c[0] && x < c[1] && y < c[2]) return true; return false; }
/* is the straight line between two points cut by a cover block? */
function blocked(x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  for (const c of COVER) {
    let t0 = 0, t1 = 1;
    if (Math.abs(dx) < 1e-6) { if (x0 <= c[0] || x0 >= c[1]) continue; } else { let a = (c[0] - x0) / dx, b = (c[1] - x0) / dx; if (a > b) { const s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
    if (Math.abs(dy) < 1e-6) { if (y0 >= c[2]) continue; } else { let a = (-1 - y0) / dy, b = (c[2] - y0) / dy; if (a > b) { const s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
    return true;
  }
  return false;
}
function hurtP(S, d, cause, smear) {
  const p = S.p; if (p.inv > 0 || S.dead) return;
  p.hp -= d * EDMG; p.inv = .6; if (smear) p.smear = 2; fx(S, 'hurt', p.x, p.y + 1);
  if (p.hp <= 0) { p.hp = 0; S.dead = true; S.cause = cause; }
}
function killE(S, e) {
  e.hp = -99; S.kills++; if (e.id < 20) S.kw++; fx(S, 'kill', e.x, e.y + .7, e.k);
  /* health only comes from kills: every second kill drops a banana, and every third banana is a brown one */
  if (S.kills % 2 === 0) { S.drops++; S.pk.push({ x: clamp(e.x, -AX + 1, AX - 1), y: e.y + .3, vy: 3, f: 1, k: S.drops % 3 === 0 ? 1 : 0, t: 10 }); }
}
/* tr = whether the tricks are real (the trick-ignoring bot plans with tr = false) */
function hurtE(S, e, d, tr) {
  if (e.hp <= -99) return;
  if (e.st === DOWN || e.st === UP) return killE(S, e);
  e.hp -= d; e.hit = .12;
  if (e.hp > 0) { fx(S, 'hit', e.x, e.y + .7); return; }
  if (e.f && tr) { e.f = 0; e.hp = 0; e.st = DOWN; e.t = 2.6; e.vx = 0; e.vy = 0; fx(S, 'down', e.x, e.y + .7); } else killE(S, e);
}
function hurtB(S, d, tr) {
  const b = S.b; if (b.st === B_FALL || b.st === B_DEAD || (b.st === B_TRUCE && b.t < .7)) return;
  b.hp -= d; b.hit = .1; fx(S, 'hit', b.x, b.y + 2);
  if (b.hp > 0) return;
  if (!b.fake && tr) { b.fake = 1; b.hp = TRUCE_HP; b.st = B_FALL; b.t = 1.1; for (const e of S.en) fx(S, 'flee', e.x, e.y + .7); S.en.length = 0; S.eb.length = 0; S.sw.length = 0; fx(S, 'bossdown', b.x, b.y); }   /* the fake death: his monkeys scatter */
  else { b.hp = 0; b.st = B_DEAD; b.t = 1.6; S.eb.length = 0; S.sw.length = 0; S.en.length = 0; fx(S, 'bossdead', b.x, b.y + 1.5); }
}
function spawn(S, d, id) {
  const gy = d.h >= 0 ? LEDGE[d.h][2] : 0, sd = d.x < 0 ? 1 : -1;
  S.en.push({ id: id, k: d.k, x: d.x, y: d.k === 1 ? 11 : gy, vx: 0, vy: 0, h: d.h, hp: E_HP[d.k], f: d.f ? 1 : 0, band: d.f ? 1 : 0, st: SPAWN, t: .9, dir: sd, side: -sd, cd: .4 + (id % 3) * .35, ax: sd, ay: 0, fast: 0, hit: 0, bl: 0 });
  fx(S, 'spawn', d.x, gy);
}
function mkBoss() { return { x: AX - 2.5, y: 0, vy: 0, hp: BOSS_HP, st: B_ENTER, t: 1.6, n: 0, k: 0, dir: -1, ax: -1, ay: 0, lx: 0, x0: 0, fake: 0, sum: 0, bait: 0, hit: 0 }; }
function shoot(S, ax, ay) {
  const p = S.p, w = p.wpn, ox = p.x, oy = p.y + 1.05, base = Math.atan2(ay, ax), range = w ? 42 : 15, sp = w ? 52 : 34;
  /* aim assist: the target closest to the pressed direction, inside that direction's 45 degree sector */
  let best = .42, dir = base;
  function tryT(tx, ty) { const dx = tx - ox, dy = ty - oy, d = Math.hypot(dx, dy); if (d > range || d < .3) return; let a = Math.atan2(dy, dx) - base; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) + d * .002; if (a < best) { best = a; dir = Math.atan2(dy, dx); } }
  for (const e of S.en) if (e.st !== SPAWN && !(e.st === DOWN && e.t > 1.9)) tryT(e.x, e.y + (e.st === DOWN ? .3 : .85));
  const b = S.b; if (b && b.st !== B_FALL && b.st !== B_DEAD) tryT(b.x, b.y + 1.8);
  S.pb.push({ x: ox + Math.cos(dir) * .7, y: oy + Math.sin(dir) * .7, vx: Math.cos(dir) * sp, vy: Math.sin(dir) * sp, t: range / sp, w: w, m: 0 });
  p.cd = w ? .8 : .14; p.muz = .06; p.aa = dir; fx(S, w ? 'dart' : 'shot', ox, oy, dir);
}
function boom(S, x, y, tr) {
  fx(S, 'boom', x, y, 3.2);
  for (const e of S.en) if (e.st !== SPAWN && !(e.st === DOWN && e.t > 1.9) && Math.hypot(e.x - x, e.y + .6 - y) < 3.2) hurtE(S, e, 6, tr);
  const b = S.b; if (b && Math.abs(b.x - x) < 3.6 && Math.abs(b.y + 1.7 - y) < 4) hurtB(S, 10, tr);
}
function enemy(S, e) {
  const p = S.p, dx = p.x - e.x, sx = dx < 0 ? -1 : 1, adx = Math.abs(dx);
  if (e.hit > 0) e.hit -= DT;
  if (e.st === SPAWN) { e.t -= DT; if (e.t <= 0) e.st = CHASE; return; }
  if (e.st === DOWN || e.st === UP) {
    /* playing dead: drop to the surface below, lie still, then get back up with a fast three-shot burst */
    const s = surf(e.x, e.y); if (e.y > s) { e.vy -= 30 * DT; e.y = Math.max(s, e.y + e.vy * DT); }
    e.t -= DT;
    if (e.t <= 0) { if (e.st === DOWN) { e.st = UP; e.t = .5; fx(S, 'up', e.x, e.y); } else { e.hp = 3; e.vy = 0; e.st = AIM; e.t = 0; e.fast = 1; } }
    return;
  }
  if (e.k === 0) {            /* pistol monkey: chase along its own surface, aim, shoot, take cover */
    const lo = e.h < 0 ? -AX + 1 : LEDGE[e.h][0] + .5, hi = e.h < 0 ? AX - 1 : LEDGE[e.h][1] - .5; let v = 0;
    if (e.st === CHASE) {
      e.dir = sx; v = adx > 9 ? sx * 5.2 : adx < 5 && e.bl < 1.5 ? -sx * 3 : 0; e.cd -= DT;
      if (adx < 13 && Math.abs(p.y - e.y) < 13) {
        if (blocked(e.x, e.y + .9, p.x, p.y + .8)) { e.bl += DT; if (e.bl > 1.5 && adx > 1.5) v = sx * 5.2; }
        else { e.bl = 0; if (e.cd <= 0) { e.st = AIM; e.t = 0; } }
      }
    } else if (e.st === HIDE) {
      let tx = e.x - sx * 3;
      if (e.h < 0) for (const c of COVER) { const far = p.x > (c[0] + c[1]) / 2 ? c[0] - .9 : c[1] + .9; if (Math.abs(far - e.x) < 8 && Math.abs(far - p.x) > 3) tx = far; }
      v = Math.abs(tx - e.x) < .15 ? 0 : tx > e.x ? 4.4 : -4.4; e.t -= DT; if (e.t <= 0) { e.st = CHASE; e.cd = .35; }
    }
    /* monkeys vault over cover blocks but never stop inside one */
    if (e.h < 0 && v === 0) for (const c of COVER) if (e.x > c[0] - .55 && e.x < c[1] + .55) v = p.x < e.x ? -4 : 4;
    e.x = clamp(e.x + v * DT, lo, hi); e.vx = v;
  } else if (e.k === 1) {     /* jetpack monkey: holds a slot above and to one side of Nana, aims, shoots, then crosses over her */
    const tx = clamp(p.x + e.side * 7.5, -AX + 1.5, AX - 1.5), ty = clamp(p.y + 5.5, 5, 13.5);
    if (e.st !== AIM) { e.vx = clamp((tx - e.x) * 3, -6.5, 6.5); e.vy = clamp((ty - e.y) * 3, -5, 5); e.x += e.vx * DT; e.y += e.vy * DT; e.dir = sx; }
    if (e.st === CHASE) { e.cd -= DT; if (e.cd <= 0 && Math.abs(tx - e.x) < 2.5 && Math.abs(ty - e.y) < 2.5) { e.st = AIM; e.t = 0; } }
    else if (e.st === HIDE) { e.t -= DT; if (e.t <= 0) { e.st = CHASE; e.cd = .5; } }
  } else {                    /* poo flinger: keeps its distance on its ledge and lobs */
    const lo = LEDGE[e.h][0] + .5, hi = LEDGE[e.h][1] - .5; let v = 0;
    if (e.st === CHASE) { e.dir = sx; v = adx > 11 ? sx * 2.6 : adx < 6 ? -sx * 2.6 : 0; e.cd -= DT; if (e.cd <= 0 && adx < 22) { e.st = AIM; e.t = 0; } }
    else if (e.st === HIDE) { e.t -= DT; if (e.t <= 0) { e.st = CHASE; e.cd = .3; } }
    e.x = clamp(e.x + v * DT, lo, hi); e.vx = v;
  }
  if (e.st === AIM) {
    /* every shot is shown first: the aim follows Nana, locks, and only then fires */
    const mx = e.x + e.dir * .4, my = e.y + .95, LK = e.k === 2 ? .5 : .45, AT = e.fast ? .62 : e.k === 2 ? .85 : .7;
    if (e.t < LK) {
      e.dir = sx;
      /* shots lead Nana: they go where she will be if she keeps moving the same way, so the answer to a locked line is to change direction */
      if (e.k === 2) { e.ax = clamp(p.x + p.vx * .6 * LEAD, -AX + 1, AX - 1); e.ay = surf(e.ax, (p.g ? p.y : surf(p.x, p.y)) + .05); }
      else {
        const tt = (AT - e.t) + Math.hypot(p.x - mx, p.y + .8 - my) / (14.5 * EBS), lx = clamp(p.x + p.vx * tt * LEAD, -AX + .6, AX - .6), ly = Math.max(.8, p.y + .8 + (p.g ? 0 : p.vy * tt * .4 * LEAD)), d = Math.hypot(lx - mx, ly - my) || 1;
        e.ax = (lx - mx) / d; e.ay = (ly - my) / d;
      }
    }
    e.t += DT;
    if (e.t >= AT) {
      if (e.k === 2) { const T = clamp(Math.hypot(e.ax - e.x, e.ay - my) / 11, .75, 1.3); S.eb.push({ k: 1, x: e.x, y: my + .3, vx: (e.ax - e.x) / T, vy: (e.ay - my - .3) / T + 10 * T, t: 4, tx: e.ax, ty: e.ay }); }
      else {
        /* pistol: two shots down the same line, the second one slower. jetpack, or a monkey that just got back up: a three-way spread */
        const fan = e.fast || e.k === 1, n = fan ? 3 : 2, a0 = Math.atan2(e.ay, e.ax);
        for (let i = 0; i < n; i++) { const a = fan ? a0 + (i - 1) * .15 : a0, v = (fan ? 14 : 15 - i * 3) * EBS; S.eb.push({ k: 0, x: mx, y: my, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 3.2, d: 12, c: 'shot' }); }
      }
      fx(S, e.k === 2 ? 'fling' : 'eshot', mx, my); e.fast = 0; e.st = HIDE; e.t = (e.k === 0 ? 1 : e.k === 1 ? 1.2 : 1.4) * ECD; if (e.k === 1) e.side = -e.side;
    }
  }
}
function boss(S, tr) {
  const b = S.b, p = S.p, dx = p.x - b.x, sx = dx < 0 ? -1 : 1, ph = b.hp > 200 ? 1 : b.hp > 100 ? 2 : 3;
  if (b.hit > 0) b.hit -= DT;
  if (b.y > 0 && b.st !== B_LEAP) { b.vy -= 40 * DT; b.y = Math.max(0, b.y + b.vy * DT); }
  switch (b.st) {
    case B_ENTER: b.x -= 3 * DT; b.t -= DT; if (b.t <= 0) { b.st = B_IDLE; b.t = 1; } break;
    case B_IDLE: {
      b.dir = sx; const adx = Math.abs(dx); if (adx > 13) b.x += sx * 2.2 * DT; else if (adx < 7) b.x -= sx * 1.6 * DT; b.x = clamp(b.x, -AX + 2, AX - 2);
      /* phase 3 calls two more monkeys, once */
      if (ph === 3 && !b.sum) { b.sum = 1; spawn(S, { k: 0, x: -AX + 2, h: -1 }, 20); spawn(S, { k: 0, x: AX - 2, h: -1, f: 1 }, 21); }
      b.t -= DT;
      if (b.t <= 0) {
        /* phase 1: minigun. phase 2: minigun, leap. phase 3: minigun, coconut mortar, leap */
        const a = ph === 1 ? 0 : ph === 2 ? b.n % 2 : b.n % 3; b.n++; b.t = 0;
        if (a === 0) b.st = B_SPIN; else if (a === 2 || ph === 2) { b.st = B_CROUCH; b.lx = clamp(p.x, -AX + 3, AX - 3); b.x0 = b.x; } else b.st = B_MORTAR;
      }
      break;
    }
    case B_SPIN: {      /* the minigun spins up for 0.8 s; its aim locks at 0.55 s */
      if (b.t < .55) { const gy = b.y + 2.1, tt = (.8 - b.t) + .3 + Math.hypot(dx, p.y + .8 - gy) / (18 * EBS), lx = clamp(p.x + p.vx * tt * LEAD, -AX + .6, AX - .6), ly = Math.max(.8, p.y + .8 + (p.g ? 0 : p.vy * tt * .4 * LEAD)), d = Math.hypot(lx - b.x, ly - gy) || 1; b.dir = lx < b.x ? -1 : 1; b.ax = (lx - b.x) / d; b.ay = (ly - gy) / d; }
      b.t += DT; if (b.t >= .8) { b.st = B_BURST; b.t = 0; b.k = 0; } break;
    }
    case B_BURST: {     /* eleven bullets in one second, sweeping upward through about 20 degrees */
      b.t += DT;
      while (b.k < 11 && b.t >= b.k * .1) {
        const a = Math.atan2(b.ay, b.ax) + b.dir * (b.k / 10 - .45) * .36, c = Math.cos(a), s = Math.sin(a);
        S.eb.push({ k: 0, x: b.x + c * 2.2, y: b.y + 2.1 + s * 2.2, vx: c * 18 * EBS, vy: s * 18 * EBS, t: 3, d: 8, c: 'minigun' }); b.k++; fx(S, 'eshot', b.x, b.y + 2);
      }
      if (b.t >= 1.15) { b.st = B_IDLE; b.t = (ph === 1 ? 1.5 : ph === 2 ? 1.2 : .9) * ECD; } break;
    }
    case B_CROUCH: b.t += DT; if (b.t >= .75) { b.st = B_LEAP; b.t = 0; fx(S, 'leap', b.x, b.y); } break;
    case B_LEAP: {
      b.t += DT; const u = Math.min(1, b.t / .8); b.x = b.x0 + (b.lx - b.x0) * u; b.y = 26 * u * (1 - u);
      if (u >= 1) {
        b.y = 0; b.vy = 0; b.st = B_LAND; b.t = .55; S.sw.push({ x: b.x, d: -1, t: .9 }, { x: b.x, d: 1, t: .9 }); fx(S, 'land', b.x, 0);
        if (Math.abs(p.x - b.x) < 2.1 && p.y < 3.4) hurtP(S, 30, 'crush');
      }
      break;
    }
    case B_LAND: b.t -= DT; if (b.t <= 0) { b.st = B_IDLE; b.t = (ph === 2 ? 1.1 : .8) * ECD; } break;
    case B_MORTAR: {
      b.t += DT;
      if (b.t >= .7) {
        const gy = p.g ? p.y : surf(p.x, p.y);
        for (let i = -1; i <= 1; i++) { const tx = clamp(p.x + i * 4.5, -AX + 1, AX - 1), ty = surf(tx, gy + .05), T = 1.3 + (i + 1) * .15, y0 = b.y + 3.2; S.eb.push({ k: 2, x: b.x, y: y0, vx: (tx - b.x) / T, vy: (ty - y0) / T + 10 * T, t: 5, tx: tx, ty: ty }); }
        fx(S, 'fling', b.x, b.y + 3); b.st = B_IDLE; b.t = 1.3 * ECD;
      }
      break;
    }
    case B_FALL: b.t -= DT; if (b.t <= 0) { b.st = B_TRUCE; b.t = 0; b.dir = sx; } break;
    case B_TRUCE: {     /* he kneels and holds out a hand. The hand is a grab; the sliver of health left on his bar is real */
      b.t += DT; const hx = b.x + b.dir * 1.3;
      if (b.t >= .7 && !b.bait) { b.bait = 1; S.pk.push({ x: hx + b.dir * .6, y: 0, vy: 0, f: 0, k: 2, t: 99 }); }
      if (tr && b.t >= .7 && Math.abs(p.x - hx) < 2.7 && p.y < 5.4) { S.dead = true; S.cause = 'grab'; fx(S, 'grab', b.x, b.y); }
      if (b.t >= 7.5) { b.st = B_RAGE; b.t = .9; b.hp = 40; for (let i = S.pk.length - 1; i >= 0; i--) if (S.pk[i].k === 2) S.pk.splice(i, 1); }
      break;
    }
    case B_RAGE: b.t -= DT; if (b.t <= 0) { b.st = B_IDLE; b.t = .5; } break;
    case B_DEAD: b.t -= DT; if (b.t <= 0) S.won = true; break;
  }
}
function step(S, k, tr) {
  if (S.dead || S.won) return;
  const p = S.p; S.t += DT;
  /* --- Nana: walk, jetpack, land --- */
  let mx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), ax = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), ay = (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0);
  if (p.rev > 0) { mx = -mx; ax = -ax; ay = -ay; p.rev -= DT; }
  if (p.smear > 0) p.smear -= DT; if (p.inv > 0) p.inv -= DT; if (p.muz > 0) p.muz -= DT;
  p.vx = mx * 7.5; if (mx) p.face = mx;
  p.jet = !!(k.KeyW || k.Space) && p.fuel > 0;
  if (p.jet) { p.vy = Math.min(p.vy + 62 * DT, 9.5); p.fuel = Math.max(0, p.fuel - DT / 1.6); }
  p.vy = Math.max(p.vy - 30 * DT, -18);
  let nx = clamp(p.x + p.vx * DT, -AX + .6, AX - .6);
  for (const c of COVER) if (nx + HW > c[0] && nx - HW < c[1] && p.y < c[2] - .02) nx = p.x < (c[0] + c[1]) / 2 ? c[0] - HW : c[1] + HW;
  p.x = nx;
  const oy = p.y; let ny = p.y + p.vy * DT; p.g = false;
  if (p.vy <= 0) {
    let s = 0;
    for (const c of COVER) if (p.x + HW > c[0] && p.x - HW < c[1] && oy >= c[2] - .02 && c[2] > s) s = c[2];
    for (const l of LEDGE) if (p.x > l[0] - .25 && p.x < l[1] + .25 && oy >= l[2] - .02 && l[2] > s) s = l[2];
    if (ny <= s) { ny = s; p.vy = 0; p.g = true; }
  }
  if (ny > TOPY - HH) { ny = TOPY - HH; if (p.vy > 0) p.vy = 0; }
  p.y = ny; if (p.g) p.fuel = Math.min(1, p.fuel + DT);
  /* --- weapons: arrows aim and fire, Q swaps, E throws --- */
  p.cd -= DT; p.gcd -= DT; p.fire = !!(ax || ay);
  if (p.fire) { p.ax = ax; p.ay = ay; if (ax) p.face = ax; if (p.cd <= 0) shoot(S, ax, ay); } else { p.ax = p.face; p.ay = 0; }
  if (k.KeyQ && !S.pq) { p.wpn ^= 1; p.cd = Math.max(p.cd, .2); fx(S, 'swap', p.x, p.y); }
  S.pq = !!k.KeyQ;
  if (k.KeyE && !S.pe && p.gren > 0 && p.gcd <= 0) { const dx = ax || p.face; p.gren--; p.gcd = .6; S.gr.push({ x: p.x + dx * .5, y: p.y + 1.2, vx: dx * 9, vy: 8.5 + ay * 3.5, t: 1.8 }); fx(S, 'throw', p.x, p.y + 1.2); }
  S.pe = !!k.KeyE;
  for (let i = S.pb.length - 1; i >= 0; i--) {
    const b = S.pb[i]; b.x += b.vx * DT; b.y += b.vy * DT; b.t -= DT;
    let gone = b.t <= 0 || b.x < -AX || b.x > AX || b.y < 0 || (!b.w && inCover(b.x, b.y));
    if (!gone) {
      for (const e of S.en) {
        if (e.st === SPAWN || e.hp <= -99 || (e.st === DOWN && e.t > 1.9)) continue;
        const low = e.st === DOWN; if (Math.abs(b.x - e.x) > (low ? .9 : .7) || b.y < e.y - .15 || b.y > e.y + (low ? .8 : 1.7)) continue;
        if (b.w) { if (b.m & (1 << e.id)) continue; b.m |= 1 << e.id; }      /* the blowpipe dart pierces: each monkey once */
        hurtE(S, e, b.w ? 4 : 1, tr); if (!b.w) { gone = true; break; }
      }
      const g = S.b;
      if (!gone && g && g.st !== B_FALL && g.st !== B_DEAD && Math.abs(b.x - g.x) < 1.35 && b.y > g.y && b.y < g.y + 3.5 && !(b.m & (1 << 30))) { b.m |= 1 << 30; hurtB(S, b.w ? 4 : 1, tr); if (!b.w) gone = true; }
    }
    if (gone) S.pb.splice(i, 1);
  }
  for (let i = S.gr.length - 1; i >= 0; i--) {
    const g = S.gr[i], gy = g.y; g.vy -= 24 * DT; g.x += g.vx * DT; g.y += g.vy * DT; g.t -= DT;
    let hit = g.t <= 0 || Math.abs(g.x) > AX - .3 || inCover(g.x, g.y) || (g.vy < 0 && g.y <= surf(g.x, gy));
    if (!hit) for (const e of S.en) if (e.st !== SPAWN && Math.abs(g.x - e.x) < .7 && g.y > e.y && g.y < e.y + 1.4) hit = true;
    const b = S.b; if (!hit && b && b.st !== B_DEAD && Math.abs(g.x - b.x) < 1.4 && g.y > b.y && g.y < b.y + 3.5) hit = true;
    if (hit) { S.gr.splice(i, 1); boom(S, g.x, g.y, tr); }
  }
  /* --- monkeys and their shots --- */
  for (const e of S.en) enemy(S, e);
  for (let i = S.en.length - 1; i >= 0; i--) if (S.en[i].hp <= -99) S.en.splice(i, 1);
  for (let i = S.eb.length - 1; i >= 0; i--) {
    const b = S.eb[i], by = b.y; if (b.k) b.vy -= 20 * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.t -= DT;
    let gone = b.t <= 0 || Math.abs(b.x) > AX + 1 || b.y > TOPY + 8;
    if (b.k === 0) gone = gone || b.y < 0 || inCover(b.x, b.y);
    else if (b.vy < 0 && b.y <= (b.k === 2 ? b.ty : surf(b.x, by))) {
      gone = true;
      if (b.k === 2) { fx(S, 'boom', b.x, b.ty, 2.4); if (Math.abs(p.x - b.x) < 2.4 && Math.abs(p.y + .7 - b.ty) < 2.6) hurtP(S, 16, 'coconut'); } else fx(S, 'splat', b.x, b.y);
    }
    if (!gone && b.k < 2 && Math.abs(b.x - p.x) < HW + .2 && b.y > p.y - .2 && b.y < p.y + HH + .2) { gone = true; if (b.k) hurtP(S, 8, 'poo', true); else hurtP(S, b.d, b.c); }
    if (gone) S.eb.splice(i, 1);
  }
  for (let i = S.sw.length - 1; i >= 0; i--) {
    const w = S.sw[i]; w.x += w.d * 13 * DT; w.t -= DT;
    if (w.t <= 0 || Math.abs(w.x) > AX) { S.sw.splice(i, 1); continue; }
    if (Math.abs(p.x - w.x) < .7 && p.y < .9) hurtP(S, 18, 'wave');
  }
  /* --- bananas: yellow heals 20, brown reverses the controls for 4 s, the golden bunch is the gorilla's bait --- */
  for (let i = S.pk.length - 1; i >= 0; i--) {
    const b = S.pk[i];
    if (b.f) { const s = surf(b.x, b.y); b.vy -= 24 * DT; b.y += b.vy * DT; if (b.vy < 0 && b.y <= s) { b.y = s; b.f = 0; } }
    b.t -= DT; if (b.t <= 0) { S.pk.splice(i, 1); continue; }
    if (Math.abs(p.x - b.x) < .85 && p.y < b.y + 1.2 && p.y + HH > b.y - .2) {
      S.pk.splice(i, 1);
      if (b.k === 1 && tr) { p.rev = 4; fx(S, 'brown', b.x, b.y); } else { p.hp = Math.min(NANA_HP, p.hp + (b.k === 2 ? 40 : 20)); fx(S, 'pick', b.x, b.y); }
    }
  }
  /* --- four waves, then the gorilla --- */
  if (S.b) boss(S, tr);
  else if (S.gap > 0) S.gap -= DT;
  else if (S.wave < WAVES.length) {
    const W = WAVES[S.wave]; S.wt += DT;
    while (S.si < W.length && W[S.si].t * SPT <= S.wt) { spawn(S, W[S.si], S.si); S.si++; }
    if (S.si >= W.length && !S.en.length) { S.wave++; S.si = 0; S.wt = 0; S.gap = 3; p.gren = Math.min(5, p.gren + 1); fx(S, 'wave', 0, 0); }
  } else { S.b = mkBoss(); fx(S, 'boss', 0, 0); }
}
function progress(S) { const b = S.b, bf = !b ? 0 : S.won || b.st === B_DEAD ? 1 : b.fake ? .9 : (1 - b.hp / BOSS_HP) * .9; return Math.min(1, (S.kw + bf * (PTOT - WTOT[4])) / PTOT); }

/* ---------- autopilots ----------
   good / perfect: every 4 ticks try six moves (left, stay, right, each with and without the jetpack) on clones of the game for
   0.75 s and keep the one that loses the least health; aim at the nearest threat. They know the tricks: they leave brown
   bananas alone, shoot bodies that are still lying there, and never go near the gorilla's hand. good plays like a person:
   it sees the arena a fifth of a second late and has seeded lapses where its hands freeze. perfect has neither.
   naive: plans as if brown bananas, bodies and the truce were honest. none / hold: no input / constant input. */
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], ACTS = [[0, 0], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1]], HOR = 45;
function makeBot(L, kind, round, Q) {
  if (kind === 'none') return function () { return { keys: {} }; };
  if (kind === 'hold') return function () { return { keys: { KeyD: true, KeyW: true, ArrowRight: true } }; };
  const naive = kind === 'naive', tr = !naive, rr = K.rng(4242 + round * 977);
  const lapseP = kind === 'good' ? DEF_LAPSE : 0, lapseD = +((Q && Q.get('lapseD')) || 40);
  const delay = kind === 'good' ? DEF_DELAY : 0, hist = [];
  let act = ACTS[0], n = 0, lapse = 0, keys = {}, qcd = 0, ecd = 0;
  function target(s) {
    const p = s.p; let best = null, bs = 1e9;
    for (const e of s.en) {
      if (e.st === SPAWN) continue; const down = e.st === DOWN || e.st === UP; if (down && (!tr || (e.st === DOWN && e.t > 2))) continue;
      const sc = Math.hypot(e.x - p.x, e.y - p.y) - (down ? 8 : 0) - (e.st === AIM ? 2 : 0); if (sc < bs) { bs = sc; best = { x: e.x, y: e.y + (down ? .3 : .7), b: 0 }; }
    }
    const b = s.b;
    if (b && b.st !== B_FALL && b.st !== B_DEAD && (tr || b.st !== B_TRUCE)) { const sc = Math.hypot(b.x - p.x, b.y - p.y) + 3; if (sc < bs) best = { x: b.x, y: b.y + 1.8, b: 1 }; }
    return best;
  }
  /* turn an intended move into keys; a bot that knows about brown bananas presses the opposite keys while reversed */
  function mk(s, a, tg) {
    const k = {}, f = tr && s.p.rev > 0 ? -1 : 1, mx = a[0] * f;
    if (mx < 0) k.KeyA = true; else if (mx > 0) k.KeyD = true; if (a[1]) k.KeyW = true;
    if (tg) {
      const d = DIRS[((Math.round(Math.atan2(tg.y - s.p.y - 1.05, tg.x - s.p.x) / (PI / 4)) % 8) + 8) % 8], ax = d[0] * f, ay = d[1] * f;
      if (ax < 0) k.ArrowLeft = true; else if (ax > 0) k.ArrowRight = true; if (ay > 0) k.ArrowUp = true; else if (ay < 0) k.ArrowDown = true;
    }
    return k;
  }
  function ehp(s) { let h = s.b ? Math.max(0, s.b.hp) : 0; for (const e of s.en) h += Math.max(0, e.hp) + (e.f ? 1 : 0) + 1; return h; }
  function score(s, a) {
    const q = clone(s), h0 = ehp(s); let tg = null;
    for (let f = 0; f < HOR; f++) { if (f % 6 === 0) tg = target(q); step(q, mk(q, a, tg), tr); if (q.dead || q.won) break; }
    const p = q.p; let sc = (p.hp - s.p.hp) * 12 + (q.dead ? -6000 : 0) + (q.won ? 4000 : 0) + (h0 - ehp(q)) * 3 + p.fuel * 3 + (p.g ? 1.5 : 0) - Math.max(0, Math.abs(p.x) - 26) * 2;
    if (tr && p.rev > s.p.rev + 1) sc -= 400;
    tg = target(q); if (tg) sc -= Math.abs(Math.abs(tg.x - p.x) - (tg.b ? 11 : 8)) * 1.2;
    if (p.hp <= 80) { let d = 30; for (const b of q.pk) if (b.k !== 1 || !tr) d = Math.min(d, Math.hypot(b.x - p.x, b.y - p.y)); sc -= d * 1.5; }
    if (!tr && q.b && q.b.st === B_TRUCE) sc -= Math.hypot(q.b.x + q.b.dir * 1.3 - p.x, p.y) * 4;
    return sc;
  }
  return function () {
    const s = L.S; if (qcd > 0) qcd--; if (ecd > 0) ecd--;
    let view = s; if (delay) { hist.push(clone(s)); if (hist.length > delay) hist.shift(); view = hist[0]; }
    if (lapse > 0) { lapse--; return { keys: keys }; }
    if (n++ % 4 === 0) {
      if (lapseP && rr() < lapseP) { lapse = lapseD; return { keys: keys }; }
      let best = -1e18, nb = act; for (const a of ACTS) { const sc = score(view, a) + (a === act ? 1 : 0); if (sc > best) { best = sc; nb = a; } }
      act = nb;
    }
    const tg = target(s); keys = mk(s, act, tg);
    if (tg) {
      const d = Math.hypot(tg.x - s.p.x, tg.y - s.p.y - 1), want = d > 14.5 ? 1 : 0;
      if (s.p.wpn !== want && qcd === 0) { keys.KeyQ = true; qcd = 40; }
      if (s.p.gren > 0 && ecd === 0 && d > 5 && d < 8.5 && Math.abs(tg.y - s.p.y - 1) < 2 && (tg.b || s.en.length > 1)) { keys.KeyE = true; ecd = 150; }
    }
    return { keys: keys };
  };
}

/* ---------- the level ---------- */
function create(G) {
  const L = {}, scene = new THREE.Scene(), CY = 6.5, CZ = 25, CXM = 16.1;
  scene.background = new THREE.Color(0x1b0f30); scene.fog = new THREE.Fog(0x2b1747, 46, 130);
  const cam = new THREE.PerspectiveCamera(36, 16 / 9, 1, 400); cam.position.set(0, CY, CZ); cam.lookAt(0, CY, 0);
  const grad = K.tex(4, 1, function (c) { ['#505050', '#8c8c8c', '#cfcfcf', '#ffffff'].forEach(function (v, i) { c.fillStyle = v; c.fillRect(i, 0, 1, 1); }); }, true);
  function toon(c, o) { return new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: grad }, o || {})); }
  function glow(c, o) { return new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {})); }
  function gloss(c) { return new THREE.MeshPhongMaterial({ color: c, shininess: 80, specular: 0x9988bb }); }
  function unlit(m) { m.castShadow = false; m.receiveShadow = false; return m; }
  const M = { dark: toon(0x2b2233), white: glow(0xffffff), red: toon(0xff3344), metal: gloss(0xaab3c8), stoneL: toon(0x9a92b8), stoneD: toon(0x4a3d63), moss: toon(0x58c050), teal: glow(0x35e0c0), flame: glow(0xffb347) };

  /* light: warm low sun from the front, purple rim from behind, torches and a crystal as coloured point lights */
  scene.add(new THREE.HemisphereLight(0xa596e6, 0x1c2a22, 1.15));
  const sun = new THREE.DirectionalLight(0xffc9a0, 2); sun.position.set(-14, 30, 24); sun.target.position.set(0, 4, 0); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006;
  const shc = sun.shadow.camera; shc.left = -42; shc.right = 42; shc.top = 26; shc.bottom = -12; shc.near = 1; shc.far = 95; scene.add(sun);
  const rim = new THREE.DirectionalLight(0xc070ff, 1.6); rim.position.set(16, 18, -14); scene.add(rim);
  for (const sx of [-18, 18]) { const pl = new THREE.PointLight(0xff8a3c, 170, 36, 2); pl.position.set(sx, 12.6, -2.5); scene.add(pl); }
  const cry = new THREE.PointLight(0x3cf0d0, 110, 26, 2); cry.position.set(0, 13.4, 1); scene.add(cry);
  const mlight = new THREE.PointLight(0xffe08a, 0, 14, 2); scene.add(mlight);
  const blight = new THREE.PointLight(0xff7a2a, 0, 26, 2); scene.add(blight);

  /* dusk sky, sun, three canopy layers fading into the fog */
  const sky = unlit(new THREE.Mesh(new THREE.PlaneGeometry(340, 150), new THREE.MeshBasicMaterial({ fog: false, map: K.tex(4, 128, function (c, w, h) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#120a26'); g.addColorStop(.42, '#3b1a55'); g.addColorStop(.66, '#8f3470'); g.addColorStop(.8, '#ff8a4a'); g.addColorStop(1, '#ffd27a'); c.fillStyle = g; c.fillRect(0, 0, w, h); }) })));
  sky.position.set(0, 30, -125); scene.add(sky);
  const sunDisc = unlit(new THREE.Mesh(new THREE.CircleGeometry(15, 28), new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false }))); sunDisc.position.set(-36, 6, -123); scene.add(sunDisc);
  function canopy(z, y0, col, n, seed, r0, r1, span) {
    const r = K.rng(seed), parts = [];
    for (let i = 0; i < n; i++) {
      const rad = r0 + r() * (r1 - r0), x = -span + (i + r() * .8) * (2 * span / n);
      parts.push({ g: new THREE.IcosahedronGeometry(rad, 1), m: K.T(x, y0 + r() * rad * .8, z + r() * 3), c: col });
      if (i % 2 === 0) parts.push({ g: new THREE.CylinderGeometry(.5, .9, y0 + 4, 5), m: K.T(x + 1, (y0 + 4) / 2 - 2, z + 1), c: 0x1a1426 });
    }
    const m = new THREE.Mesh(K.merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); scene.add(m);
  }
  canopy(-20, 11, 0x1e4a38, 24, 11, 4, 6.5, 70); canopy(-38, 13, 0x24365a, 22, 12, 5, 9, 90); canopy(-64, 17, 0x3b2a66, 18, 13, 8, 13, 120);

  /* the ruin behind the arena: a stepped temple with a glowing doorway, two torch pillars, side walls */
  [[48, 5, 0], [34, 5, 5], [20, 6, 10]].forEach(function (s, i) { K.box(s[0], s[1], 7, M.stoneD, 0, s[2] + s[1] / 2, -11.5 - i * 1.6, scene); K.box(s[0] + .6, .5, 7.4, toon(0x5d4f7c), 0, s[2] + s[1], -11.5 - i * 1.6, scene); });
  unlit(K.box(3.4, 4.2, .3, M.teal, 0, 12.2, -11.05, scene)); K.box(4.6, .7, .8, M.stoneL, 0, 14.7, -11, scene);
  for (const sx of [-2.3, 2.3]) K.box(.9, 4.6, .8, M.stoneL, sx, 12.3, -11, scene);
  for (const sx of [-18, 18]) { K.cyl(1.1, 1.4, 12.4, 8, M.stoneD, sx, 6.2, -5.5, scene); K.cyl(1.5, 1.1, .7, 8, M.stoneL, sx, 12.4, -5.5, scene); unlit(K.sph(.6, M.flame, sx, 13.3, -5.5, scene)); }
  for (const sx of [-32.6, 32.6]) K.box(4, 22, 14, M.stoneD, sx, 11, -1, scene);
  K.box(96, 4, 26, toon(0x2f4f38), 0, -2.03, -3, scene);
  const pathTex = K.tex(256, 32, function (c, w, h) {
    const r = K.rng(5); c.fillStyle = '#7e7896'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) { c.fillStyle = r() < .5 ? '#8f89aa' : '#6c6684'; c.fillRect(i * 16 + 1, 1, 14, h - 2); }
    for (let i = 0; i < 46; i++) { c.fillStyle = 'rgba(90,180,80,' + (.25 + r() * .4) + ')'; c.fillRect(r() * w, r() * h, 4 + r() * 10, 2 + r() * 3); }
  });
  pathTex.wrapS = THREE.RepeatWrapping; pathTex.repeat.set(5, 1);
  K.box(61, .1, 3.8, new THREE.MeshToonMaterial({ map: pathTex, gradientMap: grad }), 0, -.05, 0, scene);

  /* the arena itself: bright mossy ledges on dark columns, vines, two carved cover blocks */
  const rv = K.rng(77), vines = [];
  for (const l of LEDGE) {
    const w = l[1] - l[0], cx = (l[0] + l[1]) / 2;
    K.box(w, .7, 3.2, M.stoneL, cx, l[2] - .37, 0, scene); K.box(w + .2, .16, 3.4, M.moss, cx, l[2] - .08, 0, scene);
    for (const ex of [l[0] + .8, l[1] - .8]) K.box(.9, l[2] - .7, .9, M.stoneD, ex, (l[2] - .7) / 2, -2.3, scene);
    for (let x = l[0] + .3; x < l[1] - .2; x += .6 + rv() * 1.2) vines.push([x, l[2] - .72, -1.45 + rv() * .2, .7 + rv() * 2.2]);
    for (let x = l[0] + .5; x < l[1] - .3; x += 1.6 + rv() * 2) vines.push([x, l[2] - .72, 1.5, .3 + rv() * .7]);
  }
  const vineM = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, 1, .1), toon(0x3f9a4a), vines.length), leafM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.17, 0), toon(0x6fd95e), vines.length), D = new THREE.Object3D();
  vines.forEach(function (v, i) { D.position.set(v[0], v[1] - v[3] / 2, v[2]); D.rotation.set(0, 0, 0); D.scale.set(1, v[3], 1); D.updateMatrix(); vineM.setMatrixAt(i, D.matrix); D.position.y = v[1] - v[3]; D.scale.set(1, 1, 1); D.updateMatrix(); leafM.setMatrixAt(i, D.matrix); });
  scene.add(vineM); scene.add(leafM);
  for (const c of COVER) { const cx = (c[0] + c[1]) / 2; K.box(c[1] - c[0], c[2], 2.8, M.stoneL, cx, c[2] / 2, 0, scene); K.box(c[1] - c[0] + .16, .16, 2.96, M.moss, cx, c[2] - .06, 0, scene); unlit(K.box(.5, .9, .06, M.teal, cx, 1.15, 1.42, scene)); }
  const flyN = 34, flyM = unlit(new THREE.InstancedMesh(new THREE.SphereGeometry(.07, 5, 4), glow(0xe2ff8a), flyN)), flyP = []; flyM.frustumCulled = false; scene.add(flyM);
  for (let i = 0; i < flyN; i++) flyP.push([-30 + rv() * 60, 1 + rv() * 13, -4 + rv() * 7, rv() * 6.28, .4 + rv()]);

  /* ---------- characters ---------- */
  function mkNana() {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const dress = toon(0xb48cf2), skin = toon(0xf6cfae), hair = toon(0xf4f4fa), red = toon(0xff4d5e), hips = [], flames = [];
    for (const sz of [-.13, .13]) { const h = new THREE.Group(); h.position.set(0, .5, sz); body.add(h); K.box(.17, .5, .18, M.dark, 0, -.25, 0, h); K.box(.27, .1, .2, red, .05, -.46, 0, h); hips.push(h); }
    const pts = [[0, 0], [.42, 0], [.36, .2], [.24, .5], [.15, .64]].map(function (q) { return new THREE.Vector2(q[0], q[1]); });
    K.mesh(new THREE.LatheGeometry(pts, 12), dress, 0, .42, 0, body);
    K.sph(.28, skin, 0, 1.27, 0, body); K.sph(.27, hair, -.09, 1.35, 0, body); K.sph(.14, hair, -.24, 1.58, 0, body);
    K.cyl(.287, .287, .1, 12, red, 0, 1.39, 0, body); K.box(.34, .07, .05, red, -.4, 1.33, .06, body).rotation.z = .5;
    for (const sz of [-.11, .11]) K.mesh(new THREE.TorusGeometry(.085, .022, 6, 10), M.dark, .26, 1.28, sz, body).rotation.y = PI / 2;
    K.sph(.05, toon(0xe8a98a), .29, 1.2, 0, body);
    for (const sz of [-.15, .15]) { K.cyl(.12, .12, .52, 8, M.metal, -.36, .88, sz, body); const f = unlit(K.mesh(new THREE.ConeGeometry(.12, .7, 6), M.flame, -.36, .3, sz, body)); f.rotation.z = PI; flames.push(f); }
    K.box(.32, .26, .14, red, -.05, .6, .34, body); K.box(.1, .17, .06, M.metal, .14, .62, -.33, body);
    const arm = new THREE.Group(); arm.position.set(0, 1.0, .24); g.add(arm); K.box(.5, .11, .11, skin, .25, 0, 0, arm);
    const rifle = new THREE.Group(); arm.add(rifle); K.box(.95, .13, .1, M.dark, .8, .03, 0, rifle); K.box(.3, .2, .09, toon(0x8a5a2b), .32, -.03, 0, rifle);
    K.mesh(new THREE.TorusGeometry(.2, .06, 5, 6, 1.7), gloss(0xffd93b), .78, -.2, 0, rifle).rotation.z = PI + .4;
    const pipe = new THREE.Group(); arm.add(pipe); K.cyl(.05, .05, 1.6, 6, toon(0xd9c27a), .95, .03, 0, pipe).rotation.z = PI / 2; K.cyl(.075, .075, .14, 6, toon(0x35e0c0), .3, .03, 0, pipe).rotation.z = PI / 2;
    const flash = unlit(K.mesh(new THREE.OctahedronGeometry(.26), glow(0xfff2a0), 1.48, .03, 0, arm));
    g.userData = { body: body, hips: hips, arm: arm, rifle: rifle, pipe: pipe, flash: flash, flames: flames };
    return g;
  }
  const FUR = [toon(0xc27a3e), toon(0x7f93d0), toon(0x6e4a2c)], FACE = [toon(0xf0c79a), toon(0xe4ebfa), toon(0xd9b48c)], POO = toon(0x6b4423), JETF = glow(0x6fe8ff);
  function mkMonkey(k) {
    const g = new THREE.Group(), body = new THREE.Group(), fur = FUR[k], face = FACE[k]; g.add(body);
    K.sph(.36, fur, 0, .52, 0, body).scale.set(1, 1.12, .9); K.sph(.31, fur, .04, 1.02, 0, body); K.sph(.2, face, .2, .96, 0, body).scale.set(.75, .85, 1.05);
    for (const sz of [-.3, .3]) K.sph(.11, face, 0, 1.08, sz, body);
    for (const sz of [-.11, .11]) { unlit(K.sph(.055, M.white, .27, 1.1, sz, body)); K.sph(.028, M.dark, .315, 1.1, sz, body); }
    for (const sz of [-.15, .15]) K.box(.15, .28, .15, fur, .02, .14, sz, body);
    const tail = new THREE.Group(); tail.position.set(-.3, .45, 0); body.add(tail); K.mesh(new THREE.TorusGeometry(.26, .05, 5, 8, 3.4), fur, -.2, .22, 0, tail);
    const band = new THREE.Group(); body.add(band); K.cyl(.325, .325, .11, 10, M.red, .04, 1.17, 0, band); K.box(.32, .09, .05, M.red, -.38, 1.1, .08, band).rotation.z = .6;
    let flame = null;
    if (k === 1) { for (const sz of [-.14, .14]) K.cyl(.11, .11, .46, 7, M.metal, -.38, .62, sz, body); flame = unlit(K.mesh(new THREE.ConeGeometry(.16, .7, 6), JETF, -.38, .05, 0, body)); flame.rotation.z = PI; unlit(K.box(.1, .1, .5, M.teal, .28, 1.1, 0, body)); }
    const arm = new THREE.Group(); arm.position.set(0, .8, .26); g.add(arm); K.box(.44, .11, .11, fur, .22, 0, 0, arm);
    if (k === 2) K.sph(.17, POO, .52, .02, 0, arm); else { K.box(.3, .13, .09, M.dark, .56, .02, 0, arm); K.box(.1, .16, .08, M.dark, .46, -.1, 0, arm); }
    g.userData = { body: body, arm: arm, tail: tail, band: band, flame: flame }; g.visible = false; scene.add(g);
    return g;
  }
  function mkGorilla() {
    const g = new THREE.Group(), body = new THREE.Group(), fur = toon(0x7d8fd0), chest = toon(0xcdd6ff), eyes = []; g.add(body);
    K.sph(1.25, fur, 0, 1.9, 0, body).scale.set(1, 1.12, .92); K.sph(.9, chest, .5, 1.95, 0, body).scale.set(.6, .9, .85);
    K.sph(.64, fur, .28, 3.28, 0, body); K.box(.5, .17, .86, M.dark, .66, 3.46, 0, body); K.sph(.4, chest, .66, 3.02, 0, body).scale.set(.8, .7, 1);
    for (const sz of [-.22, .22]) eyes.push(unlit(K.sph(.09, glow(0xff3030), .86, 3.32, sz, body)));
    for (const sz of [-.5, .5]) K.box(.62, .95, .62, fur, 0, .47, sz, body);
    const armL = new THREE.Group(); armL.position.set(.15, 2.75, 1.0); body.add(armL); K.box(.52, 1.7, .52, fur, 0, -.85, 0, armL); K.sph(.38, M.dark, 0, -1.85, 0, armL);
    const armR = new THREE.Group(); armR.position.set(.15, 2.75, -1.0); body.add(armR); K.box(.52, 1.3, .52, fur, 0, -.65, 0, armR);
    const gun = new THREE.Group(); gun.position.set(0, 2.1, -.3); g.add(gun);
    const barrels = new THREE.Group(); barrels.position.set(1.45, 0, 0); gun.add(barrels);
    for (let i = 0; i < 6; i++) { const a = i * PI / 3; K.cyl(.07, .07, 1.6, 6, M.metal, 0, Math.cos(a) * .16, Math.sin(a) * .16, barrels).rotation.z = PI / 2; }
    K.cyl(.28, .28, .5, 10, M.dark, .5, 0, 0, gun).rotation.z = PI / 2; K.box(.5, .5, .4, toon(0x6b7a3a), .5, -.45, 0, gun);
    const hot = unlit(K.sph(.3, glow(0xffb040, { transparent: true, opacity: .85 }), 2.35, 0, 0, gun));
    g.userData = { body: body, armL: armL, gun: gun, barrels: barrels, hot: hot, eyes: eyes }; g.visible = false; scene.add(g);
    return g;
  }
  const nana = mkNana(); nana.scale.setScalar(1.2); scene.add(nana);
  const MK = [[], [], []]; for (let i = 0; i < 8; i++) MK[0].push(mkMonkey(0)); for (let i = 0; i < 5; i++) MK[1].push(mkMonkey(1)); for (let i = 0; i < 4; i++) MK[2].push(mkMonkey(2));
  const gor = mkGorilla();

  /* ---------- shots, warnings, pickups, effects ---------- */
  function inst(geo, mat, n) { const m = unlit(new THREE.InstancedMesh(geo, mat, n)); m.frustumCulled = false; m.count = 0; scene.add(m); return m; }
  const pbM = inst(new THREE.BoxGeometry(1, .1, .1), glow(0xfff2a0), 48), dartM = inst(new THREE.BoxGeometry(1.5, .09, .09), glow(0x6ffff0), 12);
  const ebM = inst(new THREE.SphereGeometry(.2, 8, 6), glow(0xff5533), 110), ebH = inst(new THREE.SphereGeometry(.2, 8, 6), glow(0xff8844, { transparent: true, opacity: .3, depthWrite: false }), 110);
  const pooM = inst(new THREE.SphereGeometry(.28, 7, 5), POO, 10), cocoM = inst(new THREE.SphereGeometry(.36, 7, 5), toon(0x8a5d36), 10), grM = inst(new THREE.SphereGeometry(.24, 7, 5), toon(0x8a5d36), 8);
  const lineGeo = new THREE.BoxGeometry(1, .07, .07); lineGeo.translate(.5, 0, 0);
  const lineDim = glow(0xff4a4a, { transparent: true, opacity: .5 }), lineHot = glow(0xffe0e0), lines = [], zones = [], marks = [], bans = [], booms = [], waves = [];
  for (let i = 0; i < 14; i++) { const m = unlit(new THREE.Mesh(lineGeo, lineDim)); m.visible = false; scene.add(m); lines.push(m); }
  const zoneMat = glow(0xff3a3a, { transparent: true, opacity: .55, depthWrite: false });
  for (let i = 0; i < 12; i++) { const m = unlit(new THREE.Mesh(new THREE.BoxGeometry(2, .12, 3), zoneMat)); m.visible = false; scene.add(m); zones.push(m); }
  for (let i = 0; i < 5; i++) { const m = unlit(new THREE.Mesh(new THREE.OctahedronGeometry(.4), glow(0xffe066))); m.visible = false; scene.add(m); marks.push(m); }
  const banGeo = new THREE.TorusGeometry(.34, .11, 6, 8, 2.3), BANM = [gloss(0xffd93b), toon(0x7a4a22), glow(0xffe680)], flyMat = glow(0x15101c);
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group(), b = K.mesh(banGeo, BANM[0], 0, 0, 0, g), flies = new THREE.Group(); b.rotation.z = -2.7; g.add(flies);
    for (let j = 0; j < 3; j++) unlit(K.sph(.06, flyMat, Math.cos(j * 2.1) * .55, .25 + j * .12, Math.sin(j * 2.1) * .55, flies));
    g.userData = { b: b, flies: flies }; g.visible = false; scene.add(g); bans.push(g);
  }
  for (let i = 0; i < 6; i++) { const m = unlit(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), glow(0xffa040, { transparent: true, opacity: .8, depthWrite: false }))); m.visible = false; m.userData = { t: 9, r: 1 }; scene.add(m); booms.push(m); }
  for (let i = 0; i < 4; i++) { const m = unlit(new THREE.Mesh(new THREE.ConeGeometry(.55, 1.7, 6), glow(0xffb040, { transparent: true, opacity: .85 }))); m.visible = false; scene.add(m); waves.push(m); }
  const PN = 140, partM = inst(new THREE.BoxGeometry(.16, .16, .16), glow(0xffffff), PN), parts = [], pc = new THREE.Color(); let pi = 0;
  for (let i = 0; i < PN; i++) { parts.push({ x: 0, y: 0, vx: 0, vy: 0, t: 0, g: 0 }); partM.setColorAt(i, pc.set(0xffffff)); }
  function puff(x, y, n, col, sp, grav, life) { for (let i = 0; i < n; i++) { const q = parts[pi], a = Math.random() * 6.28, v = sp * (.4 + Math.random() * .6); q.x = x; q.y = y; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v + sp * .3; q.t = life * (.6 + Math.random() * .4); q.g = grav; partM.setColorAt(pi, pc.set(col)); pi = (pi + 1) % PN; } partM.instanceColor.needsUpdate = true; }
  function line(i, x, y, a, hot) {
    const m = lines[i]; if (!m) return; const c = Math.cos(a), s = Math.sin(a); let d = 1;
    for (; d < 44; d += .5) { const qx = x + c * d, qy = y + s * d; if (Math.abs(qx) > AX || qy < 0 || qy > TOPY + 2 || inCover(qx, qy)) break; }
    m.visible = true; m.position.set(x, y, .4); m.rotation.z = a; m.scale.set(d, hot ? 1.9 : 1, 1); m.material = hot ? lineHot : lineDim;
  }
  function zone(i, x, y, r) { const m = zones[i]; if (!m) return; m.visible = true; m.position.set(x, y + .08, 0); m.scale.set(r, 1, 1); }
  let vt = 0, camx = 0, camy = CY, shake = 0;
  function event(e) {
    const k = e.k;
    if (k === 'shot') { G.noise(.05, .1, 2600); G.tone(520, .04, 'square', .03, 220); }
    else if (k === 'dart') { G.tone(1500, .16, 'triangle', .1, 300); G.noise(.08, .06, 5000); }
    else if (k === 'eshot') { G.tone(260, .09, 'sawtooth', .06, 110); }
    else if (k === 'fling' || k === 'throw' || k === 'leap') { G.tone(300, .2, 'triangle', .08, 620); }
    else if (k === 'hit') { puff(e.x, e.y, 3, 0xfff2a0, 4, 12, .25); G.tone(900, .03, 'square', .04); }
    else if (k === 'kill') { puff(e.x, e.y, 14, 0x6fd95e, 6, 14, .55); puff(e.x, e.y, 6, 0xc27a3e, 5, 14, .5); G.noise(.14, .14, 1400); G.tone(700, .14, 'square', .06, 180); }
    else if (k === 'down') { G.tone(420, .3, 'triangle', .08, 120); }
    else if (k === 'up') { puff(e.x, e.y + .3, 6, 0xff3344, 4, 6, .4); G.tone(180, .22, 'sawtooth', .1, 520); }
    else if (k === 'boom' || k === 'land') {
      const r = k === 'land' ? 2.1 : e.a; let m = booms[0]; for (const q of booms) if (q.userData.t > m.userData.t) m = q;
      m.userData.t = 0; m.userData.r = r; m.position.set(e.x, e.y + .3, .2); blight.position.set(e.x, e.y + 1.5, 2); blight.userData.t = 0;
      puff(e.x, e.y + .3, 18, 0xffa040, 9, 16, .6); shake = .25; G.noise(.5, .35, 220); G.tone(120, .4, 'sawtooth', .16, 35);
    }
    else if (k === 'splat') { puff(e.x, e.y + .1, 7, 0x6b4423, 4, 16, .4); G.noise(.08, .08, 500); }
    else if (k === 'hurt') { puff(e.x, e.y, 8, 0xff5a6e, 6, 10, .4); shake = Math.max(shake, .18); G.noise(.2, .25, 420); G.tone(200, .22, 'sawtooth', .14, 70); }
    else if (k === 'pick') { puff(e.x, e.y + .4, 8, 0xffe066, 4, 4, .5); G.tone(660, .08, 'square', .09); G.tone(990, .12, 'square', .09, 0, 0); }
    else if (k === 'brown') { puff(e.x, e.y + .4, 10, 0x7a4a22, 5, 6, .6); G.tone(330, .5, 'sawtooth', .13, 90); }
    else if (k === 'spawn' || k === 'flee') { puff(e.x, e.y + .6, 8, 0x6fd95e, 4, 8, .5); G.tone(880, .06, 'triangle', .05); }
    else if (k === 'swap') G.tone(440, .05, 'square', .06, 660);
    else if (k === 'wave') { G.tone(523, .12, 'square', .09); G.tone(784, .2, 'square', .09, 0, 0); }
    else if (k === 'boss' || k === 'bossdown') { G.tone(110, .7, 'sawtooth', .16, 55); shake = .3; }
    else if (k === 'bossdead') { puff(e.x, e.y, 30, 0xa79cd0, 9, 12, .9); G.noise(.8, .35, 180); }
    else if (k === 'grab') { shake = .4; G.tone(90, .5, 'sawtooth', .2, 40); }
  }

  L.scene = scene; L.camera = cam;
  L.reset = function () { L.S = newState(); camx = 0; camy = CY; shake = 0; for (const m of booms) { m.visible = false; m.userData.t = 9; } for (const q of parts) q.t = 0; blight.intensity = 0; };
  /* Q and E act on the key press itself, so the shell's press latch (inp.hit) makes sure a tap shorter than one tick still counts */
  L.step = function (inp) {
    let k = inp.keys || {}; const h = inp.hit, S = L.S;
    if (h && (h.KeyQ || h.KeyE)) { k = Object.assign({}, k); if (h.KeyQ) { k.KeyQ = true; S.pq = false; } if (h.KeyE) { k.KeyE = true; S.pe = false; } h.KeyQ = h.KeyE = false; }
    step(S, k, true); if (G.invincible && S.p.hp < 40) S.p.hp = 40;
  };
  L.progress = function () { return progress(L.S); };
  L.makeBot = function (kind, round, Q) { return makeBot(L, kind, round, Q); };
  /* test hook: jump to a wave (each fifth of the bar is one wave, the last fifth is the gorilla) */
  L.warp = function (pr) {
    const S = L.S, w = Math.min(4, Math.floor(pr * 5 + 1e-6)); S.wave = w; S.si = 0; S.wt = 0; S.gap = .4; S.kw = S.kills = WTOT[w];
    if (w === 4) { S.gap = 0; S.b = mkBoss(); S.b.hp = Math.max(5, Math.round(BOSS_HP * (1 - (pr - .8) / .2))); if (pr > .95) { S.b.st = B_IDLE; S.b.x = 12; S.b.t = .4; } }
  };
  L.causeText = function () { return { shot: 'SHOT BY A MONKEY', poo: 'HIT BY MONKEY POO', minigun: 'SHOT BY THE MINIGUN', coconut: 'HIT BY A COCONUT', wave: 'HIT BY THE SHOCKWAVE', crush: 'CRUSHED BY THE GORILLA', grab: 'GRABBED BY THE GORILLA' }[L.S.cause] || ''; };
  L.tip = function () {
    const S = L.S; if (S.b && (S.b.st === B_FALL || S.b.st === B_TRUCE)) return 'TRICK: THE TRUCE IS A GRAB. STAY BACK AND KEEP SHOOTING';
    for (const e of S.en) if (e.st === DOWN) return 'TRICK: A BODY THAT STAYS IS NOT DEAD. SHOOT IT AGAIN';
    for (const b of S.pk) if (b.k === 1) return 'TRICK: THE BROWN BANANA REVERSES YOUR CONTROLS FOR 4 SECONDS';
    for (const e of S.en) if (e.f) return 'RED BANDANA: THAT MONKEY WILL PLAY DEAD ONCE';
    return '';
  };

  L.sync = function (dt) {
    const S = L.S, p = S.p, nu = nana.userData; vt += dt;
    if (S.fx.length > 40) S.fx.splice(0, S.fx.length - 40);
    for (const e of S.fx) event(e); S.fx.length = 0;
    camx += (clamp(p.x, -CXM, CXM) - camx) * Math.min(1, dt * 5); camy += (clamp(CY + (p.y - 2) * .35, CY, CY + 3) - camy) * Math.min(1, dt * 3); if (shake > 0) shake -= dt;
    cam.position.set(camx + (shake > 0 ? (Math.random() - .5) * shake : 0), camy + (shake > 0 ? (Math.random() - .5) * shake : 0), CZ);
    G.hum(G.state === 'play' && p.jet ? .22 : 0);
    /* Nana */
    const walking = p.g && Math.abs(p.vx) > .1, sw = walking ? Math.sin(vt * 15) * .7 : p.g ? 0 : .35, aim = p.fire ? p.aa : p.face > 0 ? 0 : PI, ft = p.face > 0 ? -.45 : PI + .45;
    nana.position.set(p.x, p.y + (walking ? Math.abs(Math.sin(vt * 15)) * .07 : 0), 0); nana.visible = !(p.inv > 0 && (vt * 20 | 0) % 2) || S.dead;
    nu.body.rotation.y += (ft - nu.body.rotation.y) * Math.min(1, dt * 16); nu.hips[0].rotation.z = sw; nu.hips[1].rotation.z = -sw;
    nu.arm.rotation.z = aim; nu.arm.scale.y = Math.cos(aim) < -.01 || (Math.abs(Math.cos(aim)) <= .01 && p.face < 0) ? -1 : 1;
    nu.rifle.visible = !p.wpn; nu.pipe.visible = !!p.wpn; nu.flash.visible = p.muz > 0;
    for (const f of nu.flames) { f.visible = p.jet; f.scale.y = .7 + Math.random() * .6; }
    if (p.jet && Math.random() < .5) puff(p.x - p.face * .36, p.y + .1, 1, 0xffb347, 2, -3, .35);
    mlight.position.set(p.x + Math.cos(aim) * 1.2, p.y + 1.05 + Math.sin(aim) * 1.2, 1.4); mlight.intensity = p.muz > 0 ? 60 : 0;
    /* monkeys and their warnings */
    let li = 0, zi = 0, mi = 0; const ci = [0, 0, 0];
    for (const e of S.en) {
      const m = MK[e.k][ci[e.k]++]; if (!m) continue; const u = m.userData, down = e.st === DOWN, up = e.st === UP, aiming = e.st === AIM;
      const lie = down ? Math.min(1, (2.6 - e.t) / .25) : up ? e.t / .5 : 0, sc = (e.st === SPAWN ? clamp(1 - e.t / .9, .05, 1) : 1) * (e.hit > 0 ? 1.42 : 1.3);
      m.visible = true; m.scale.setScalar(sc); m.rotation.z = e.dir * 1.5 * lie;
      m.position.set(e.x, e.y + lie * .32 + (e.k !== 1 && Math.abs(e.vx) > .1 ? Math.abs(Math.sin(vt * 13 + e.id)) * .12 : 0), 0);
      u.body.rotation.y = e.dir > 0 ? -.4 : PI + .4; u.band.visible = !!e.band;
      const a = aiming ? (e.k === 2 ? (e.dir > 0 ? 2 - e.t * 1.6 : PI - 2 + e.t * 1.6) : Math.atan2(e.ay, e.ax)) : e.dir > 0 ? -.6 : PI + .6;
      u.arm.rotation.z = a; u.arm.scale.y = Math.cos(a) < 0 ? -1 : 1; u.arm.visible = !down;
      u.tail.rotation.z = Math.sin(vt * (down ? 11 : 4) + e.id) * (down ? .55 : .25);
      if (u.flame) { u.flame.visible = !down && !up; u.flame.scale.y = .7 + Math.random() * .6; }
      if (aiming && e.k !== 2) line(li++, e.x + e.dir * .4, e.y + .95, Math.atan2(e.ay, e.ax), e.t >= .45);
      if (aiming && e.k === 2 && e.t >= .5) zone(zi++, e.ax, e.ay, .8);
      if (e.st === SPAWN && mi < marks.length) { const q = marks[mi++]; q.visible = true; q.position.set(e.x, e.y + 2.1 + Math.sin(vt * 10) * .15, .5); q.rotation.y = vt * 6; }
    }
    for (let k = 0; k < 3; k++) for (let i = ci[k]; i < MK[k].length; i++) MK[k][i].visible = false;
    /* the gorilla */
    const b = S.b; gor.visible = !!b;
    if (b) {
      const u = gor.userData, spin = b.st === B_SPIN || b.st === B_BURST, truce = b.st === B_TRUCE; let rz = 0, by = 0, armz = .15, ga = b.dir > 0 ? -.5 : PI + .5, sy = 1;
      if (spin) ga = Math.atan2(b.ay, b.ax);
      if (b.st === B_CROUCH) sy = 1 - .28 * Math.min(1, b.t / .3); if (b.st === B_LEAP) sy = 1.1; if (b.st === B_MORTAR) armz = 2.7 * Math.min(1, b.t / .5);
      if (b.st === B_FALL) rz = Math.min(1, (1.1 - b.t) / .45);
      if (truce) { rz = Math.max(0, 1 - b.t / .5); by = -.55 * Math.min(1, b.t / .5); armz = 1.4 * Math.min(1, b.t / .6); ga = b.dir > 0 ? PI - .7 : .7; }
      if (b.st === B_RAGE) by = -.55 * (b.t / .9);
      if (b.st === B_DEAD) { rz = Math.min(1, (1.6 - b.t) / .45); by = -Math.max(0, 1.1 - b.t) * 1.2; }
      gor.position.set(b.x, b.y + by, 0); gor.rotation.z = -b.dir * 1.5 * rz; gor.scale.set(b.hit > 0 ? 1.05 : 1, sy, 1);
      u.body.rotation.y = b.dir > 0 ? -.35 : PI + .35; u.armL.rotation.z = armz; u.gun.rotation.z = ga; u.gun.scale.y = Math.cos(ga) < 0 ? -1 : 1;
      if (spin || truce) u.barrels.rotation.x += dt * 30; u.hot.visible = (spin || truce) && (b.st === B_BURST || (vt * 14 | 0) % 2 === 0);
      for (const q of u.eyes) q.scale.setScalar(b.st === B_FALL || b.st === B_DEAD ? .3 : 1);
      if (b.st === B_SPIN || (b.st === B_BURST && b.t < .15)) { const a0 = Math.atan2(b.ay, b.ax), hot = b.st === B_BURST || b.t >= .55; line(li++, b.x, b.y + 2.1, a0 - b.dir * .162, hot); line(li++, b.x, b.y + 2.1, a0 + b.dir * .198, hot); }
      if (b.st === B_CROUCH || b.st === B_LEAP) zone(zi++, b.lx, 0, 2.1);
    }
    /* shots */
    let n0 = 0, n1 = 0, n2 = 0, n3 = 0;
    D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1);
    for (const q of S.eb) {
      if (q.k === 0) { D.position.set(q.x, q.y, .2); D.scale.setScalar(1); D.updateMatrix(); ebM.setMatrixAt(n0, D.matrix); D.scale.setScalar(2.2); D.updateMatrix(); ebH.setMatrixAt(n0++, D.matrix); D.scale.setScalar(1); }
      else if (q.k === 1) { D.position.set(q.x, q.y, .2); D.updateMatrix(); pooM.setMatrixAt(n1++, D.matrix); zone(zi++, q.tx, q.ty, .8); }
      else { D.position.set(q.x, q.y, .2); D.updateMatrix(); cocoM.setMatrixAt(n2++, D.matrix); zone(zi++, q.tx, q.ty, 2.4); }
    }
    ebM.count = ebH.count = n0; pooM.count = n1; cocoM.count = n2; ebM.instanceMatrix.needsUpdate = ebH.instanceMatrix.needsUpdate = pooM.instanceMatrix.needsUpdate = cocoM.instanceMatrix.needsUpdate = true;
    for (const q of S.gr) { D.position.set(q.x, q.y, .2); D.updateMatrix(); grM.setMatrixAt(n3++, D.matrix); }
    grM.count = n3; grM.instanceMatrix.needsUpdate = true; n0 = 0; n1 = 0;
    for (const q of S.pb) { D.position.set(q.x, q.y, .2); D.rotation.z = Math.atan2(q.vy, q.vx); D.updateMatrix(); if (q.w) { if (n1 < 12) dartM.setMatrixAt(n1++, D.matrix); } else if (n0 < 48) pbM.setMatrixAt(n0++, D.matrix); }
    D.rotation.z = 0; pbM.count = n0; dartM.count = n1; pbM.instanceMatrix.needsUpdate = dartM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < waves.length; i++) { const w = S.sw[i], m = waves[i]; m.visible = !!w; if (w) { m.position.set(w.x, .85, .3); m.scale.set(1, .6 + Math.random() * .7, 1); if (Math.random() < .6) puff(w.x, .2, 1, 0xffb040, 3, 6, .3); } }
    for (let i = li; i < lines.length; i++) lines[i].visible = false; for (let i = zi; i < zones.length; i++) zones[i].visible = false; for (let i = mi; i < marks.length; i++) marks[i].visible = false;
    zoneMat.opacity = .4 + .3 * Math.sin(vt * 16);
    /* bananas */
    for (let i = 0; i < bans.length; i++) {
      const q = S.pk[i], m = bans[i]; m.visible = !!q && (q.t > 3 || (vt * 8 | 0) % 2 === 0); if (!q) continue;
      m.position.set(q.x, q.y + .55 + Math.sin(vt * 4 + i) * .12, 0); m.rotation.y = vt * 2.4 + i; m.scale.setScalar(q.k === 2 ? 1.7 : 1.1); m.userData.b.material = BANM[q.k]; m.userData.flies.visible = q.k === 1; m.userData.flies.rotation.y = -vt * 7;
    }
    /* explosions, sparks, fireflies */
    for (const m of booms) { const u = m.userData; if (u.t < .4) { u.t += dt; const f = Math.min(1, u.t / .4); m.visible = true; m.scale.setScalar(u.r * (.3 + .7 * Math.sqrt(f))); m.material.opacity = .85 * (1 - f); } else m.visible = false; }
    if (blight.userData.t !== undefined && blight.userData.t < .4) { blight.userData.t += dt; blight.intensity = 260 * Math.max(0, 1 - blight.userData.t / .4); } else blight.intensity = 0;
    let np = 0; D.rotation.set(0, 0, 0);
    for (let i = 0; i < PN; i++) { const q = parts[i]; if (q.t > 0) { q.t -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; D.position.set(q.x, q.y, .6); D.scale.setScalar(Math.max(.05, Math.min(1, q.t * 4))); } else { D.position.set(0, -50, 0); D.scale.setScalar(.01); } D.updateMatrix(); partM.setMatrixAt(i, D.matrix); np++; }
    partM.count = np; partM.instanceMatrix.needsUpdate = true; D.scale.set(1, 1, 1);
    for (let i = 0; i < flyN; i++) { const f = flyP[i]; D.position.set(f[0] + Math.sin(vt * f[4] + f[3]) * 1.5, f[1] + Math.cos(vt * f[4] * .7 + f[3]) * .8, f[2]); D.updateMatrix(); flyM.setMatrixAt(i, D.matrix); }
    flyM.instanceMatrix.needsUpdate = true;
  };

  /* ---------- HUD: level name, progress, fuel, health, weapon ---------- */
  const V = new THREE.Vector3(), SMEAR = [[210, 190, 170], [520, 330, 210], [860, 200, 190], [1090, 420, 200], [330, 520, 190], [700, 560, 170], [980, 620, 150], [130, 400, 130], [640, 150, 150]];
  let c2 = null;
  function scr(x, y) { V.set(x, y, 0).project(cam); return [(V.x + 1) * 640, (1 - V.y) * 360]; }
  function tx(s, x, y, px, col, al) { return K.text2d(c2, s, x, y, px, col, { align: al || 'center' }); }
  function panel(x, y, w, h, col) { c2.fillStyle = 'rgba(22,12,40,.86)'; c2.fillRect(x, y, w, h); c2.fillStyle = col; c2.fillRect(x, y + h - 4, w, 4); }
  function bar(x, y, w, h, f, col) { c2.fillStyle = '#3a2b57'; c2.fillRect(x, y, w, h); c2.fillStyle = col; c2.fillRect(x, y, w * clamp(f, 0, 1), h); }
  function tag(s, y, bg, fg) { const w = K.textW(s, 3) + 40; c2.fillStyle = bg; c2.fillRect(640 - w / 2, y - 34, w, 46); tx(s, 640, y, 3, fg); }
  function edge(x, y) { const s = scr(x, y); if (s[0] > 6 && s[0] < 1274) return; const l = s[0] <= 6, yy = clamp(s[1], 190, 690); c2.fillStyle = '#ff5a6e'; c2.beginPath(); c2.moveTo(l ? 8 : 1272, yy); c2.lineTo(l ? 34 : 1246, yy - 17); c2.lineTo(l ? 34 : 1246, yy + 17); c2.fill(); }
  L.hud = function (ctx) {
    c2 = ctx; const S = L.S, p = S.p, b = S.b, pr = progress(S);
    panel(16, 12, 372, 52, '#8fe36b'); tx('3 GUERRILLA WARFARE', 28, 48, 2.8, '#b8f27a', 'left');
    panel(404, 12, 472, 52, '#8fe36b'); bar(416, 28, 448, 18, pr, '#8fe36b');
    for (let i = 1; i < 5; i++) { ctx.fillStyle = '#ffffff'; ctx.fillRect(416 + 448 * WTOT[i] / PTOT - 1, 24, 3, 26); }
    ctx.fillStyle = '#ff5a6e'; ctx.fillRect(416 + 448 * WTOT[4] / PTOT + 2, 48, 448 * (PTOT - WTOT[4]) / PTOT - 2, 4);
    panel(892, 12, 372, 52, '#7fe3ff'); tx('FUEL', 904, 48, 2.8, '#7fe3ff', 'left'); bar(1004, 26, 248, 22, p.fuel, p.fuel < .25 ? '#ff5a6e' : '#7fe3ff');
    panel(16, 72, 372, 40, '#ff8fa3'); tx('HP', 28, 101, 2.6, '#ff8fa3', 'left'); bar(84, 80, 292, 20, p.hp / NANA_HP, p.hp <= 30 ? '#ff3b4e' : '#ff8fa3');
    panel(16, 120, 372, 40, '#ffd08a'); tx(p.wpn ? 'BLOWPIPE' : 'RIFLE', 28, 149, 2.4, '#ffffff', 'left'); tx('GRENADES ' + p.gren, 376, 149, 2.4, '#ffd08a', 'right');
    if (b) { panel(404, 72, 860, 40, '#ff5a6e'); tx('GORILLA', 416, 101, 2.6, '#ff8fa3', 'left'); bar(580, 80, 672, 20, b.st === B_TRUCE && (vt * 5 | 0) % 2 ? 0 : b.hp / BOSS_HP, '#ff5a6e'); }
    if (G.state !== 'play') return;
    for (const e of S.en) edge(e.x, e.y + .7); if (b) edge(b.x, b.y + 2);
    if (b && b.st === B_TRUCE && b.t > .5) { const s = scr(b.x + b.dir * 1.6, b.y + 4.6); tx('TRUCE?', s[0], s[1], 4, '#ffffff'); }
    if (p.rev > 0) tag('CONTROLS REVERSED ' + p.rev.toFixed(1), 170, '#7a4a22', '#ffffff');
    else if (!b && S.gap > 0) tag(S.wave < 4 ? 'WAVE ' + (S.wave + 1) : 'BOSS', 170, '#2f6b3a', '#ffffff');
    if (p.inv > .35) { ctx.fillStyle = 'rgba(255,40,60,' + ((p.inv - .35) * 1.4).toFixed(2) + ')'; ctx.fillRect(0, 0, 1280, 14); ctx.fillRect(0, 706, 1280, 14); ctx.fillRect(0, 0, 14, 720); ctx.fillRect(1266, 0, 14, 720); }
    if (p.smear > 0) { ctx.fillStyle = 'rgba(92,58,30,' + Math.min(.95, p.smear / .5).toFixed(2) + ')'; for (const q of SMEAR) { ctx.beginPath(); ctx.arc(q[0], q[1], q[2], 0, 6.283); ctx.fill(); } }
  };
  return L;
}

LEVELS[2] = {
  name: 'GUERRILLA WARFARE', color: '#8fe36b', create: create,
  controls: ['A D: MOVE     W: JETPACK', 'ARROW KEYS: AIM AND FIRE', 'Q: SWAP WEAPON     E: GRENADE', 'P OR ESC: PAUSE'],
  rules: ['HEALTH ONLY COMES FROM BANANAS', 'EVERY ATTACK SHOWS A RED WARNING FIRST', 'NOT EVERYTHING IS WHAT IT LOOKS LIKE'],
  music: { bpm: 108, bass: [33, 0, 33, 0, 36, 0, 33, 0, 31, 0, 31, 0, 36, 0, 38, 0, 33, 0, 33, 0, 36, 0, 33, 0, 29, 0, 31, 0, 33, 0, 0, 0], lead: [0, 0, 69, 0, 72, 0, 69, 0, 0, 0, 67, 0, 71, 0, 67, 0, 0, 0, 69, 0, 72, 0, 76, 0, 74, 0, 72, 0, 69, 0, 0, 0] }
};
})();
