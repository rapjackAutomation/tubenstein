(() => {
'use strict';
const $ = s => document.querySelector(s);
const cv = $('#game'), ctx = cv.getContext('2d');
let W = 0, H = 0;
function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  W = cv.width = Math.round(innerWidth * d);
  H = cv.height = Math.round(innerHeight * d);
}
addEventListener('resize', resize); resize();

// ---------- settings & custom sprites ----------
const KEY = 'tubeenstein.v1';
const DEFAULTS = { name: 'Tubey', hue: 200, bg: '#120a1f', sprites: {}, best: 0, unlocked: 1 };
let S = Object.assign({}, DEFAULTS, safeParse(localStorage.getItem(KEY)));
function safeParse(s) { try { return JSON.parse(s) || {}; } catch { return {}; } }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { alert('Storage full: try smaller or fewer photos.'); }
}

const SLOTS = [
  { key: 'bike', label: 'Rider / bike', multi: false },
  { key: 'cookie', label: 'Cookies', multi: true },
  { key: 'obstacle', label: 'Obstacles', multi: true },
  { key: 'wall', label: 'Tube wall texture', multi: false },
];
const IMG = {};   // key -> [HTMLImageElement]
let wallPattern = null;
function loadImages() {
  for (const s of SLOTS) {
    IMG[s.key] = (S.sprites[s.key] || []).map(u => { const i = new Image(); i.onload = rebuildPattern; i.src = u; return i; });
  }
  rebuildPattern();
}
function rebuildPattern() {
  const w = IMG.wall && IMG.wall[0];
  wallPattern = w && w.complete && w.naturalWidth ? ctx.createPattern(w, 'repeat') : null;
}
function fileToSprite(file, round, max) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const g = c.getContext('2d');
      if (round) {
        const r = Math.min(c.width, c.height) / 2;
        c.width = c.height = Math.round(r * 2);
        g.beginPath(); g.arc(r, r, r, 0, 7); g.clip();
        g.drawImage(im, (r * 2 - im.width * k) / 2, (r * 2 - im.height * k) / 2, im.width * k, im.height * k);
      } else g.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/png'));
    };
    im.onerror = rej; im.src = url;
  });
}
function buildSettingsUI() {
  $('#name').value = S.name; $('#hue').value = S.hue; $('#bg').value = S.bg;
  const box = $('#slots'); box.innerHTML = '';
  for (const s of SLOTS) {
    const row = document.createElement('div'); row.className = 'slot';
    const first = (S.sprites[s.key] || [])[0];
    row.innerHTML = `<b>${s.label}</b>${first ? `<img src="${first}">` : ''}`;
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = s.multi;
    inp.onchange = async () => {
      const files = [...inp.files].slice(0, 6); if (!files.length) return;
      const round = $('#round').checked && s.key !== 'wall';
      S.sprites[s.key] = await Promise.all(files.map(f => fileToSprite(f, round, s.key === 'wall' ? 256 : 128)));
      save(); loadImages(); buildSettingsUI();
    };
    const up = document.createElement('button'); up.textContent = 'Photo…'; up.onclick = () => inp.click();
    const clr = document.createElement('button'); clr.textContent = 'Clear';
    clr.onclick = () => { delete S.sprites[s.key]; save(); loadImages(); buildSettingsUI(); };
    row.append(up, clr, inp); box.append(row);
  }
}
$('#name').oninput = e => { S.name = e.target.value; save(); };
$('#hue').oninput = e => { S.hue = +e.target.value; save(); };
$('#bg').oninput = e => { S.bg = e.target.value; save(); };
$('#sreset').onclick = () => { if (confirm('Reset customization?')) { S = Object.assign({}, DEFAULTS, { best: S.best, unlocked: S.unlocked }); save(); loadImages(); buildSettingsUI(); } };
$('#custom').onclick = () => { buildSettingsUI(); show('settings'); };
$('#sdone').onclick = () => show('menu');

