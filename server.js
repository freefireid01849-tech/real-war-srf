// Real Wars - single file: game page + multiplayer server
const http = require('http');
const { WebSocketServer } = require('ws');

const MAX_HP = 500;
const MIN_PLAYERS = 2;
const MAX_PLAYERS = 10;
const RESPAWN_MS = 3000;
const PORT = process.env.PORT || 3000;

const HTML = `<!DOCTYPE html>
<html lang='en'>
<head>
<meta charset='UTF-8'>
<meta name='viewport' content='width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no'>
<title>Real Wars</title>
<script src='https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.20.0/dist/tf.min.js'></script>
<script src='https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js'></script>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; -webkit-tap-highlight-color: transparent; user-select: none; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #000; font-family: Arial, sans-serif; color: #fff; touch-action: none; }
  #menu { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: radial-gradient(circle at 50% 30%, #12294a, #05080f 70%); z-index: 10; }
  @media (orientation: portrait) {
    #menu { inset: auto; left: 50%; top: 50%; width: 100vh; height: 100vw; transform: translate(-50%, -50%) rotate(90deg); }
  }
  #menu h1 { font-size: 44px; letter-spacing: 6px; color: #00e5ff; text-shadow: 0 0 20px #00e5ff; }
  #menu .sub { color: #ff9a2e; letter-spacing: 4px; margin-bottom: 24px; }
  .btn { width: 260px; padding: 14px; margin: 8px; border: 2px solid #00e5ff; border-radius: 10px; background: rgba(0,229,255,0.1); color: #fff; font-size: 18px; text-align: center; }
  .btn.primary { background: #00e5ff; color: #001018; font-weight: bold; box-shadow: 0 0 20px #00e5ff; }
  #game { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 100vw; height: 56.25vw; display: none; z-index: 5; overflow: hidden; background: #000; }
  #cam { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; background: #000; transform-origin: center; }
  #canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  #flash { position: absolute; inset: 0; background: rgba(255,0,0,0.35); opacity: 0; pointer-events: none; transition: opacity 0.3s; }
  #score { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); display: flex; gap: 10px; align-items: center; font-size: 22px; font-weight: bold; }
  #score div { padding: 4px 18px; border: 2px solid #fff; background: rgba(0,0,0,0.5); border-radius: 6px; }
  #hpWrap { position: absolute; bottom: 28px; left: 180px; width: 170px; text-align: center; font-size: 14px; }
  #hpBar { width: 100%; height: 16px; border: 2px solid #fff; background: rgba(0,0,0,0.5); border-radius: 4px; overflow: hidden; margin-top: 3px; }
  #hpFill { height: 100%; width: 100%; background: #3dff6b; transition: width 0.2s; }
  #joy { position: absolute; left: 30px; bottom: 30px; width: 130px; height: 130px; border: 3px solid rgba(255,255,255,0.7); border-radius: 50%; background: rgba(255,255,255,0.1); }
  #stick { position: absolute; left: 40px; top: 40px; width: 50px; height: 50px; border-radius: 50%; background: rgba(0,229,255,0.8); }
  #fire { position: absolute; right: 40px; bottom: 30px; width: 100px; height: 100px; border: 3px solid #fff; border-radius: 50%; background: rgba(255,59,59,0.35); display: flex; align-items: center; justify-content: center; font-size: 15px; font-weight: bold; }
  #zoom { position: absolute; right: 60px; bottom: 150px; width: 56px; height: 56px; border: 3px solid #fff; border-radius: 50%; background: rgba(255,255,255,0.15); display: flex; align-items: center; justify-content: center; font-size: 30px; }
  #zoomLabel { position: absolute; right: 56px; bottom: 126px; width: 64px; text-align: center; font-size: 12px; }
  #reload { position: absolute; right: 150px; bottom: 40px; width: 54px; height: 54px; border: 3px solid #3dff6b; border-radius: 50%; background: rgba(61,255,107,0.15); display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: bold; }
  #weapon { position: absolute; top: 70px; right: 10px; padding: 8px 12px; border: 2px solid #ff9a2e; border-radius: 10px; background: rgba(0,0,0,0.55); font-size: 14px; font-weight: bold; text-align: center; }
  #weapon small { display: block; font-weight: normal; font-size: 11px; color: #ccc; }
  #cross { position: absolute; left: 50%; top: 50%; width: 36px; height: 36px; margin: -18px 0 0 -18px; border: 3px solid #fff; border-radius: 50%; pointer-events: none; }
  #cross::after { content: ''; position: absolute; left: 50%; top: 50%; width: 6px; height: 6px; margin: -3px 0 0 -3px; border-radius: 50%; background: currentColor; }
  #cross.locked { border-color: #ff2a2a; color: #ff2a2a; box-shadow: 0 0 14px #ff2a2a; }
  #back { position: absolute; top: 8px; left: 8px; padding: 6px 12px; border: 2px solid #fff; border-radius: 6px; background: rgba(0,0,0,0.5); font-size: 14px; }
  #status { position: absolute; top: 44px; left: 8px; padding: 3px 8px; border-radius: 6px; background: rgba(0,0,0,0.5); font-size: 12px; color: #ffd400; }
  #aiStatus { position: absolute; top: 44px; right: 10px; font-size: 12px; padding: 3px 8px; border-radius: 6px; background: rgba(0,0,0,0.5); color: #ffd400; }
  #targetBtn { position: absolute; top: 52px; left: 50%; transform: translateX(-50%); padding: 4px 12px; border: 2px solid #ff9a2e; border-radius: 6px; background: rgba(0,0,0,0.55); font-size: 13px; font-weight: bold; display: none; }
  #board { position: absolute; top: 70px; left: 8px; font-size: 10px; line-height: 12px; background: rgba(0,0,0,0.45); border-radius: 6px; padding: 3px 6px; display: none; pointer-events: none; }
  #board div.me { color: #3dff6b; }
  #feed { position: absolute; top: 92px; width: 100%; text-align: center; font-size: 14px; font-weight: bold; color: #ffd400; text-shadow: 0 0 6px #000; pointer-events: none; }
  #msg { position: absolute; top: 40%; width: 100%; text-align: center; font-size: 30px; font-weight: bold; color: #ffd400; display: none; text-shadow: 0 0 10px #000; }
  #hitInfo { position: absolute; top: 120px; width: 100%; text-align: center; font-size: 20px; font-weight: bold; color: #ff2a2a; opacity: 0; text-shadow: 0 0 6px #000; }
</style>
<link rel="manifest" href="/manifest.json">
</head>
<body>

<div id='menu'>
  <h1>REAL WARS</h1>
  <div class='sub'>AR BATTLE</div>
  <div class='btn primary' id='btnMulti'>MULTIPLAYER</div>
  <div class='btn' id='btnTest'>PRACTICE</div>
</div>

<div id='game'>
  <video id='cam' autoplay playsinline muted></video>
  <canvas id='canvas'></canvas>
  <div id='flash'></div>
  <div id='score'><div id='scoreA'>0 K</div><span>VS</span><div id='scoreB'>0 D</div></div>
  <div id='cross'></div>
  <div id='back'>BACK</div>
  <div id='status'></div>
  <div id='aiStatus'>LOADING AI...</div>
  <div id='targetBtn'>NO TARGET</div>
  <div id='board'></div>
  <div id='feed'></div>
  <div id='msg'></div>
  <div id='hitInfo'></div>
  <div id='hpWrap'><span id='hpText'>500 HP</span><div id='hpBar'><div id='hpFill'></div></div></div>
  <div id='joy'><div id='stick'></div></div>
  <div id='weapon'><span id='wName'>PISTOL</span><small id='wDmg'></small></div>
  <div id='reload'>RELOAD</div>
  <div id='fire'>FIRE</div>
  <div id='zoom'>+</div>
  <div id='zoomLabel'>ZOOM</div>
</div>


<script>
// ---------- SETTINGS ----------
const WEAPONS = [
  { name: 'PISTOL', dmg: 10, delay: 400,  mag: 12, reload: 1200, f: 520 },
  { name: 'AK-47',  dmg: 20, delay: 150,  mag: 30, reload: 2000, f: 200 },
  { name: 'M416',   dmg: 15, delay: 110,  mag: 30, reload: 1900, f: 260 },
  { name: 'SCAR',   dmg: 15, delay: 120,  mag: 30, reload: 2000, f: 240 },
  { name: 'SNIPER', dmg: 80, delay: 1200, mag: 5,  reload: 2500, f: 140 }
];
const GUNS = {
  'PISTOL': { L: 120, w: 26, col: '#3a3f47', scope: 0 },
  'AK-47':  { L: 230, w: 30, col: '#5a3d26', scope: 0 },
  'M416':   { L: 235, w: 30, col: '#2f343b', scope: 1 },
  'SCAR':   { L: 230, w: 32, col: '#8a7a55', scope: 0 },
  'SNIPER': { L: 290, w: 28, col: '#2b3a2f', scope: 2 }
};
const MAX_HP = 500;
const MIN_PLAYERS = 2, MAX_PLAYERS = 10;
const MODEL_BASE = 'lite_mobilenet_v2';
const MIN_SCORE = 0.5;
const CROSS_TOL = 14;
const GRACE = 700;
const HOLD_MS = 500, PHONE_HOLD_MS = 1500;
const HEAD_RATIO = 0.2, HEAD_MULT = 1.5;
const MIN_PHONE_SCORE = 0.15;
const PHONE_RATIO_MIN = 1.1, PHONE_RATIO_MAX = 3.0;

const menu = document.getElementById('menu');
const gameEl = document.getElementById('game');
const cam = document.getElementById('cam');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const cross = document.getElementById('cross');
const msg = document.getElementById('msg');
const hitInfo = document.getElementById('hitInfo');
const aiStatus = document.getElementById('aiStatus');
const statusEl = document.getElementById('status');
const flashEl = document.getElementById('flash');
const targetBtn = document.getElementById('targetBtn');
const board = document.getElementById('board');
const feed = document.getElementById('feed');

let running = false, online = false, dead = false, reloading = false, needPhone = false;
let hp = MAX_HP, enemyHp = MAX_HP, scoreA = 0, scoreB = 0;
let zoomLevel = 1, weaponIdx = 0;
let ammo = WEAPONS.map(w => w.mag);
let stream = null, model = null, detecting = false;
let persons = [], phones = [], personsAt = 0, phonesAt = 0;
let target = null, lastTarget = null, lastLock = 0;
let tracers = [], lastShot = 0, firing = false;
let recoil = 0, flash = 0, gunDip = 0, muzzle = { x: 0, y: 0 };
let ws = null, myId = null, players = [], targetId = null, roomCode = '';
let reloadTimer = null, msgTimer = null, feedTimer = null;

// game box is always 16:9, centered
function resize() {
  const portrait = window.innerHeight > window.innerWidth;
  const aw = portrait ? window.innerHeight : window.innerWidth;
  const ah = portrait ? window.innerWidth : window.innerHeight;
  let w = aw, h = w * 9 / 16;
  if (h > ah) { h = ah; w = h * 16 / 9; }
  gameEl.style.width = w + 'px';
  gameEl.style.height = h + 'px';
  gameEl.style.transform = portrait ? 'translate(-50%, -50%) rotate(90deg)' : 'translate(-50%, -50%)';
  canvas.width = w; canvas.height = h;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();

function goLandscape() {
  try {
    const el = document.documentElement;
    const p = el.requestFullscreen ? el.requestFullscreen() : (el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null);
    Promise.resolve(p).then(() => {
      if (screen.orientation && screen.orientation.lock) return screen.orientation.lock('landscape');
    }).catch(() => {});
  } catch (e) {}
}
function leaveLandscape() {
  try {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
    if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
  } catch (e) {}
}

// ---------- SOUND ----------
let actx = null;
function initAudio() {
  try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); loadSamples(); } catch (e) {}
}
function beep(freq, dur, type, vol, slide) {
  if (!actx) return;
  const t = actx.currentTime;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type || 'square';
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol || 0.15, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(actx.destination);
  o.start(t); o.stop(t + dur);
}
// ---------- GUN SOUNDS (synthesized) ----------
// lp: brightness, body: thump pitch, tail: echo seconds
const SHOT = {
  'PISTOL': { vol: 0.8,  lp: 5200, body: 190, tail: 0.25 },
  'AK-47':  { vol: 1.0,  lp: 3600, body: 130, tail: 0.38 },
  'M416':   { vol: 0.85, lp: 5800, body: 165, tail: 0.28 },
  'SCAR':   { vol: 0.95, lp: 4400, body: 145, tail: 0.34 },
  'SNIPER': { vol: 1.3,  lp: 3000, body: 95,  tail: 1.3 }
};
let noiseBuf = null, master = null;
function noise(t, dur, vol, type, f0, f1) {
  const src = actx.createBufferSource(), fl = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = noiseBuf; fl.type = type;
  fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(fl); fl.connect(g); g.connect(master);
  src.start(t, Math.random()); src.stop(t + dur);
}
const samples = {};
let samplesAsked = false;
function loadSamples() {
  if (samplesAsked || !actx) return;
  samplesAsked = true;
  for (const name in SHOT) {
    fetch('/' + name.toLowerCase().replace('-', '') + '.mp3')
      .then(r => r.ok ? r.arrayBuffer() : Promise.reject())
      .then(b => actx.decodeAudioData(b, buf => { samples[name] = buf; }))
      .catch(() => {});
  }
}
function sfxShot(w) {
  if (!actx) return;
  if (samples[w.name]) {
    const src = actx.createBufferSource();
    src.buffer = samples[w.name]; src.connect(actx.destination); src.start();
    return;
  }
  if (!noiseBuf) {
    noiseBuf = actx.createBuffer(1, actx.sampleRate * 3, actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    master = actx.createDynamicsCompressor(); master.connect(actx.destination);
  }
  const p = SHOT[w.name], t = actx.currentTime, v = p.vol;
  noise(t, 0.025, v, 'highpass', 2500, 1500);                    // crack
  noise(t, 0.12, v, 'lowpass', p.lp, 350);                       // blast
  noise(t + 0.02, p.tail, v * 0.3, 'lowpass', 1400, 120);        // echo
  const o = actx.createOscillator(), g = actx.createGain();      // thump
  o.frequency.setValueAtTime(p.body, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.13);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.16);
  noise(t + 0.05, 0.03, v * 0.12, 'bandpass', 3200, 2600);       // bolt
  if (w.name === 'SNIPER') {
    noise(t + 0.55, 0.05, 0.35, 'bandpass', 1800, 1400);
    noise(t + 0.82, 0.06, 0.4, 'bandpass', 2600, 1900);
  }
}
function sfxHit() { beep(900, 0.08, 'square', 0.15); }
function sfxHead() { beep(1300, 0.12, 'square', 0.18); }
function sfxKill() { beep(600, 0.12, 'square', 0.18); setTimeout(() => beep(900, 0.18, 'square', 0.18), 120); }
function sfxHurt() { beep(160, 0.25, 'sawtooth', 0.25, -80); }
function sfxReload() { beep(300, 0.06, 'square', 0.12); setTimeout(() => beep(450, 0.06, 'square', 0.12), 250); }

// ---------- GUN IN HANDS ----------
function rr(x, y, w, h, r, c) {
  ctx.fillStyle = c;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  ctx.fill();
}
function P(pts, c) {
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function shade(y, h, a, b, c) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, a); g.addColorStop(0.35, b); g.addColorStop(1, c);
  return g;
}
function box(x, y, w, h, c) { P([x, y, x + w, y, x + w, y + h, x, y + h], c); }
function lines(x, y, n, gap, h) { for (let i = 0; i < n; i++) box(x + i * gap, y, 4, h, '#0b0c0e'); }
function arm(x, y, ex, ey) {
  ctx.lineCap = 'round'; ctx.strokeStyle = '#2f4f3a'; ctx.lineWidth = 50;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
}
function hand(x, y) {
  ctx.fillStyle = '#20252b'; ctx.beginPath(); ctx.ellipse(x, y, 23, 19, 0.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#d49a75';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(x - 17 + i * 11, y - 6, 5.5, 11, 0.25, 0, 7); ctx.fill(); }
}
function scopeTube(x, y, len) {
  box(x + 15, y + 8, 10, 14, '#111'); box(x + len - 28, y + 8, 10, 14, '#111');
  box(x, y - 8, len, 18, shade(y - 8, 18, '#111', '#6b7280', '#0b0d10'));
  box(x - 22, y - 13, 26, 28, shade(y - 13, 28, '#111', '#4b5563', '#050608'));
  box(x + len - 4, y - 11, 22, 24, '#15181c'); box(x + len * 0.45, y - 17, 14, 10, '#222');
}
const GUN_ART = {
  'PISTOL': () => {
    const m = shade(-22, 26, '#777e88', '#3a3f47', '#181b20');
    P([-8, 0, 30, 0, 50, 70, 12, 76], '#1d2025'); lines(20, 22, 3, 7, 34);
    P([-30, 4, -6, 4, -2, 28, -26, 26], '#15171a');
    box(-100, -22, 138, 24, m); box(-96, 2, 100, 9, '#202329'); lines(10, -19, 4, 7, 17);
    box(-96, -28, 6, 7, '#0b0c0e'); box(26, -29, 9, 8, '#0b0c0e'); box(-108, -18, 9, 13, '#0b0c0e');
    return { muzzle: [-110, -12], front: [20, 55] };
  },
  'AK-47': () => {
    const wood = shade(-20, 40, '#c8773a', '#8a4a20', '#4a230d');
    const steel = shade(-20, 30, '#6b7078', '#2c3036', '#121418');
    box(-215, -10, 120, 9, steel); box(-175, -23, 80, 9, steel);
    P([-205, -10, -198, -34, -190, -34, -188, -10], '#17191d'); box(-230, -12, 18, 13, '#0e1013');
    P([-135, -14, -48, -16, -48, 14, -128, 10], wood); box(-118, -25, 68, 11, wood);
    P([-52, 12, -18, 12, -32, 52, -62, 92, -94, 76, -66, 46, -54, 26], steel);
    P([4, 12, 28, 12, 44, 58, 20, 66], wood);
    P([50, -14, 154, 2, 154, 48, 138, 50, 92, 20, 50, 14], wood);
    box(-52, -18, 106, 32, steel); P([-44, -18, -34, -28, 46, -28, 54, -18], steel);
    box(-56, -32, 14, 14, '#17191d'); box(-10, -8, 40, 4, '#0b0c0e');
    return { muzzle: [-232, -6], front: [-102, 14] };
  },
  'M416': () => {
    const m = shade(-22, 36, '#5b626d', '#2b3038', '#101216');
    box(-228, -9, 90, 8, m); box(-236, -12, 20, 14, '#0e1013');
    box(-156, -20, 104, 32, m); lines(-146, -12, 8, 12, 9); lines(-152, -25, 17, 11, 6);
    P([-46, 12, -14, 12, -20, 80, -50, 78], m);
    P([2, 12, 26, 12, 42, 62, 20, 68], '#1a1d22');
    box(54, -10, 70, 12, '#202329'); P([104, -16, 148, -12, 150, 44, 128, 42, 100, 6], m);
    box(-54, -20, 110, 34, m); box(-48, -26, 98, 7, '#15171a');
    scopeTube(-34, -44, 62);
    return { muzzle: [-238, -5], front: [-104, 18] };
  },
  'SCAR': () => {
    const tan = shade(-28, 44, '#d3bd8a', '#a58c5c', '#66532f');
    box(-218, -8, 80, 9, '#22252a'); box(-228, -11, 18, 14, '#0e1013');
    box(-146, -24, 200, 36, tan); lines(-134, -10, 6, 14, 8); lines(-140, -30, 17, 11, 7);
    P([-48, 12, -12, 12, -18, 76, -54, 72], '#3b3f45');
    P([4, 12, 28, 12, 44, 62, 22, 68], tan);
    P([54, -20, 96, -12, 150, -20, 154, 48, 130, 46, 100, 14, 54, 10], tan);
    box(-140, -34, 8, 10, '#111'); box(26, -38, 10, 14, '#111');
    return { muzzle: [-230, -4], front: [-100, 18] };
  },
  'SNIPER': () => {
    const od = shade(-16, 50, '#6f8560', '#3f5236', '#1e2a1b');
    const steel = shade(-12, 14, '#8a9099', '#363b42', '#14161a');
    box(-280, -8, 196, 11, steel); box(-298, -12, 24, 19, '#101215'); lines(-293, -9, 3, 7, 13);
    P([-130, -6, -40, -12, -40, 16, -124, 8], od);
    P([-42, 12, -14, 12, -16, 44, -40, 44], '#15171a');
    P([2, 12, 26, 14, 40, 60, 18, 66], od);
    P([24, 8, 66, -14, 168, -10, 170, 52, 146, 52, 96, 24], od);
    box(-48, -14, 106, 28, steel); box(36, 0, 24, 7, '#999'); box(56, -2, 11, 11, '#222');
    P([-118, 6, -150, 66, -142, 68, -108, 8], '#222');
    scopeTube(-62, -40, 108);
    return { muzzle: [-300, -3], front: [-96, 16] };
  }
};
function drawGun(W, H) {
  const art = GUN_ART[WEAPONS[weaponIdx].name];
  const s = H / 440;
  const ang = 0.55 + recoil * 0.06;
  const tx = W * 0.75 + recoil * 14 * s;
  const ty = H * 0.8 + recoil * 10 * s + gunDip * 170 * s;
  const c = Math.cos(ang), n = Math.sin(ang);
  ctx.save();
  ctx.translate(tx, ty); ctx.rotate(ang); ctx.scale(s, s);
  arm(34, 55, 170, 130);
  const a = art();
  arm(a.front[0], a.front[1] + 14, a.front[0] - 10, 260);
  hand(a.front[0], a.front[1]);
  hand(24, 36);
  const [mx, my] = a.muzzle;
  if (flash > 0) {
    P([mx - 55, my, mx - 18, my - 9, mx - 24, my - 30, mx - 4, my - 8, mx, my, mx - 4, my + 8, mx - 24, my + 30, mx - 18, my + 9], '#ffb52e');
    ctx.fillStyle = '#fff6c9'; ctx.beginPath(); ctx.arc(mx - 9, my, 10, 0, 7); ctx.fill();
  }
  ctx.restore();
  muzzle.x = tx + s * (mx * c - my * n);
  muzzle.y = ty + s * (mx * n + my * c);
}

// ---------- AI MODEL ----------
async function loadModel() {
  if (model) { aiStatus.textContent = 'AI READY'; aiStatus.style.color = '#3dff6b'; return; }
  try {
    await tf.ready();
    model = await cocoSsd.load({ base: MODEL_BASE });
    aiStatus.textContent = 'AI READY';
    aiStatus.style.color = '#3dff6b';
  } catch (e) {
    aiStatus.textContent = 'AI ERROR';
    aiStatus.style.color = '#ff3b3b';
  }
}

// ---------- CAMERA ----------
async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    cam.srcObject = stream;
  } catch (e) { alert('ক্যামেরা চালু হয়নি। অনুমতি দিন।'); }
}
function stopCamera() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }

// ---------- MULTIPLAYER ----------
function setStatus(t) { statusEl.textContent = t; }
function updateStatus() {
  if (!online) { setStatus('PRACTICE'); return; }
  const n = players.length;
  if (n < MIN_PLAYERS) setStatus('WAITING FOR PLAYERS (' + n + '/' + MIN_PLAYERS + ')');
  else setStatus('ROOM ' + roomCode + ' | ' + n + '/' + MAX_PLAYERS);
}
function connect(room, name) {
  const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
  setStatus('CONNECTING...');
  ws = new WebSocket(url);
  ws.onopen = () => ws.send(JSON.stringify({ t: 'join', room: room, name: name }));
  ws.onmessage = ev => { try { handleMsg(JSON.parse(ev.data)); } catch (e) {} };
  ws.onclose = () => { if (running && online) setStatus('DISCONNECTED'); };
  ws.onerror = () => setStatus('SERVER ERROR');
}
function enemies() { return players.filter(p => p.id !== myId); }
function refreshTargetBtn() {
  const t = enemies().find(p => p.id === targetId);
  targetBtn.textContent = t ? 'TARGET: ' + t.name : 'NO TARGET';
}
function pickTarget() {
  const en = enemies();
  const cur = en.find(p => p.id === targetId);
  if (!(cur && cur.hp > 0)) {
    const alive = en.find(p => p.hp > 0);
    targetId = alive ? alive.id : (en[0] ? en[0].id : null);
  }
  refreshTargetBtn();
}
function cycleTarget() {
  const en = enemies().filter(p => p.hp > 0);
  if (!en.length) return;
  const i = en.findIndex(p => p.id === targetId);
  targetId = en[(i + 1) % en.length].id;
  refreshTargetBtn();
}
targetBtn.addEventListener('touchstart', e => { e.preventDefault(); cycleTarget(); }, { passive: false });

function renderBoard() {
  board.textContent = '';
  if (!online) { board.style.display = 'none'; return; }
  board.style.display = 'block';
  const r = document.createElement('div');
  r.textContent = 'ROUND ' + ((players[0] && players[0].round) || 1) + '/5';
  board.appendChild(r);
  players.slice().sort((a, b) => b.wins - a.wins || b.score - a.score).forEach(p => {
    const d = document.createElement('div');
    d.textContent = p.name + '  W' + p.wins + '  ' + p.score + '/' + p.deaths + '  ' + Math.max(0, p.hp) + 'hp';
    if (p.id === myId) d.className = 'me';
    board.appendChild(d);
  });
}
function showFeed(text) {
  feed.textContent = text;
  clearTimeout(feedTimer);
  feedTimer = setTimeout(() => { feed.textContent = ''; }, 2500);
}
function handleMsg(m) {
  if (m.t === 'joined') {
    myId = m.id;
  } else if (m.t === 'error') {
    alert(m.msg);
    endGame();
  } else if (m.t === 'state') {
    players = m.players;
    const me = players.find(p => p.id === myId);
    if (me) {
      hp = me.hp; scoreA = me.score; scoreB = me.deaths;
      if (me.hp <= 0) dead = true;
      else if (dead) { dead = false; }
    }
    pickTarget();
    renderBoard();
    updateStatus();
    updateHud();
  } else if (m.t === 'round') {
    const msg = m.final ? 'MATCH WINNER: ' + m.champ : 'ROUND ' + m.round + ' WINNER: ' + m.winner;
    flashMsg(msg, 3800);
    showFeed(msg);
  } else if (m.t === 'hit') {
    if (m.to === myId) {
      flashHurt(); sfxHurt();
      if (navigator.vibrate) navigator.vibrate(120);
      if (m.kill) { dead = true; flashMsg('YOU DIED', 3000); }
    }
    if (m.kill) {
      showFeed(m.fromName + ' killed ' + m.toName);
      if (m.from === myId) { sfxKill(); flashMsg('KILL!', 1200); }
    }
  }
}

// ---------- GAME START / END ----------
function startGame(isOnline, room, name) {
  initAudio();
  goLandscape();
  document.body.classList.add('playing');
  menu.style.display = 'none';
  gameEl.style.display = 'block';
  resize();
  online = !!isOnline;
  needPhone = false;
  roomCode = room || '';
  hp = MAX_HP; enemyHp = MAX_HP; scoreA = 0; scoreB = 0;
  zoomLevel = 1; weaponIdx = 0; dead = false; reloading = false; lastShot = 0;
  recoil = 0; flash = 0; gunDip = 0;
  ammo = WEAPONS.map(w => w.mag);
  myId = null; players = []; targetId = null;
  cam.style.transform = 'scale(1)';
  tracers = []; persons = []; phones = []; personsAt = 0; phonesAt = 0;
  target = null; lastTarget = null;
  msg.style.display = 'none';
  feed.textContent = '';
  targetBtn.style.display = online ? 'block' : 'none';
  refreshTargetBtn();
  renderBoard();
  updateStatus();
  updateWeaponUI(); updateHud();
  startCamera(); loadModel();
  if (online) connect(room, name);
  running = true;
  requestAnimationFrame(loop);
  detectLoop();
}
function endGame() {
  running = false;
  clearTimeout(reloadTimer);
  if (ws) { ws.onclose = null; ws.close(); ws = null; }
  online = false;
  stopCamera();
  leaveLandscape();
  document.body.classList.remove('playing');
  gameEl.style.display = 'none';
  menu.style.display = 'flex';
}
document.getElementById('btnMulti').onclick = () => {
  if (location.protocol === 'file:') { alert('সার্ভারের লিংক থেকে গেম খুলুন, ফাইল হিসেবে নয়।'); return; }
  const room = prompt('Room code লিখুন (সবাই একই code দেবেন):', 'ROOM1');
  if (!room) return;
  const name = prompt('আপনার নাম:', 'Player') || 'Player';
  startGame(true, room.trim().toUpperCase().slice(0, 12), name);
};
document.getElementById('btnTest').onclick = () => startGame(false);
document.getElementById('back').onclick = endGame;

// ---------- HUD ----------
function updateHud() {
  document.getElementById('scoreA').textContent = scoreA + ' K';
  document.getElementById('scoreB').textContent = scoreB + ' D';
  document.getElementById('hpText').textContent = Math.max(0, hp) + ' HP';
  const pct = Math.max(0, hp) / MAX_HP * 100;
  const fill = document.getElementById('hpFill');
  fill.style.width = pct + '%';
  fill.style.background = pct > 50 ? '#3dff6b' : (pct > 25 ? '#ffc933' : '#ff3b3b');
}
function updateWeaponUI() {
  const w = WEAPONS[weaponIdx];
  document.getElementById('wName').textContent = w.name;
  document.getElementById('wDmg').textContent = w.dmg + ' dmg | ' + (reloading ? 'RELOADING' : ammo[weaponIdx] + '/' + w.mag);
}
function flashMsg(text, ms) {
  msg.textContent = text;
  msg.style.display = 'block';
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => { msg.style.display = 'none'; }, ms);
}
function flashHurt() {
  flashEl.style.opacity = 1;
  setTimeout(() => { flashEl.style.opacity = 0; }, 150);
}
function showHit(text) {
  hitInfo.textContent = text;
  hitInfo.style.opacity = 1;
  setTimeout(() => { hitInfo.style.opacity = 0; }, 400);
}

// ---------- WEAPON / RELOAD ----------
document.getElementById('weapon').addEventListener('touchstart', e => {
  e.preventDefault();
  clearTimeout(reloadTimer);
  reloading = false;
  weaponIdx = (weaponIdx + 1) % WEAPONS.length;
  updateWeaponUI();
}, { passive: false });

function startReload() {
  if (reloading || dead) return;
  const w = WEAPONS[weaponIdx];
  if (ammo[weaponIdx] >= w.mag) return;
  reloading = true;
  sfxReload();
  updateWeaponUI();
  const idx = weaponIdx;
  reloadTimer = setTimeout(() => {
    ammo[idx] = WEAPONS[idx].mag;
    reloading = false;
    updateWeaponUI();
  }, w.reload);
}
document.getElementById('reload').addEventListener('touchstart', e => { e.preventDefault(); startReload(); }, { passive: false });

// ---------- JOYSTICK ----------
const joy = document.getElementById('joy');
const stick = document.getElementById('stick');
let joyId = null;
function moveStick(t) {
  const r = joy.getBoundingClientRect();
  let dx = t.clientX - (r.left + r.width / 2);
  let dy = t.clientY - (r.top + r.height / 2);
  if (window.innerHeight > window.innerWidth) { const ox = dx; dx = dy; dy = -ox; }
  const max = 40, d = Math.hypot(dx, dy);
  if (d > max) { dx = dx / d * max; dy = dy / d * max; }
  stick.style.left = (40 + dx) + 'px';
  stick.style.top = (40 + dy) + 'px';
}
function resetStick() { stick.style.left = '40px'; stick.style.top = '40px'; joyId = null; }
joy.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; joyId = t.identifier; moveStick(t); }, { passive: false });
joy.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === joyId) moveStick(t); }, { passive: false });
joy.addEventListener('touchend', () => resetStick());

// ---------- ZOOM ----------
function currentScale() { return 1 + (zoomLevel - 1) * 0.5; }
document.getElementById('zoom').addEventListener('touchstart', e => {
  e.preventDefault();
  zoomLevel = zoomLevel >= 3 ? 1 : zoomLevel + 1;
  cam.style.transform = 'scale(' + currentScale() + ')';
}, { passive: false });

// ---------- DETECTION ----------
async function detectLoop() {
  while (running) {
    if (model && cam.videoWidth && !detecting) {
      detecting = true;
      try {
        const preds = await model.detect(cam, 20, 0.15);
        const now = performance.now();
        const np = preds.filter(p => p.class === 'person' && p.score >= MIN_SCORE);
        const nph = preds.filter(p => {
          if (p.class !== 'cell phone' || p.score < MIN_PHONE_SCORE) return false;
          const r = p.bbox[2] / p.bbox[3];
          return r >= PHONE_RATIO_MIN && r <= PHONE_RATIO_MAX;
        });
        persons = np; personsAt = now;
        if (nph.length) { phones = nph; phonesAt = now; } else if (now - phonesAt > PHONE_HOLD_MS) phones = [];
      } catch (e) {}
      detecting = false;
    }
    await new Promise(r => setTimeout(r, 40));
  }
}
function hasPhone(p) {
  const x = p.bbox[0], y = p.bbox[1], w = p.bbox[2], h = p.bbox[3];
  return phones.some(ph => {
    const px = ph.bbox[0] + ph.bbox[2] / 2;
    const py = ph.bbox[1] + ph.bbox[3] / 2;
    return px >= x - w * 0.4 && px <= x + w * 1.4 && py >= y - h * 0.2 && py <= y + h * 1.2;
  });
}
function checkPerson() {
  if (!cam.videoWidth || !persons.length) return null;
  if (needPhone && !phones.length) return null;
  const vw = cam.videoWidth, vh = cam.videoHeight;
  const total = Math.max(canvas.width / vw, canvas.height / vh) * currentScale();
  const tol = CROSS_TOL / total;
  const cx = vw / 2, cy = vh / 2;
  let best = null;
  for (const p of persons) {
    if (needPhone && !hasPhone(p)) continue;
    const x = p.bbox[0], y = p.bbox[1], w = p.bbox[2], h = p.bbox[3];
    if (cx >= x + w * 0.2 && cx <= x + w * 0.8 && cy >= y + h * 0.05 && cy <= y + h * 0.95) {
      if (!best || p.score > best.score) best = p;
    }
  }
  if (!best) return null;
  const head = cy < best.bbox[1] + best.bbox[3] * HEAD_RATIO;
  return { head: head };
}

// ---------- FIRE ----------
const fireBtn = document.getElementById('fire');
fireBtn.addEventListener('touchstart', e => { e.preventDefault(); initAudio(); firing = true; }, { passive: false });
fireBtn.addEventListener('touchend', () => { firing = false; });
fireBtn.addEventListener('touchcancel', () => { firing = false; });

function shoot(time) {
  if (dead || reloading) return;
  const w = WEAPONS[weaponIdx];
  if (time - lastShot < w.delay) return;
  if (ammo[weaponIdx] <= 0) { startReload(); return; }
  lastShot = time;
  ammo[weaponIdx] -= 1;
  tracers.push({ life: 6 });
  recoil = 1; flash = 3;
  sfxShot(w);
  updateWeaponUI();

  if (target) {
    const head = target.head;
    const dmg = Math.round(w.dmg * (head ? HEAD_MULT : 1));
    if (online) {
      if (targetId && players.length >= MIN_PLAYERS && ws && ws.readyState === 1) {
        showHit((head ? 'HEADSHOT ' : '') + '-' + dmg);
        if (head) sfxHead(); else sfxHit();
        ws.send(JSON.stringify({ t: 'hit', to: targetId, dmg: dmg, head: head }));
      }
    } else {
      showHit((head ? 'HEADSHOT ' : '') + '-' + dmg);
      if (head) sfxHead(); else sfxHit();
      enemyHp -= dmg;
      if (enemyHp <= 0) {
        scoreA += 1;
        enemyHp = MAX_HP;
        sfxKill();
        flashMsg('KILL!', 1200);
      }
      updateHud();
    }
  }
  if (ammo[weaponIdx] <= 0) startReload();
}

// ---------- MAIN LOOP ----------
function loop(time) {
  if (!running) return;
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const t = checkPerson();
  if (t) { lastLock = time; lastTarget = t; }
  target = t;
  cross.classList.toggle('locked', !!target);

  if (firing) shoot(time);

  recoil *= 0.82;
  if (flash > 0) flash--;
  gunDip += ((reloading ? 1 : 0) - gunDip) * 0.2;
  drawGun(W, H);

  if (tracers.length) {
    ctx.strokeStyle = target ? '#ff2a2a' : '#00e5ff';
    ctx.lineWidth = 4;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.moveTo(muzzle.x, muzzle.y);
    ctx.lineTo(W / 2, H / 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    tracers.forEach(x => x.life--);
    tracers = tracers.filter(x => x.life > 0);
  }
  requestAnimationFrame(loop);
}
</script>
</body>
</html>`;

