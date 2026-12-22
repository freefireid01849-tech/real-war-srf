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
  #menu h1 { font-size: 44px; letter-spacing: 6px; color: #00e5ff; text-shadow: 0 0 20px #00e5ff; }
  #menu .sub { color: #ff9a2e; letter-spacing: 4px; margin-bottom: 24px; }
  .btn { width: 260px; padding: 14px; margin: 8px; border: 2px solid #00e5ff; border-radius: 10px; background: rgba(0,229,255,0.1); color: #fff; font-size: 18px; text-align: center; }
  .btn.primary { background: #00e5ff; color: #001018; font-weight: bold; box-shadow: 0 0 20px #00e5ff; }
  #rotate { position: fixed; inset: 0; z-index: 50; background: #05080f; display: none; align-items: center; justify-content: center; text-align: center; font-size: 22px; padding: 24px; color: #ffd400; }
  @media (orientation: portrait) { body.playing #rotate { display: flex; } }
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

<div id='rotate'>ফোন আড়াআড়ি (landscape) করে ধরুন</div>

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
const MIN_SCORE = 0.6;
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
  let w = window.innerWidth, h = w * 9 / 16;
  if (h > window.innerHeight) { h = window.innerHeight; w = h * 16 / 9; }
  gameEl.style.width = w + 'px';
  gameEl.style.height = h + 'px';
  canvas.width = w; canvas.height = h;
}
window.addEventListener('resize', resize);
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
  try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) {}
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
function sfxShot(w) { beep(w.f, 0.12, 'sawtooth', 0.18, -w.f * 0.7); }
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
function drawGun(W, H) {
  const g = GUNS[WEAPONS[weaponIdx].name];
  const s = H / 420;
  const L = g.L, w = g.w;
  const ang = -0.3 + recoil * 0.05;
  const tx = W * 0.62;
  const ty = H + 30 * s + recoil * 18 * s + gunDip * 110 * s;
  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(ang);
  ctx.scale(s, s);
  rr(w * 0.2, -L * 0.1, 46, 260, 18, '#2f4f3a');           // right sleeve
  rr(-w / 2, -L * 0.6, w, L * 0.6, 5, g.col);              // body
  rr(-w * 0.2, -L, w * 0.4, L * 0.42, 3, '#1b1e23');       // barrel
  rr(-w * 0.3, -L - 10, w * 0.6, 12, 2, '#0e1013');        // muzzle
  if (g.scope === 1) rr(-w * 0.25, -L * 0.75, w * 0.5, 14, 4, '#111');
  if (g.scope === 2) {
    rr(-w * 0.32, -L * 0.92, w * 0.64, L * 0.5, 8, '#15181c');
    rr(-w * 0.2, -L * 0.94, w * 0.4, 6, 3, '#4aa3ff');
  }
  ctx.save();
  ctx.translate(-w * 0.9, -L * 0.5);
  ctx.rotate(0.55);
  rr(-20, 10, 40, 300, 18, '#2f4f3a');                      // left sleeve
  ctx.restore();
  ctx.fillStyle = '#e0ac8a';
  ctx.beginPath(); ctx.ellipse(w * 0.55, -L * 0.1, 22, 28, 0, 0, 7); ctx.fill();          // right hand
  ctx.beginPath(); ctx.ellipse(-w * 0.9, -L * 0.5, 24, 20, 0.4, 0, 7); ctx.fill();         // left hand
  if (flash > 0) {
    ctx.fillStyle = '#ffd54a';
    ctx.beginPath(); ctx.arc(0, -L - 14, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -L - 14, 12, 0, 7); ctx.fill();
  }
  ctx.restore();
  muzzle.x = tx + s * (L + 12) * Math.sin(ang);
  muzzle.y = ty - s * (L + 12) * Math.cos(ang);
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
const server = http.createServer((req, res) => {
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