// ---------- classical music & sound effects (synthesized, no assets) ----------
let AC = null;
const dbg = window.__tube = { notes: 0, get audio() { return AC && AC.state; } };
const midi = m => 440 * Math.pow(2, (m - 69) / 12);
function tone(m, dur = 0.25, type = 'triangle', vol = 0.18, delay = 0) {
  if (!AC || S.mute) return;
  const t = AC.currentTime + Math.max(0, delay), o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.value = midi(m);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
  dbg.notes++;
}
function noise(dur = 0.3, vol = 0.2, freq = 800, delay = 0) {
  if (!AC || S.mute) return;
  const n = Math.max(1, AC.sampleRate * dur | 0), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  src.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
  src.connect(f).connect(g).connect(AC.destination); src.start(AC.currentTime + delay);
  dbg.notes++;
}
// Beethoven "Ode to Joy": each cookie plays the next note, so a trail plays the tune
const ODE = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62, 64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 62, 60, 60];
const sfx = {
  cookie() { tone(ODE[melody++ % ODE.length] + 12, 0.28); },
  combo() { [84, 88, 91].forEach((m, i) => tone(m, 0.2, 'triangle', 0.12, i * 0.05)); },
  hit() { noise(0.45, 0.35, 300); [40, 41, 46].forEach(m => tone(m, 0.5, 'sawtooth', 0.12)); },
  shield() { noise(0.2, 0.15, 2500); tone(66, 0.3, 'square', 0.1); tone(60, 0.4, 'square', 0.1, 0.08); },
  power() { [72, 76, 79, 84].forEach((m, i) => tone(m, 0.25, 'triangle', 0.16, i * 0.07)); },
  token() { tone(88, 0.5, 'sine', 0.18); tone(95, 0.7, 'sine', 0.14, 0.09); },
  whoosh() { noise(0.25, 0.12, 1800); },
  click() { tone(72, 0.08, 'triangle', 0.1); },
  start() { [60, 64, 67, 72].forEach((m, i) => tone(m, 0.35, 'triangle', 0.16, i * 0.1)); },
  flyStart() { for (let i = 0; i < 12; i++) tone(60 + i * 2, 0.18, 'triangle', 0.12, i * 0.045); noise(0.6, 0.12, 1200); },
  flyEnd() { for (let i = 0; i < 8; i++) tone(84 - i * 2, 0.18, 'triangle', 0.12, i * 0.05); },
  win() { [67, 67, 67, 63].forEach((m, i) => tone(m, i < 3 ? 0.18 : 0.9, 'triangle', 0.22, i * 0.22)); // Beethoven 5th
          [65, 65, 65, 62].forEach((m, i) => tone(m, i < 3 ? 0.18 : 1.1, 'triangle', 0.22, 1.2 + i * 0.22)); },
  lose() { [69, 65, 62, 57].forEach((m, i) => tone(m, 0.5, 'triangle', 0.2, i * 0.28)); },
};

// Background music: [midi, beats] (0 = rest), looped by a look-ahead scheduler
const PIECES = {
  elise: { bpm: 150, notes: [[76,.5],[75,.5],[76,.5],[75,.5],[76,.5],[71,.5],[74,.5],[72,.5],[69,1.5],[0,.5],[60,.5],[64,.5],[69,.5],[71,1.5],[0,.5],[64,.5],[68,.5],[71,.5],[72,1.5],[0,.5],[64,.5],
    [76,.5],[75,.5],[76,.5],[75,.5],[76,.5],[71,.5],[74,.5],[72,.5],[69,1.5],[0,.5],[60,.5],[64,.5],[69,.5],[71,1.5],[0,.5],[64,.5],[72,.5],[71,.5],[69,2],[0,1]] },
  minuet: { bpm: 140, notes: [[74,1],[67,.5],[69,.5],[71,.5],[72,.5],[74,1],[67,1],[67,1],[76,1],[72,.5],[74,.5],[76,.5],[78,.5],[79,1],[67,1],[67,1],
    [72,1],[74,.5],[72,.5],[71,.5],[69,.5],[71,1],[72,.5],[71,.5],[69,.5],[67,.5],[66,1],[67,.5],[69,.5],[71,.5],[67,.5],[71,2],[0,1]] },
  kleine: { bpm: 150, notes: [[67,.75],[0,.25],[62,.5],[67,.5],[62,.5],[67,.5],[62,.5],[67,.5],[71,.5],[74,1.5],[0,.5],[72,.75],[0,.25],[66,.5],[72,.5],[66,.5],[72,.5],[66,.5],[72,.5],[74,.5],[79,1.5],[0,.5]] },
};
const music = { piece: null, idx: 0, next: 0, speed: 1, timer: 0 };
function musicStop() { clearInterval(music.timer); music.timer = 0; music.piece = null; }
function musicStart(name, speed = 1) {
  musicStop(); if (!AC) return;
  music.piece = PIECES[name]; music.idx = 0; music.speed = speed; music.next = AC.currentTime + 0.15;
  music.timer = setInterval(musicTick, 100);
}
function musicTick() {
  if (!AC || !music.piece) return;
  if (AC.state !== 'running' || S.mute) { music.next = AC.currentTime + 0.1; return; }
  const p = music.piece, spb = 60 / (p.bpm * music.speed);
  while (music.next < AC.currentTime + 0.4) {
    const [m, b] = p.notes[music.idx++ % p.notes.length];
    if (m) {
      tone(m, Math.max(0.12, b * spb * 0.95), 'triangle', 0.07, music.next - AC.currentTime);
      if (b >= 1) tone(m - 12, b * spb, 'sine', 0.06, music.next - AC.currentTime);
    }
    music.next += b * spb;
  }
}
const levelPiece = () => ['elise', 'minuet', 'kleine'][(levelNo - 1) % 3];