// ---------- SERVER ----------
const SOUND_FILES = ['pistol.mp3', 'ak47.mp3', 'm416.mp3', 'scar.mp3', 'sniper.mp3'];
const MANIFEST = JSON.stringify({
  id: '/', name: 'Real Wars', short_name: 'Real Wars', start_url: '/', scope: '/',
  display: 'fullscreen', orientation: 'landscape',
  background_color: '#14181d', theme_color: '#14181d',
  icons: [192, 512].map(n => ({ src: '/icon-' + n + '.png', sizes: n + 'x' + n, type: 'image/png' }))
});
const server = http.createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/.well-known/assetlinks.json') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify([{"relation": ["delegate_permission/common.handle_all_urls"], "target": {"namespace": "android_app", "package_name": "com.onrender.real_war_srf_1.twa", "sha256_cert_fingerprints": ["F9:8B:A4:F8:2B:6D:90:F0:D9:C8:6A:88:3B:A2:06:86:59:65:C7:BD:08:5B:B1:7F:6C:0F:FD:52:92:D8:AA:90"]}}]));
  }
  if (path === '/manifest.json') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json' });
    return res.end(MANIFEST);
  }
  if (path === '/icon-192.png' || path === '/icon-512.png') {
    return require('fs').readFile(require('path').join(__dirname, path.slice(1)), (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': 'image/png' });
      res.end(err ? '' : data);
    });
  }
  const file = req.url.split('?')[0].slice(1);
  if (SOUND_FILES.includes(file)) {
    return require('fs').readFile(require('path').join(__dirname, file), (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': 'audio/mpeg' });
      res.end(err ? '' : data);
    });
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(HTML);
});

