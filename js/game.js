/* NANA GOES FERAL shell: state machine, input, synthesised audio, fixed 60 Hz loop, test hooks. */
(function () {
'use strict';
const Q = new URLSearchParams(location.search), PRACTICE = Q.has('practice') || Q.has('nana'), SHOT = Q.has('shot') || Q.has('screen'), W = 1280, H = 720;
const NAMES = ['PENSION DAY', 'HILL RUN', 'CARGO RAID'];
/* a level slot can still be empty: the next level is the next one that exists */
function nextLevel(i) { for (let j = i + 1; j < 3; j++) if (LEVELS[j]) return j; return -1; }
const G = window.G = { W: W, H: H, practice: PRACTICE, invincible: false, keys: {}, hit: {}, time: 0, state: 'title', stT: 0, li: 0, level: null, unlocked: 1, deaths: 0, sel: 0, psel: 0, scale: 1 };
try { G.unlocked = Math.max(1, +localStorage.getItem('ngf_unlocked') || 1); } catch (e) { }
if (PRACTICE || Q.has('unlock')) G.unlocked = 3;
while (G.unlocked > 1 && G.unlocked < 3 && !LEVELS[G.unlocked - 1]) G.unlocked++;
G.tone = G.noise = G.hum = function () { };

/* ---------- ?sim=N&level=L: play N rounds per bot without rendering ---------- */
if (Q.has('sim')) {
  const n = +Q.get('sim') || 30, li = (+Q.get('level') || 1) - 1, L = LEVELS[li].create(G), out = { level: li + 1, rounds: n, bots: {} };
  for (const kind of (Q.get('bot') ? [Q.get('bot')] : ['good', 'none', 'hold', 'naive'])) {
    let wins = 0, prog = 0, tt = 0; const deaths = {}, info = [];
    for (let r = 0; r < n; r++) {
      L.reset(); const bot = L.makeBot(kind, r, Q); let f = 0;
      while (!L.S.dead && !L.S.won && f < 60 * 400) { L.step(bot()); f++; }
      if (L.S.won) { wins++; tt += f / 60; } else { const c = L.S.cause || 'timeout'; deaths[c] = (deaths[c] || 0) + 1; }
      prog += L.progress(); if (L.simInfo) info.push(L.simInfo());
    }
    out.bots[kind] = { wins: wins, winPct: Math.round(100 * wins / n), avgProgressPct: Math.round(100 * prog / n), avgWinSeconds: wins ? Math.round(tt / wins) : null, deaths: deaths, info: info.length ? info.join(' ') : undefined };
  }
  const pre = document.createElement('pre'); pre.id = 'simout'; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  return;
}

const g = document.getElementById('g'), c = document.getElementById('c'), ctx = c.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas: g, antialias: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H), cw = Math.floor(W * s), ch = Math.floor(H * s), dpr = Math.min(2, devicePixelRatio || 1);
  for (const cv of [g, c]) { cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; }
  c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); renderer.setPixelRatio(dpr); renderer.setSize(cw, ch, false); G.scale = c.width / W;
}
addEventListener('resize', fit); fit();

/* ---------- audio: oscillators and one noise buffer ---------- */
let AC = null, master = null, noiseBuf = null, humG = null, mus = null, musStep = 0, musNext = 0;
function audio() {
  if (AC || SHOT) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .5; master.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { AC = null; return; }
  G.tone = function (f, d, type, vol, slide, when) {
    const t = when || AC.currentTime, o = AC.createOscillator(), gn = AC.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + d);
    gn.gain.setValueAtTime(vol || .15, t); gn.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(gn); gn.connect(master); o.start(t); o.stop(t + d + .02);
  };
  G.noise = function (d, vol, freq, when) {
    const t = when || AC.currentTime, s = AC.createBufferSource(), f = AC.createBiquadFilter(), gn = AC.createGain(); s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq || 900;
    gn.gain.setValueAtTime(vol || .2, t); gn.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f); f.connect(gn); gn.connect(master); s.start(t); s.stop(t + d + .02);
  };
  G.hum = function (v) {
    if (!humG) { const s = AC.createBufferSource(), f = AC.createBiquadFilter(); humG = AC.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 650; humG.gain.value = 0; s.connect(f); f.connect(humG); humG.connect(master); s.start(); }
    humG.gain.setTargetAtTime(v, AC.currentTime, .04);
  };
}
function musicTick() {
  if (!AC || !mus || G.state !== 'play') return;
  if (musNext < AC.currentTime) musNext = AC.currentTime + .05;
  while (musNext < AC.currentTime + .15) {
    const sp = 60 / mus.bpm / 2, i = musStep++, b = mus.bass[i % mus.bass.length], l = mus.lead[i % mus.lead.length];
    if (b) G.tone(440 * Math.pow(2, (b - 69) / 12), sp * .9, 'triangle', .17, 0, musNext);
    if (l) G.tone(440 * Math.pow(2, (l - 69) / 12), sp * .8, 'square', .04, 0, musNext);
    if (i % 2 === 1) G.noise(.03, .04, 6000, musNext);
    musNext += sp;
  }
}