function initAudio() {
  if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (C) { AC = new C(); const b = AC.createBuffer(1, 1, 22050), s = AC.createBufferSource(); s.buffer = b; s.connect(AC.destination); s.start(0); } }
  if (AC && AC.state !== 'running') AC.resume();
}
const muteBtn = $('#mute');
function paintMute() { muteBtn.textContent = S.mute ? '🔇' : '🔊'; }
muteBtn.onclick = () => { S.mute = !S.mute; save(); paintMute(); };
paintMute();
for (const ev of ['pointerdown', 'touchstart', 'keydown', 'click']) addEventListener(ev, initAudio, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) AC && AC.suspend(); else initAudio(); });
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('button')) sfx.click(); });

// ---------- levels ----------
function makeLevel(n) {
  const rnd = mulberry(n * 7919 + 13);
  const L = {
    n, len: 300 + n * 60, speed: Math.min(18, 8 + n * 0.45), amp: Math.min(3.2, 0.7 + n * 0.12), seed: n * 3.7,
    cookies: [], obstacles: [], powers: [],
  };
  // cookie trails that snake around the tube
  for (let z = 25; z < L.len - 15; z += 22 + rnd() * 14) {
    const a0 = rnd() * 6.28, dir = rnd() < .5 ? -1 : 1, cnt = 5 + (rnd() * 6 | 0), curl = 0.1 + rnd() * 0.25;
    for (let k = 0; k < cnt; k++) L.cookies.push({ z: z + k * 1.4, a: a0 + dir * k * curl, got: false });
  }
  const types = ['shield', 'magnet', 'slow'];
  for (let z = 60; z < L.len - 20; z += 55 + rnd() * 35) {
    const a = rnd() * 6.28;
    if (L.cookies.some(c => Math.abs(c.z - z) < 2 && Math.abs(wrap(c.a - a)) < .5)) continue;
    L.powers.push({ z, a, got: false, type: types[rnd() * 3 | 0] });
  }
  for (let z = 40; z < L.len - 25; z += 40 + rnd() * 25) {
    const a = rnd() * 6.28;
    if (L.cookies.some(c => Math.abs(c.z - z) < 2 && Math.abs(wrap(c.a - a)) < .5)) continue;
    L.powers.push({ z, a, got: false, type: 'token' });
  }
  // obstacles must never hide in the lane of a cookie trail (or power-up) the player is chasing
  const blocked = (z, a) => [...L.cookies, ...L.powers].some(c => c.z - z > -2 && c.z - z < 6 && Math.abs(wrap(c.a - a)) < 0.9);
  const gap = Math.max(10, 20 - n * 0.5);
  for (let z = 30; z < L.len - 10; z += gap * (0.6 + rnd() * 0.8)) {
    const a = rnd() * 6.28;
    if (blocked(z, a)) continue;
    L.obstacles.push({ z, a, hit: false, v: rnd() * 1e3 | 0 });
  }
  return L;
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function wrap(a) { a %= 6.2832; if (a > 3.1416) a -= 6.2832; if (a < -3.1416) a += 6.2832; return a; }
const curveX = (L, z) => L.amp * (Math.sin(z * 0.021 + L.seed) + 0.6 * Math.sin(z * 0.053 + L.seed * 2));
const curveY = (L, z) => L.amp * 0.6 * Math.sin(z * 0.017 + L.seed * 3);

// ---------- state ----------
let melody = 0;
let pw = { shield: false, magnet: 0, slow: 0 };
const FLY_TIME = 7;
const fly = { t: 0, tok: 0, fx: 0, blend: 0, objs: [], clouds: [] };
let state = 'menu', L, pos, ang, angV, lives, score, got, combo, hurt, roll, t0, levelNo;
const N = 56, SECT = 24, BIKE_D = 1.6;
const input = { l: false, r: false };

function startLevel(n) {
  levelNo = n; L = makeLevel(n); pos = 0; ang = 0; angV = 0; got = 0; hurt = 0; roll = 0; combo = 0; melody = 0;
  pw = { shield: false, magnet: 0, slow: 0 };
  fly.t = 0; fly.tok = 0; fly.blend = 0; fly.objs = [];
  initAudio(); sfx.start(); musicStart(levelPiece());
  if (n === S.startedAt || n === 1 || !lives) lives = 3;
  state = 'play'; show(null);
}
function newGame(n) { lives = 3; score = 0; S.startedAt = n; startLevel(n); }
function show(id) {
  for (const o of document.querySelectorAll('.overlay')) o.classList.toggle('hidden', o.id !== id);
}
function endLevel() {
  state = 'between'; fly.t = 0; musicStop(); sfx.win();
  const bonus = got * 5 + lives * 100; score += bonus;
  if (levelNo + 1 > S.unlocked) S.unlocked = levelNo + 1;
  S.best = Math.max(S.best, score); save();
  $('#btitle').textContent = `Level ${levelNo} complete!`;
  $('#bbody').textContent = `Cookies ${got}/${L.cookies.length} • Lives ${lives} • Score ${score}`;
  $('#bnext').textContent = `Level ${levelNo + 1}`; $('#bnext').onclick = () => startLevel(levelNo + 1);
  show('between');
}
function gameOver() {
  state = 'between'; fly.t = 0; musicStop(); sfx.lose(); S.best = Math.max(S.best, score); save();
  $('#btitle').textContent = 'Wiped out!';
  $('#bbody').textContent = `Reached level ${levelNo} • Score ${score}`;
  $('#bnext').textContent = 'Retry level'; $('#bnext').onclick = () => { lives = 3; startLevel(levelNo); };
  show('between');
}
$('#bmenu').onclick = () => { musicStop(); fillMenu(); show('menu'); state = 'menu'; };
$('#play').onclick = () => newGame(+$('#levelSel').value);
function fillMenu() {
  const sel = $('#levelSel'); sel.innerHTML = '';
  for (let i = 1; i <= S.unlocked; i++) sel.add(new Option(i, i));
  sel.value = S.unlocked;
  $('#best').textContent = S.best ? `Best score: ${S.best}` : '';
}

// ---------- input ----------
addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a') input.l = true;
  if (e.key === 'ArrowRight' || e.key === 'd') input.r = true;
});
addEventListener('keyup', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a') input.l = false;
  if (e.key === 'ArrowRight' || e.key === 'd') input.r = false;
});
function touch(e) {
  input.l = input.r = false;
  for (const t of e.touches) (t.clientX < innerWidth / 2 ? input.l = true : input.r = true);
}
cv.addEventListener('touchstart', touch, { passive: true });
cv.addEventListener('touchmove', touch, { passive: true });
cv.addEventListener('touchend', touch, { passive: true });
cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') (e.clientX < innerWidth / 2 ? input.l = true : input.r = true); });
addEventListener('pointerup', e => { if (e.pointerType === 'mouse') input.l = input.r = false; });