const wss = new WebSocketServer({ server });
const rooms = new Map();   // room code -> Map(id -> player)
let nextId = 1;

function send(ws, obj) { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); }
function broadcast(room, obj) { for (const p of room.values()) send(p.ws, obj); }
function pushState(room) {
  const players = [...room.values()].map(p => ({ id: p.id, name: p.name, hp: p.hp, score: p.score, deaths: p.deaths, wins: p.wins || 0, round: room.round || 1 }));
  broadcast(room, { t: 'state', players });
}

function revive(room) {
  for (const p of room.values()) { p.hp = MAX_HP; p.dead = false; }
}
function checkRound(room) {
  if (room.pause) return;
  const alive = [...room.values()].filter(p => !p.dead);
  if (alive.length === room.size || alive.length > 1) return;
  const winner = alive[0];
  if (room.size < MIN_PLAYERS) { revive(room); pushState(room); return; }
  if (winner) winner.wins = (winner.wins || 0) + 1;
  const round = room.round || 1;
  const final = round >= 5;
  const best = Math.max(...[...room.values()].map(p => p.wins || 0));
  const champ = [...room.values()].filter(p => (p.wins || 0) === best).map(p => p.name).join(' & ');
  room.pause = true;
  broadcast(room, { t: 'round', round, final, champ, winner: winner ? winner.name : '-' });
  pushState(room);
  setTimeout(() => {
    room.pause = false;
    room.round = final ? 1 : round + 1;
    if (final) for (const p of room.values()) { p.wins = 0; p.score = 0; p.deaths = 0; }
    revive(room);
    pushState(room);
  }, 4000);
}

