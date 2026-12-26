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

// ---------- classical sound effects (synthesized, no assets) ----------
let AC = null;
const midi = m => 440 * Math.pow(2, (m - 69) / 12);
function tone(m, dur = 0.25, type = 'triangle', vol = 0.18, delay = 0) {
  if (!AC || S.mute) return;
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.value = midi(m);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
}
// Beethoven "Ode to Joy": each cookie plays the next note, so a trail plays the tune
const ODE = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62, 64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 62, 60, 60];
const sfx = {
  cookie() { tone(ODE[melody++ % ODE.length] + 12, 0.28); },
  hit() { [40, 41, 46].forEach(m => tone(m, 0.5, 'sawtooth', 0.12)); },
  shield() { tone(66, 0.3, 'square', 0.1); tone(60, 0.4, 'square', 0.1, 0.08); },
  power() { [72, 76, 79, 84].forEach((m, i) => tone(m, 0.25, 'triangle', 0.16, i * 0.07)); },
  win() { [67, 67, 67, 63].forEach((m, i) => tone(m, i < 3 ? 0.18 : 0.9, 'triangle', 0.22, i * 0.22)); // Beethoven 5th
          [65, 65, 65, 62].forEach((m, i) => tone(m, i < 3 ? 0.18 : 1.1, 'triangle', 0.22, 1.2 + i * 0.22)); },
  lose() { [69, 65, 62, 57].forEach((m, i) => tone(m, 0.5, 'triangle', 0.2, i * 0.28)); },
};
function initAudio() {
  if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (C) AC = new C(); }
  if (AC && AC.state === 'suspended') AC.resume();
}
const muteBtn = $('#mute');
function paintMute() { muteBtn.textContent = S.mute ? '🔇' : '🔊'; }
muteBtn.onclick = () => { S.mute = !S.mute; save(); paintMute(); initAudio(); };
paintMute();
addEventListener('pointerdown', initAudio);
addEventListener('keydown', initAudio);