// ---------- update ----------
function hurtPlayer() {
  combo = 0; melody = 0;
  if (pw.shield) { pw.shield = false; hurt = 0.8; sfx.shield(); return false; }
  if (hurt > 0) return false;
  lives--; hurt = 2.5; sfx.hit();
  return lives <= 0;
}
function startFly() {
  fly.t = FLY_TIME; fly.tok = 0; fly.fx = 0; fly.objs = [];
  const r = mulberry(levelNo * 31 + (pos | 0)), z0 = pos + 8, dist = FLY_TIME * flySpeed();
  // cookies run in a line down the center, bombs hug the outside
  for (let z = z0; z < pos + dist; z += 1.1) fly.objs.push({ k: 'cookie', z, x: 0.22 * Math.sin((z - z0) * 0.3), y: 0, got: false });
  for (let z = z0 + 2; z < pos + dist; z += 2.2 + r() * 1.5) {
    const side = r() < .5 ? -1 : 1, an = (r() - .5) * 1.2, rad = 0.8 + r() * 0.2;
    fly.objs.push({ k: 'obstacle', z, x: side * rad * Math.cos(an), y: rad * Math.sin(an), hit: false, v: r() * 1e3 | 0 });
  }
  if (!fly.clouds.length) for (let i = 0; i < 46; i++) fly.clouds.push(newCloud(Math.random() * N));
  sfx.flyStart(); musicStart('kleine', 1.5);
}
const flySpeed = () => L.speed * 2.2;
dbg.startFly = () => state === 'play' && startFly();
function newCloud(d) { const a = Math.random() * 6.2832, r = 0.5 + Math.random() * 2.2; return { d, x: Math.cos(a) * r, y: Math.sin(a) * r, size: 0.25 + Math.random() * 0.5 }; }
function endFly() {
  fly.t = 0; fly.objs = []; sfx.flyEnd(); musicStart(levelPiece());
  for (const o of L.obstacles) if (o.z - pos < 8) o.hit = true; // safe landing
}