/* ---------- title scene (shell-owned): extruded block letters plus the hero ---------- */
let title = null;
function buildTitle() {
  const s = new THREE.Scene(), r = K.rng(5); s.background = K.skyTex([[0, '#3fa6f0'], [.6, '#8fd8ff'], [1, '#e4f7ff']]); s.fog = new THREE.Fog(0xd6f1ff, 60, 160);
  const cam = new THREE.PerspectiveCamera(30, 16 / 9, 1, 300); cam.position.set(0, 2, 44); cam.lookAt(0, 1.5, 0);
  const rig = K.sunRig(s, 30, [-.5, 1, .8]); rig.place(0, 0, 0);
  const t1 = K.text3d('NANA GOES', { size: .6, depth: 1.4, face: 0xffffff, side: 0x2b5fd9 }); t1.position.set(0, 9.6, 0); s.add(t1);
  const t2 = K.text3d('FERAL', { size: 1.2, depth: 2.8, face: 0xffc62e, side: 0xe2940f }); t2.position.set(0, 2.2, 0); s.add(t2);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(200, 1, 30), K.mat(K.PAL.sand)); fl.position.set(0, -9.1, -2); fl.receiveShadow = true; s.add(fl);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), K.mat(K.PAL.sea, { roughness: .35 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -9.4, -110); s.add(sea);
  for (const x of [-26, 24, 33]) { const p = K.palm(r); p.scale.setScalar(2.2); p.position.set(x, -8.6, -8 - r() * 6); s.add(p); }
  for (let i = 0; i < 8; i++) { const c = K.cloud(r, 3 + r() * 3); c.position.set(-60 + r() * 120, 14 + r() * 10, -40 - r() * 40); s.add(c); }
  const hero = K.granny(); hero.scale.setScalar(3.4); hero.position.set(-13, -8.6, 6); s.add(hero);
  title = { scene: s, camera: cam, t1: t1, t2: t2, hero: hero };
}
function loadLevel(i) {
  if (title) { K.dispose(title.scene); title = null; }
  if (G.level) { K.dispose(G.level.scene); G.level = null; }
  renderer.renderLists.dispose();
  G.li = i; G.level = LEVELS[i].create(G); G.level.reset(); mus = LEVELS[i].music || null; musStep = 0;
}
function toTitle() { if (G.level) { K.dispose(G.level.scene); G.level = null; renderer.renderLists.dispose(); } if (!title) buildTitle(); setState('title'); }
function setState(s) { G.state = s; G.stT = 0; if (s !== 'play') G.hum(0); }
function intro(i) { if (!G.level || G.li !== i) loadLevel(i); else G.level.reset(); setState('intro'); }
function start() { G.level.reset(); acc = 0; G.hit = {}; setState('play'); G.tone(520, .08, 'square', .1); }
function pause() { G.psel = 0; setState('paused'); }
function die() {
  G.deaths++; G.cause = G.level.causeText(); setState('dead');
  G.noise(.5, .4, 300); G.tone(300, .5, 'sawtooth', .2, 40);
}
function win() {
  const nx = nextLevel(G.li); G.unlocked = Math.max(G.unlocked, nx < 0 ? 3 : nx + 1); try { if (!PRACTICE) localStorage.setItem('ngf_unlocked', G.unlocked); } catch (e) { }
  setState('clear'); [523, 659, 784, 1047].forEach(function (f, i) { G.tone(f, .22, 'square', .12, 0, AC ? AC.currentTime + i * .12 : 0); });
}