// HP regen: 20 HP per second, 3s after last hit
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.pause) continue;
    let changed = false;
    for (const p of room.values()) {
      if (!p.dead && p.hp < MAX_HP && Date.now() - (p.hurtAt || 0) >= 3000) { p.hp = Math.min(MAX_HP, p.hp + 20); changed = true; }
    }
    if (changed) pushState(room);
  }
}, 1000);

wss.on('connection', ws => {
  const me = { id: nextId++, ws, name: 'Player', hp: MAX_HP, score: 0, deaths: 0, dead: false, code: null, lastHit: 0 };
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', raw => {
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }

    if (m.t === 'join') {
      if (me.code) return;
      const code = String(m.room || '').trim().toUpperCase().slice(0, 12);
      if (!code) return send(ws, { t: 'error', msg: 'Room code lagbe' });
      let room = rooms.get(code);
      if (!room) { room = new Map(); rooms.set(code, room); }
      if (room.size >= MAX_PLAYERS) return send(ws, { t: 'error', msg: 'Room full (max 10). Onno code din.' });
      me.name = String(m.name || 'Player').slice(0, 12);
      me.code = code;
      room.set(me.id, me);
      send(ws, { t: 'joined', id: me.id });
      pushState(room);
    }

    else if (m.t === 'hit') {
      const room = rooms.get(me.code);
      if (!room || me.dead || room.pause || room.size < MIN_PLAYERS) return;
      const now = Date.now();
      if (now - me.lastHit < 80) return;
      me.lastHit = now;
      const dmg = Math.min(Math.max(Number(m.dmg) || 0, 0), 400);
      const target = room.get(Number(m.to));
      if (!target || target.id === me.id || target.dead || !dmg) return;

      target.hp -= dmg;
      target.hurtAt = now;
      let kill = false;
      if (target.hp <= 0) {
        target.hp = 0;
        target.dead = true;
        target.deaths += 1;
        me.score += 1;
        kill = true;
      }
      broadcast(room, { t: 'hit', from: me.id, to: target.id, dmg, head: !!m.head, kill, fromName: me.name, toName: target.name });
      pushState(room);
      if (kill) checkRound(room);
    }
  });

  ws.on('close', () => {
    const room = rooms.get(me.code);
    if (!room) return;
    room.delete(me.id);
    if (room.size === 0) rooms.delete(me.code);
    else { pushState(room); checkRound(room); }
  });
});

setInterval(() => {
  wss.clients.forEach(ws => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 25000);

server.listen(PORT, () => console.log('Real Wars server running on port ' + PORT));