function update(dt) {
  const steer = (input.r ? 1 : 0) - (input.l ? 1 : 0);
  angV += (steer * 3.4 - angV) * Math.min(1, dt * 9);
  fly.blend += ((fly.t > 0 ? 1 : 0) - fly.blend) * Math.min(1, dt * 4);
  for (const c of fly.clouds) { c.d -= flySpeed() * dt * 1.4; if (c.d < 0.15) Object.assign(c, newCloud(N - Math.random() * 6)); }
  hurt = Math.max(0, hurt - dt);

  if (fly.t > 0) {
    fly.t -= dt;
    fly.fx = Math.max(-0.95, Math.min(0.95, fly.fx + steer * 1.9 * dt));
    pos += flySpeed() * dt;
    for (const o of fly.objs) {
      if (o.got || o.hit) continue;
      if (Math.abs(o.z - pos - BIKE_D) > 0.7) continue;
      if (o.k === 'cookie' && Math.abs(o.x - fly.fx) < 0.24) { o.got = true; score += 15; sfx.cookie(); }
      else if (o.k === 'obstacle' && Math.hypot(o.x - fly.fx, o.y) < 0.2) { o.hit = true; if (hurtPlayer()) return gameOver(); }
    }
    if (fly.t <= 0) endFly();
    if (pos >= L.len) endLevel();
    return;
  }

  ang = wrap(ang + angV * dt);
  const speed = (L.speed * (1 + pos / L.len * 0.1)) * (hurt > 1 ? 0.5 : 1) * (pw.slow > 0 ? 0.6 : 1);
  pos += speed * dt;
  pw.magnet = Math.max(0, pw.magnet - dt); pw.slow = Math.max(0, pw.slow - dt);
  roll += (curveX(L, pos) * 0.05 - roll) * Math.min(1, dt * 3);
  const mg = pw.magnet > 0;
  for (const c of L.cookies) if (!c.got && Math.abs(c.z - pos - BIKE_D) < (mg ? 2.5 : 0.7) && Math.abs(wrap(c.a - ang)) < (mg ? 1.0 : 0.38)) {
    c.got = true; got++; combo++; score += 10 + Math.min(combo, 10); sfx.cookie(); if (combo % 10 === 0) sfx.combo();
  }
  for (const p of L.powers) if (!p.got && Math.abs(p.z - pos - BIKE_D) < 0.9 && Math.abs(wrap(p.a - ang)) < 0.45) {
    p.got = true; score += 25;
    if (p.type === 'token') { sfx.token(); if (++fly.tok >= 3) startFly(); }
    else { sfx.power(); if (p.type === 'shield') pw.shield = true; else if (p.type === 'magnet') pw.magnet = 8; else pw.slow = 6; }
  }
  for (const o of L.obstacles) {
    if (o.hit || Math.abs(o.z - pos - BIKE_D) >= 0.6) continue;
    const da = Math.abs(wrap(o.a - ang));
    if (da < 0.34) { o.hit = true; if (hurtPlayer()) return gameOver(); }
    else if (da < 0.8 && !o.near) { o.near = true; score += 2; sfx.whoosh(); }
  }
  if (pos >= L.len) endLevel();
}

// ---------- render ----------
const THEMES = 5;
function design(z) { return (Math.floor(z / 70) + levelNo) % THEMES; }
function cellOn(d, j, z) {
  switch (d) {
    case 0: return j & 1;
    case 1: return (j + (z >> 1)) & 1;
    case 2: return ((j + (z / 3 | 0)) & 3) < 2;
    case 3: return (z >> 2) & 1;
    default: return (((j >> 1) + z) % 3) === 0;
  }
}
const rc = new Float32Array(N + 2), rx = new Float32Array(N + 2), ry = new Float32Array(N + 2), rr = new Float32Array(N + 2);

function ringAt(d) {
  const t = Math.max(0, Math.min(N - 1, d + frac)), i = t | 0, f = t - i;
  return { x: rx[i] + (rx[i + 1] - rx[i]) * f, y: ry[i] + (ry[i + 1] - ry[i]) * f, r: rr[i] + (rr[i + 1] - rr[i]) * f };
}
let frac = 0;