// ---------- levels ----------
function makeLevel(n) {
  const rnd = mulberry(n * 7919 + 13);
  const L = {
    n, len: 300 + n * 70, speed: Math.min(26, 11 + n * 0.7), amp: Math.min(3.2, 0.7 + n * 0.12), seed: n * 3.7,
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
  // obstacles must never hide in the lane of a cookie trail (or power-up) the player is chasing
  const blocked = (z, a) => [...L.cookies, ...L.powers].some(c => c.z - z > -2 && c.z - z < 6 && Math.abs(wrap(c.a - a)) < 0.9);
  const gap = Math.max(8, 18 - n * 0.6);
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
let state = 'menu', L, pos, ang, angV, lives, score, got, combo, hurt, roll, t0, levelNo;
const N = 56, SECT = 24, BIKE_D = 1.6;
const input = { l: false, r: false };

function startLevel(n) {
  levelNo = n; L = makeLevel(n); pos = 0; ang = 0; angV = 0; got = 0; hurt = 0; roll = 0; combo = 0; melody = 0;
  pw = { shield: false, magnet: 0, slow: 0 };
  if (n === S.startedAt || n === 1 || !lives) lives = 3;
  state = 'play'; show(null);
}
function newGame(n) { lives = 3; score = 0; S.startedAt = n; startLevel(n); }
function show(id) {
  for (const o of document.querySelectorAll('.overlay')) o.classList.toggle('hidden', o.id !== id);
}
function endLevel() {
  state = 'between'; sfx.win();
  const bonus = got * 5 + lives * 100; score += bonus;
  if (levelNo + 1 > S.unlocked) S.unlocked = levelNo + 1;
  S.best = Math.max(S.best, score); save();
  $('#btitle').textContent = `Level ${levelNo} complete!`;
  $('#bbody').textContent = `Cookies ${got}/${L.cookies.length} • Lives ${lives} • Score ${score}`;
  $('#bnext').textContent = `Level ${levelNo + 1}`; $('#bnext').onclick = () => startLevel(levelNo + 1);
  show('between');
}
function gameOver() {
  state = 'between'; sfx.lose(); S.best = Math.max(S.best, score); save();
  $('#btitle').textContent = 'Wiped out!';
  $('#bbody').textContent = `Reached level ${levelNo} • Score ${score}`;
  $('#bnext').textContent = 'Retry level'; $('#bnext').onclick = () => { lives = 3; startLevel(levelNo); };
  show('between');
}
$('#bmenu').onclick = () => { fillMenu(); show('menu'); state = 'menu'; };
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
function update(dt) {
  const steer = (input.r ? 1 : 0) - (input.l ? 1 : 0);
  angV += (steer * 3.4 - angV) * Math.min(1, dt * 9);
  ang = wrap(ang + angV * dt);
  const speed = (L.speed * (1 + pos / L.len * 0.15)) * (hurt > 1 ? 0.5 : 1) * (pw.slow > 0 ? 0.6 : 1);
  pos += speed * dt;
  hurt = Math.max(0, hurt - dt); pw.magnet = Math.max(0, pw.magnet - dt); pw.slow = Math.max(0, pw.slow - dt);
  roll += (curveX(L, pos) * 0.05 - roll) * Math.min(1, dt * 3);
  const mg = pw.magnet > 0;
  for (const c of L.cookies) if (!c.got && Math.abs(c.z - pos - BIKE_D) < (mg ? 2.5 : 0.7) && Math.abs(wrap(c.a - ang)) < (mg ? 1.0 : 0.38)) {
    c.got = true; got++; combo++; score += 10 + Math.min(combo, 10); sfx.cookie();
  }
  for (const p of L.powers) if (!p.got && Math.abs(p.z - pos - BIKE_D) < 0.9 && Math.abs(wrap(p.a - ang)) < 0.45) {
    p.got = true; score += 25; sfx.power();
    if (p.type === 'shield') pw.shield = true; else if (p.type === 'magnet') pw.magnet = 8; else pw.slow = 6;
  }
  for (const o of L.obstacles) if (!o.hit && Math.abs(o.z - pos - BIKE_D) < 0.6 && Math.abs(wrap(o.a - ang)) < 0.34) {
    o.hit = true; combo = 0; melody = 0;
    if (pw.shield) { pw.shield = false; hurt = 0.8; sfx.shield(); }
    else if (hurt <= 0) { lives--; hurt = 2.5; sfx.hit(); if (lives <= 0) return gameOver(); }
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
  for (const p of L.powers) if (!p.got) { const i = Math.floor(p.z - pos + frac); if (i >= 1 && i < N) buckets[i].push(p); }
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
  hud();
}
const POWER_COL = { shield: '#339af0', magnet: '#e64980', slow: '#40c057' };
const POWER_ICON = { shield: '🛡', magnet: '🧲', slow: '⏱' };
function drawObj(o, kind, time) {
  const r = ringAt(o.z - pos), ring = r.r * 0.82;
  const px = r.x + Math.sin(o.a) * ring, py = r.y + Math.cos(o.a) * ring;
  const size = r.r * (kind === 'cookie' ? 0.17 : 0.26);
  if (kind === 'power') {
    ctx.save(); ctx.translate(px, py + Math.sin(time / 200) * size * .1);
    ctx.fillStyle = POWER_COL[o.type]; ctx.shadowColor = POWER_COL[o.type]; ctx.shadowBlur = size;
    ctx.beginPath(); ctx.arc(0, 0, size * 1.1, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    ctx.font = `${Math.round(size * 1.4)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText(POWER_ICON[o.type], 0, 0); ctx.restore(); return;
  }
  const list = IMG[kind];
  ctx.save(); ctx.translate(px, py);
  if (kind === 'obstacle') ctx.rotate(-o.a);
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
  const s = r.r * 0.2;
  if (hurt > 0 && Math.floor(time / 90) % 2) return;
  ctx.save(); ctx.translate(px, py); ctx.rotate(-ang + angV * 0.04);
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
function hud() {
  const f = Math.round(H / 30);
  ctx.font = `bold ${f}px system-ui`; ctx.fillStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6;
  ctx.textAlign = 'left'; ctx.fillText(`${S.name}  Lv ${levelNo}`, f, f * 1.6);
  ctx.fillText(`Score ${score}`, f, f * 3);
  ctx.textAlign = 'right'; ctx.fillText('♥'.repeat(Math.max(0, lives)), W - f, f * 1.6);
  ctx.fillText(`🍪 ${got}/${L.cookies.length}`, W - f, f * 3);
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