/* ---------- input: keyboard only ---------- */
const BLOCK = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
addEventListener('keydown', function (e) {
  if (BLOCK.includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  G.keys[e.code] = true; G.hit[e.code] = true; audio(); if (AC && AC.state === 'suspended') AC.resume(); press(e.code);
});
addEventListener('keyup', function (e) { G.keys[e.code] = false; });
addEventListener('blur', function () { G.keys = {}; G.hit = {}; if (G.state === 'play') pause(); });
function press(k) {
  const ok = k === 'Space' || k === 'Enter', up = k === 'ArrowUp' || k === 'KeyW', dn = k === 'ArrowDown' || k === 'KeyS', st = G.state;
  if (st === 'title') { if (ok) { if (G.unlocked > 1) { G.sel = 0; for (let j = 0; j < 3; j++) if (j < G.unlocked && LEVELS[j]) G.sel = j; setState('levels'); } else intro(0); } }
  else if (st === 'levels') {
    if (up) G.sel = (G.sel + 2) % 3; else if (dn) G.sel = (G.sel + 1) % 3;
    else if (ok) { if (G.sel < G.unlocked && LEVELS[G.sel]) intro(G.sel); else G.tone(110, .15, 'sawtooth', .1); }
    else if (k === 'Escape') toTitle();
  }
  else if (st === 'intro') { if (ok) start(); else if (k === 'Escape') toTitle(); }
  else if (st === 'play') { if (k === 'KeyP' || k === 'Escape') pause(); else if (k === 'KeyI' && PRACTICE) G.invincible = !G.invincible; }
  else if (st === 'paused') {
    if (up) G.psel = (G.psel + 2) % 3; else if (dn) G.psel = (G.psel + 1) % 3;
    else if (k === 'KeyP' || k === 'Escape') setState('play');
    else if (ok) { if (G.psel === 0) setState('play'); else if (G.psel === 1) start(); else { G.sel = G.li; setState('levels'); } }
  }
  else if (st === 'dead') { if (ok && G.stT > .45) start(); else if (k === 'Escape') { G.sel = G.li; setState('levels'); } }
  else if (st === 'clear') { if (ok && G.stT > .8) { const nx = nextLevel(G.li); if (nx >= 0) intro(nx); else setState('complete'); } }
  else if (st === 'complete') { if (ok && G.stT > .8) toTitle(); }
}

/* ---------- fixed-step simulation ---------- */
let last = 0, acc = 0, frozen = false;
function tick() {
  const L = G.level; L.step(G.botFn ? G.botFn() : { hold: !!G.keys.Space, keys: G.keys, hit: G.hit });
  if (L.S.dead) { if (G.invincible) { L.S.dead = false; L.S.cause = ''; } else return die(); }
  if (L.S.won) win();
}

/* ---------- HUD drawing: all text is the bevelled 5x7 pixel font ---------- */
function T(str, x, y, px, col, align) { return K.text2d(ctx, str, x, y, px, col || '#ffffff', { align: align || 'center' }); }
function shade(a) { ctx.fillStyle = 'rgba(6,25,42,' + a + ')'; ctx.fillRect(0, 0, W, H); }
function panel(x, y, w, h, col) { K.panel(ctx, x, y, w, h); ctx.fillStyle = col || '#ffc62e'; ctx.fillRect(x + 6, y + 6, w - 12, 5); }
function blink() { return (G.time * 2 | 0) % 2 === 0; }
function drawHud() {
  ctx.setTransform(G.scale, 0, 0, G.scale, 0, 0); ctx.clearRect(0, 0, W, H);
  const st = G.state, L = G.level, def = LEVELS[G.li];
  if (L && (st === 'play' || st === 'paused' || st === 'dead' || st === 'clear')) L.hud(ctx, G);
  if (st === 'title') {
    T('STARRING NANA DORIS', 760, 560, 4, '#ffffff');
    if (blink()) T('PRESS SPACE', 760, 640, 6, '#ffffff');
    if (PRACTICE) T('PRACTICE MODE', 1262, 36, 3, '#9be36b', 'right');
  } else if (st === 'levels') {
    shade(.72); panel(290, 130, 700, 460); T('LEVELS', 640, 205, 6, '#ffe9a3');
    for (let i = 0; i < 3; i++) {
      const open = i < G.unlocked && LEVELS[i], y = 300 + i * 80;
      if (i === G.sel) { ctx.fillStyle = 'rgba(255,198,46,.3)'; ctx.fillRect(320, y - 46, 640, 62); }
      T((i + 1) + ' ' + NAMES[i], 350, y, 4, open ? '#ffffff' : '#5d7f99', 'left');
      T(LEVELS[i] ? (i < G.unlocked ? 'OPEN' : 'LOCKED') : 'SOON', 940, y, 3, open ? '#9be36b' : '#5d7f99', 'right');
    }
    T('UP/DOWN: CHOOSE   SPACE: GO   ESC: TITLE', 640, 562, 2.4, '#bfe6ff');
  } else if (st === 'intro') {
    shade(.6); panel(210, 70, 860, 580, def.color);
    T('LEVEL ' + (G.li + 1), 640, 126, 4, '#ffe9a3'); T(def.name, 640, 198, 7, '#ffffff');
    let y = 250; T('CONTROLS', 640, y, 3, def.color); def.controls.forEach(function (s) { y += 35; T(s, 640, y, 3, '#ffffff'); });
    y += 52; T('RULES', 640, y, 3, def.color); def.rules.forEach(function (s) { y += 35; T(s, 640, y, 3, '#ffffff'); });
    if (blink()) T('SPACE TO START', 640, 628, 4, '#ffe9a3');
  } else if (st === 'play') {
    if (PRACTICE) {
      T('PRACTICE  I: INVINCIBLE ' + (G.invincible ? 'ON' : 'OFF'), 1262, 108, 2.2, G.invincible ? '#9be36b' : '#ffffff', 'right');
      const tip = L.tip && L.tip(); if (tip) { ctx.fillStyle = 'rgba(28,14,40,.85)'; ctx.fillRect(140, 664, 1000, 44); T(tip, 640, 698, 2.6, '#ffe066'); }
    }
  } else if (st === 'paused') {
    shade(.6); panel(400, 180, 480, 360); T('PAUSED', 640, 260, 7, '#ffe9a3');
    ['RESUME', 'RESTART', 'LEVELS'].forEach(function (s, i) { const y = 340 + i * 64; if (i === G.psel) { ctx.fillStyle = 'rgba(255,198,46,.35)'; ctx.fillRect(440, y - 44, 400, 56); } T(s, 640, y, 4.5, '#ffffff'); });
  } else if (st === 'dead') {
    shade(Math.min(.62, G.stT * 2)); T('NANA DOWN', 640, 290, 10, '#ff5a6e');
    T(G.cause, 640, 356, 3.4, '#ffe9a3'); T(Math.floor(L.progress() * 100) + '% DONE', 640, 410, 3, '#ffffff');
    if (G.stT > .45 && blink()) T('SPACE: RETRY     ESC: LEVELS', 640, 520, 3.6, '#ffe9a3');
  } else if (st === 'clear') {
    shade(.35); T('LEVEL CLEAR', 640, 500, 9, '#ffe066');
    if (G.stT > .8 && blink()) T(nextLevel(G.li) >= 0 ? 'SPACE: NEXT LEVEL' : 'SPACE: CONTINUE', 640, 640, 4, '#ffffff');
  } else if (st === 'complete') {
    shade(.8); panel(170, 150, 940, 420, '#ffe066');
    const miss = [0, 1, 2].filter(function (j) { return !LEVELS[j]; });
    if (miss.length) { T('LEVEL ' + (G.li + 1) + ' CLEAR', 640, 290, 8, '#ffe066'); T('LEVEL ' + (miss[0] + 1) + ' IS NOT BUILT YET', 640, 370, 3, '#ffffff'); }
    else T('NANA WINS', 640, 330, 9, '#ffe066');
    if (G.stT > .8 && blink()) T('SPACE: TITLE', 640, 500, 4, '#ffe9a3');
  }
}
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(.1, Math.max(0, (ts - last) / 1000 || 0)); last = ts; G.time += dt; G.stT += dt;
  if (G.state === 'play' && !frozen) { acc += dt; while (acc >= 1 / 60) { acc -= 1 / 60; tick(); if (G.state !== 'play') { acc = 0; break; } } }
  musicTick();
  if (G.level) { G.level.sync(dt, G); renderer.render(G.level.scene, G.level.camera); }
  else if (title) { title.hero.rotation.y = Math.sin(G.time * .8) * .35 + .3; title.hero.position.y = -8.6 + Math.abs(Math.sin(G.time * 3)) * .5; K.pose(title.hero, 'run', G.time * 6); title.t2.rotation.x = Math.sin(G.time * 1.3) * .08; renderer.render(title.scene, title.camera); }
  drawHud();
}

/* ---------- ?shot=SECONDS&level=N and ?screen=NAME: jump straight to a moment for screenshots ---------- */
buildTitle();
if (SHOT) {
  const sc = Q.get('screen'), li = (+Q.get('level') || 1) - 1;
  if (sc === 'levels') { G.unlocked = 3; G.state = 'levels'; }
  else if (sc !== 'title') {
    loadLevel(li); const L = G.level;
    if (sc === 'intro') G.state = 'intro';
    else {
      if (Q.has('at')) L.warp(+Q.get('at')); if (sc === 'clear' || sc === 'complete') L.warp(.985);
      G.botFn = L.makeBot(sc === 'dead' ? (Q.get('bot') || 'none') : 'perfect', 0, Q); G.state = 'play';
      const n = Math.round((+Q.get('shot') || (sc ? 600 : 5)) * 60); for (let i = 0; i < n && G.state === 'play'; i++) tick();
      if (sc === 'paused' && G.state === 'play') pause(); if (sc === 'complete') G.state = 'complete';
      frozen = true; G.stT = 1;
    }
  }
}
requestAnimationFrame(frame);
})();