function render(time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = S.bg; ctx.fillRect(0, 0, W, H);
  if (!L) return;
  const cx0 = W / 2, cy0 = H * 0.46, R0 = Math.min(W, H * 1.1) * 0.5;
  ctx.translate(cx0, cy0); ctx.rotate(roll); ctx.translate(-cx0, -cy0);

  const base = Math.floor(pos); frac = pos - base;
  let x = 0, y = 0, dx = 0, dy = 0;
  for (let i = 0; i <= N; i++) {
    const d = i - frac, s = 1 / (1 + 0.22 * Math.max(d, 0));
    rx[i] = cx0 + x * s * R0 * 0.07; ry[i] = cy0 + y * s * R0 * 0.07; rr[i] = R0 * s;
    dx += curveX(L, base + i) * 0.03; dy += curveY(L, base + i) * 0.03; x += dx; y += dy;
  }
  // cookies & obstacles bucketed by ring
  const buckets = Array.from({ length: N }, () => []);
  const bikeI = Math.min(N - 1, (BIKE_D + frac) | 0);
  for (const c of L.cookies) if (!c.got) { const i = Math.floor(c.z - pos + frac); if (i >= 1 && i < N) buckets[i].push(c); }
  if (fly.blend < 0.98) for (const p of L.powers) if (!p.got) { const i = Math.floor(p.z - pos + frac); if (i >= 1 && i < N) buckets[i].push(p); }
  for (const o of L.obstacles) { const i = Math.floor(o.z - pos + frac); if (i >= 1 && i < N) buckets[i].push(o); }

  // far cap
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(rx[N], ry[N], rr[N], 0, 7); ctx.fill();

  const twist = time * 0.0002;
  for (let i = N - 1; i >= 0; i--) {
    const z = base + i, d = design(z), a = rx[i], fog = Math.pow(1 - i / N, 1.4);
    const hue = (S.hue + z * 0.9 + d * 45) % 360;
    const n0 = rx[i], n1 = rx[i + 1];
    if (wallPattern) {
      const sc = rr[i] / R0 * 1.5;
      wallPattern.setTransform(new DOMMatrix().translate(rx[i], ry[i]).scale(sc));
    }
    for (let j = 0; j < SECT; j++) {
      const a0 = j / SECT * 6.2832 + twist * 0 + (d === 2 ? z * 0.05 : 0), a1 = a0 + 6.2832 / SECT + 0.005;
      const on = cellOn(d, j, z);
      ctx.fillStyle = `hsl(${hue},70%,${(on ? 52 : 30) * (0.25 + 0.75 * fog)}%)`;
      ctx.beginPath();
      ctx.moveTo(n0 + Math.sin(a0) * rr[i], ry[i] + Math.cos(a0) * rr[i]);
      ctx.lineTo(n0 + Math.sin(a1) * rr[i], ry[i] + Math.cos(a1) * rr[i]);
      ctx.lineTo(n1 + Math.sin(a1) * rr[i + 1], ry[i + 1] + Math.cos(a1) * rr[i + 1]);
      ctx.lineTo(n1 + Math.sin(a0) * rr[i + 1], ry[i + 1] + Math.cos(a0) * rr[i + 1]);
      ctx.closePath(); ctx.fill();
      if (wallPattern) { ctx.globalAlpha = 0.45 * fog + 0.1; ctx.fillStyle = wallPattern; ctx.fill(); ctx.globalAlpha = 1; }
    }
    const b = buckets[i];
    if (b) for (const o of b) drawObj(o, o.type ? 'power' : o.hit === undefined ? 'cookie' : 'obstacle', time);
    if (i === bikeI) drawBike(time);
  }
  // finish line hint
  if (L.len - pos < N) { const r = ringAt(L.len - pos); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, r.r * 0.03); ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke(); }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (fly.blend > 0.01) drawFly(time, cx0, cy0, R0);
  hud();
}
const POWER_COL = { shield: '#339af0', magnet: '#e64980', slow: '#40c057', token: '#fab005' };
const POWER_ICON = { shield: '🛡', magnet: '🧲', slow: '⏱', token: '⭐' };
function drawObj(o, kind, time) {
  const r = ringAt(o.z - pos), ring = r.r * 0.82;
  const px = r.x + Math.sin(o.a) * ring, py = r.y + Math.cos(o.a) * ring;
  const size = r.r * (kind === 'cookie' ? 0.17 : 0.26);
  drawSprite(o, kind, px, py, size, time);
}
function drawSprite(o, kind, px, py, size, time) {
  if (kind === 'power') {
    ctx.save(); ctx.translate(px, py + Math.sin(time / 200) * size * .1);
    ctx.fillStyle = POWER_COL[o.type]; ctx.shadowColor = POWER_COL[o.type]; ctx.shadowBlur = size;
    ctx.beginPath(); ctx.arc(0, 0, size * 1.1, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    ctx.font = `${Math.round(size * 1.4)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText(POWER_ICON[o.type], 0, 0); ctx.restore(); return;
  }
  const list = IMG[kind];
  ctx.save(); ctx.translate(px, py);
  if (kind === 'obstacle') ctx.rotate(-(o.a || 0));
  const im = list && list.length ? list[(o.v || (o.z | 0)) % list.length] : null;
  if (im && im.complete && im.naturalWidth) {
    const k = size * 2 / Math.max(im.naturalWidth, im.naturalHeight);
    ctx.drawImage(im, -im.naturalWidth * k / 2, -im.naturalHeight * k / 2, im.naturalWidth * k, im.naturalHeight * k);
  } else if (kind === 'cookie') {
    ctx.fillStyle = '#c68642'; ctx.beginPath(); ctx.arc(0, 0, size, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = size * 0.12; ctx.stroke();
    ctx.fillStyle = '#3b2314';
    for (const [a, b] of [[-.4, -.3], [.3, -.4], [0, .1], [-.3, .45], [.4, .35]]) { ctx.beginPath(); ctx.arc(a * size, b * size, size * .17, 0, 7); ctx.fill(); }
  } else {
    ctx.fillStyle = '#6b6b7a'; ctx.beginPath();
    for (let k = 0; k < 8; k++) { const rr2 = k & 1 ? size * .6 : size; const a = k / 8 * 6.2832; ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#222'; ctx.lineWidth = size * .08; ctx.stroke();
    ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.arc(-size * .25, -size * .1, size * .12, 0, 7); ctx.arc(size * .25, -size * .1, size * .12, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function drawBike(time) {
  const r = ringAt(BIKE_D), ring = r.r * 0.78;
  const px = r.x + Math.sin(ang) * ring, py = r.y + Math.cos(ang) * ring;
  drawBikeAt(px, py, r.r * 0.2, -ang + angV * 0.04, time, false);
}
function drawBikeAt(px, py, s, rot, time, wings) {
  if (hurt > 0 && Math.floor(time / 90) % 2) return;
  ctx.save(); ctx.translate(px, py); ctx.rotate(rot);
  if (wings) {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#adb5bd'; ctx.lineWidth = s * .05;
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(d * s * 1.2, -s * .2, s * 1.0, s * .32, d * -0.35, 0, 7); ctx.fill(); ctx.stroke(); }
  }
  if (pw.shield) { ctx.strokeStyle = '#74c0fc'; ctx.lineWidth = s * .12; ctx.beginPath(); ctx.arc(0, 0, s * 1.5, 0, 7); ctx.stroke(); }
  const im = IMG.bike && IMG.bike[0];
  if (im && im.complete && im.naturalWidth) {
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(0, s * .85, s * .35, s * .8, 0, 0, 7); ctx.fill(); // wheel under photo
    const k = s * 2.1 / Math.max(im.naturalWidth, im.naturalHeight);
    ctx.drawImage(im, -im.naturalWidth * k / 2, -im.naturalHeight * k * .75, im.naturalWidth * k, im.naturalHeight * k);
  } else {
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(0, s * .6, s * .3, s * .8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff6b6b'; ctx.fillRect(-s * .5, -s * .5, s, s * 1.1); // torso
    ctx.fillStyle = '#ffd8a8'; ctx.beginPath(); ctx.arc(0, -s * .85, s * .38, 0, 7); ctx.fill(); // head
    ctx.fillStyle = '#339af0'; ctx.beginPath(); ctx.arc(0, -s * .95, s * .4, Math.PI, 0); ctx.fill(); // helmet
    ctx.fillStyle = '#ffd8a8'; ctx.fillRect(-s * .8, -s * .3, s * .3, s * .15); ctx.fillRect(s * .5, -s * .3, s * .3, s * .15);
  }
  ctx.restore();
}
function drawFly(time, cx0, cy0, R0) {
  ctx.save(); ctx.globalAlpha = Math.min(1, fly.blend);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#339af0'); g.addColorStop(1, '#d0ebff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const K = R0, proj = (x, y, d) => { const s = 1 / (1 + 0.22 * d); return [cx0 + x * K * s, cy0 + (y + 0.25) * K * s, s]; };
  const items = [];
  for (const c of fly.clouds) items.push({ d: c.d, c });
  for (const o of fly.objs) { const d = o.z - pos; if (!o.got && !o.hit && d > 0.3 && d < N) items.push({ d, o }); }
  items.push({ d: BIKE_D, bike: true });
  items.sort((a, b) => b.d - a.d);
  for (const it of items) {
    if (it.c) {
      const c = it.c, [sx, sy, sc] = proj(c.x * 1.6, c.y * 1.6, c.d), r = K * sc * c.size;
      ctx.globalAlpha = Math.min(1, fly.blend) * Math.min(1, (1 - c.d / N) * 2.5) * 0.9;
      ctx.fillStyle = '#fff';
      for (const [ox, oy, k] of [[0, 0, 1], [-.8, .15, .7], [.8, .15, .75], [.3, -.35, .65]]) { ctx.beginPath(); ctx.arc(sx + ox * r, sy + oy * r, r * k, 0, 7); ctx.fill(); }
      ctx.globalAlpha = Math.min(1, fly.blend);
    } else if (it.o) {
      const o = it.o, [sx, sy, sc] = proj(o.x, o.y, it.d);
      drawSprite(o, o.k, sx, sy, K * sc * (o.k === 'cookie' ? 0.17 : 0.26), time);
    } else if (fly.t > 0) {
      const [sx, sy, sc] = proj(fly.fx, 0, BIKE_D);
      if (pw.shield) { ctx.strokeStyle = '#74c0fc'; ctx.lineWidth = K * sc * .03; ctx.beginPath(); ctx.arc(sx, sy, K * sc * .3, 0, 7); ctx.stroke(); }
      drawBikeAt(sx, sy, K * sc * 0.2, angV * 0.06, time, true);
    }
  }
  ctx.restore();
}
function hud() {
  const f = Math.round(H / 30);
  ctx.font = `bold ${f}px system-ui`; ctx.fillStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6;
  ctx.textAlign = 'left'; ctx.fillText(`${S.name}  Lv ${levelNo}`, f, f * 1.6);
  ctx.fillText(`Score ${score}`, f, f * 3);
  ctx.textAlign = 'right'; ctx.fillText('♥'.repeat(Math.max(0, lives)), W - f, f * 1.6);
  ctx.fillText(`🍪 ${got}/${L.cookies.length}`, W - f, f * 3);
  ctx.textAlign = 'left'; ctx.fillText('⭐'.repeat(fly.tok) + '☆'.repeat(Math.max(0, 3 - fly.tok)), f, f * 4.4);
  if (fly.t > 0) { ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(`✈ FLYING ${Math.ceil(fly.t)}`, W / 2, f * 3); ctx.fillStyle = '#fff'; }
  const p = Math.min(1, pos / L.len);
  ctx.shadowBlur = 0; ctx.fillStyle = '#ffffff40'; ctx.fillRect(f, H - f * 1.2, W - f * 2, f * .4);
  ctx.fillStyle = '#7f7'; ctx.fillRect(f, H - f * 1.2, (W - f * 2) * p, f * .4);
  ctx.textAlign = 'right'; ctx.font = `${f}px system-ui`;
  let ph = f * 4.4;
  if (pw.shield) { ctx.fillText('🛡 shield', W - f, ph); ph += f * 1.2; }
  if (pw.magnet > 0) { ctx.fillText(`🧲 ${Math.ceil(pw.magnet)}s`, W - f, ph); ph += f * 1.2; }
  if (pw.slow > 0) { ctx.fillText(`⏱ ${Math.ceil(pw.slow)}s`, W - f, ph); }
  ctx.font = `bold ${f}px system-ui`;
  if (combo > 2) { ctx.textAlign = 'center'; ctx.fillStyle = '#ffd43b'; ctx.fillText(`combo x${combo}`, W / 2, f * 1.6); }
}

// ---------- loop ----------
let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (state === 'play') update(dt);
  else if (state === 'menu' && !L) { /* idle background */ L = makeLevel(1); levelNo = 1; pos = 0; lives = 3; score = 0; got = 0; hurt = 0; roll = 0; ang = 0; angV = 0; }
  if (state === 'menu') { pos += 10 * dt; if (pos > L.len - 60) pos = 0; }
  render(t);
  requestAnimationFrame(frame);
}
loadImages(); fillMenu();
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
})();
