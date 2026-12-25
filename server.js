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
<meta name='viewport' content='width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover'>
<title>Real Wars</title>
<script src='https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.20.0/dist/tf.min.js' defer></script>
<script src='https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js' defer></script>
<script src='https://cdn.jsdelivr.net/npm/@tensorflow-models/body-pix@2.2.1/dist/body-pix.min.umd.js' defer></script>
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
  #hpWrap { position: absolute; top: 92px; left: 50%; margin-left: -85px; width: 170px; text-align: center; font-size: 14px; }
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

<style>
  #splash { position: fixed; inset: 0; z-index: 100; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; background: #05080f; }
  #splash h1 { font-size: 44px; letter-spacing: 6px; color: #00e5ff; text-shadow: 0 0 20px #00e5ff; }
  #splash .track { width: 240px; height: 10px; border: 2px solid #00e5ff; border-radius: 6px; overflow: hidden; }
  #splash .fill { height: 100%; background: #00e5ff; transform-origin: left; animation: fill 5s linear forwards; }
  @keyframes fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  @media (orientation: portrait) {
    #splash { inset: auto; left: 50%; top: 50%; width: 100vh; height: 100vw; transform: translate(-50%, -50%) rotate(90deg); }
    #splash::before { content: ''; position: absolute; inset: -100vmax; background: #05080f; z-index: -1; }
  }
  /* main menu artwork, 16:9, with the buttons in its bottom corners */
  #menu { --mw: 100vw; --mh: 100vh; --bw: min(var(--mw), calc(var(--mh) * 1.7778)); background: #000; isolation: isolate; overflow: hidden; }
  @media (orientation: portrait) { #menu { --mw: 100vh; --mh: 100vw; } }
  #menu h1, #menu .sub { display: none; }
  #menu::before { content: ''; position: absolute; inset: -30px; z-index: -2; background: url('/menu-bg.jpg') center / cover; filter: blur(16px) brightness(0.4); }
  #menu::after { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none; background: url('/menu-bg.jpg') center / contain no-repeat; }
  #menu .btn { position: absolute; margin: 0; padding: 0; width: calc(var(--bw) * 0.17); height: calc(var(--bw) * 0.065); bottom: calc((var(--mh) - var(--bw) * 0.5625) / 2 + var(--bw) * 0.02); display: flex; align-items: center; justify-content: center; font: 800 calc(var(--bw) * 0.019) Arial, sans-serif; border: 2px solid #6dff1a; border-radius: 0; clip-path: polygon(10% 0, 100% 0, 100% 70%, 90% 100%, 0 100%, 0 30%); }
  #menu #btnMulti { left: calc((var(--mw) - var(--bw)) / 2 + var(--bw) * 0.015); background: linear-gradient(#8dff2a, #2f9e00); color: #071200; box-shadow: none; }
  #menu #btnTest { right: calc((var(--mw) - var(--bw)) / 2 + var(--bw) * 0.015); background: linear-gradient(#232b23, #080b08); color: #fff; }
  #lobby .side { border-color: #d9a86c !important; background: rgba(139,90,43,0.55) !important; }
  #lobby .side.red { border-color: #e0607a !important; background: rgba(128,0,0,0.6) !important; }
  /* no long-press menu, selection or picture-in-picture */
  * { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  video, canvas, img { pointer-events: none; }
  #game #fire { border: 4px solid #c8ced6; background: radial-gradient(circle at 50% 35%, #ff7a5c 0%, #c4210f 45%, #5c0a02 100%); box-shadow: 0 0 0 5px #2a2e35, 0 7px 0 5px #111, inset 0 5px 10px rgba(255,255,255,0.35), inset 0 -8px 14px rgba(0,0,0,0.6); }
  #game #fire.down { transform: translateY(5px) scale(0.94); box-shadow: 0 0 0 5px #2a2e35, 0 2px 0 5px #111, 0 0 26px 8px #ff8a3c, inset 0 6px 14px rgba(0,0,0,0.6); }
  #coverBtn { position: absolute; left: 316px; bottom: 24px; z-index: 3; width: 66px; height: 48px; display: flex; align-items: center; justify-content: center; font: bold 12px Arial, sans-serif; border: 2px solid #777; border-radius: 6px; background: rgba(0,0,0,0.65); }
  #coverBtn.down { background: #1f6fd0; border-color: #fff; }
</style>
<div id='splash'><h1>REAL WARS</h1><div class='track'><div class='fill'></div></div><div>LOADING...</div></div>

<div id='menu'>
  <style>
    #modes { position: absolute; display: flex; gap: calc(var(--bw) * 0.008); left: calc((var(--mw) - var(--bw)) / 2 + var(--bw) * 0.282); width: calc(var(--bw) * 0.436); height: calc(var(--bw) * 0.04); bottom: calc((var(--mh) - var(--bw) * 0.5625) / 2 + var(--bw) * 0.065); font: bold calc(var(--bw) * 0.012) Arial, sans-serif; }
    #modes div { flex: 1; display: flex; align-items: center; justify-content: center; border: 2px solid; border-radius: 5px; background: rgba(0,0,0,0.7); }
    #mRed { color: #e0607a; } #mBlue { color: #d9a86c; } #mPerson { color: #ddd; }
    #modes #mRed.on { background: #800000; color: #fff; } #modes #mBlue.on { background: #8b5a2b; color: #fff; } #modes #mPerson.on { background: #2e8b22; color: #fff; }
  </style>
  <div id='modes'><div id='mRed'></div><div id='mBlue'></div><div id='mPerson'></div></div>
  <h1>REAL WARS</h1>
  <div class='sub'>AR BATTLE</div>
  <div class='btn primary' id='btnMulti'>MULTIPLAYER</div>
  <div class='btn' id='btnTest'>PRACTICE</div>
</div>

<style>
  #game svg { fill: currentColor; }
  #joy, #zoomLabel { display: none; }
  #back { display: flex; align-items: center; justify-content: center; width: 108px; height: 31px; padding: 0; border: 0; font-weight: bold; background: #2b3038; clip-path: polygon(12% 0, 88% 0, 100% 50%, 88% 100%, 12% 100%, 0 50%); }
  #back::before { content: '‹'; font-size: 26px; line-height: 20px; margin-right: 10px; }
  #status { top: 47px; color: #ffd400; font-weight: bold; border-top: 1px solid #ffb000; border-bottom: 1px solid #ffb000; }
  #status::before { content: '⌖  '; }
  #score { font-size: 19px; }
  #score div { border: 0; padding: 4px 24px; clip-path: polygon(12% 0, 88% 0, 100% 50%, 88% 100%, 12% 100%, 0 50%); }
  #scoreA { background: #073a5c !important; color: #35d4ff; }
  #scoreB { background: #5c0b0b !important; color: #ff8a8a; }
  #hpWrap { top: 45px; width: 190px; margin-left: -95px; font-weight: bold; }
  #targetBtn { top: 90px; }
  #aiStatus { top: 8px; background: none; font-size: 14px; font-weight: bold; }
  #weapon { top: 40px; width: 148px; border: 2px solid #ffb000; border-radius: 4px; padding: 6px 6px 6px 40px; }
  #weapon > svg { position: absolute; left: 10px; top: 10px; width: 30px; color: #fff; }
  #cross, #cross.locked { border: 0; border-radius: 0; box-shadow: none; background: linear-gradient(currentColor, currentColor) 50% 0 / 2px 12px no-repeat, linear-gradient(currentColor, currentColor) 50% 100% / 2px 12px no-repeat, linear-gradient(currentColor, currentColor) 0 50% / 12px 2px no-repeat, linear-gradient(currentColor, currentColor) 100% 50% / 12px 2px no-repeat; width: 48px; height: 48px; margin: -24px 0 0 -24px; color: #fff; }
  #cross.locked { color: #ff2a2a; }
  #cross::after { width: 3px; height: 3px; margin: -1.5px 0 0 -1.5px; }
  #zoom { left: 38px; right: auto; bottom: 84px; width: 104px; height: 104px; flex-direction: column; border: 4px solid #0a8cff; background: rgba(0,0,0,0.6); box-shadow: 0 0 14px #0a8cff; font-size: 14px; font-weight: bold; }
  #zoom svg { width: 40px; height: 40px; }
  #fire { right: 14px; bottom: 46px; width: 104px; height: 104px; border: 5px solid #ffb000; background: rgba(0,0,0,0.55); box-shadow: 0 0 14px #ffb000; }
  #fire svg { width: 58px; height: 58px; }
  #reload { right: 134px; bottom: 44px; width: 58px; height: 58px; flex-direction: column; border: 3px solid #777; background: rgba(0,0,0,0.6); font-size: 9px; }
  #reload svg { width: 26px; height: 26px; }
  .item { position: absolute; bottom: 24px; width: 60px; height: 48px; z-index: 3; background: rgba(0,0,0,0.65); border: 2px solid #777; border-radius: 6px; font-weight: bold; }
  .item svg { position: absolute; left: 8px; top: 7px; width: 30px; height: 30px; }
  .item span { position: absolute; right: 6px; bottom: 3px; }
  #nade { left: 172px; color: #7fa63a; }
  #med { left: 240px; color: #e23b3b; }
  .item span { color: #fff; }
  #bar { position: absolute; left: 0; right: 0; bottom: 0; height: 16px; pointer-events: none; border-top: 3px solid #8a929c; background: linear-gradient(90deg, transparent 8%, #ffb000 8% 20%, transparent 20% 80%, #ffb000 80% 92%, transparent 92%) 0 0 / 100% 5px no-repeat, #15181d; }
</style>
<div id='game'>
  <style>
    #lobby { position: absolute; inset: 0; z-index: 40; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 10px; background: rgba(3,6,12,0.9); font-weight: bold; }
    #lobby .row { display: flex; align-items: center; gap: 14px; }
    #lobby .side { width: 250px; min-height: 140px; padding: 8px; border: 2px solid #35d4ff; border-radius: 8px; background: rgba(7,58,92,0.6); font-size: 14px; line-height: 24px; text-align: center; }
    #lobby .side.red { border-color: #ff5b5b; background: rgba(92,11,11,0.6); }
    #lobby .vs { font-size: 38px; color: #ffb000; }
    #startBtn { padding: 9px 36px; border-radius: 6px; background: #6dff1a; color: #071200; }
    #leaveBtn { position: absolute; top: 8px; left: 8px; padding: 6px 14px; border: 2px solid #fff; border-radius: 6px; }
  </style>
  <div id='lobby'><div id='leaveBtn'>BACK</div><div id='lobbyTitle'></div><div><span style='color:#d9a86c'>BROWN TEAM</span> &nbsp;/&nbsp; <span style='color:#e0607a'>MAROON TEAM</span></div><div class='row'><div class='side' id='sideA'></div><div class='vs'>VS</div><div class='side red' id='sideB'></div></div><div id='startBtn'></div></div>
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
  <div id='weapon'><svg viewBox='0 0 24 24'><path d='M1 4h22v6H11l-1 3H9l-2 8H1l3-11-3-1z'/></svg><span id='wName'>PISTOL</span><small id='wDmg'></small></div>
  <div id='reload'><svg viewBox='0 0 24 24'><path d='M12 4a8 8 0 017 4l2-2v7h-7l3-3a5 5 0 00-9-1H5a8 8 0 017-5zM3 11h7l-3 3a5 5 0 009 1h3a8 8 0 01-14 3l-2 2z'/></svg>RELOAD</div>
  <div id='fire'><svg viewBox='0 0 24 24'><path d='M4 4c5 0 8 2 10 5l-5 5C6 12 4 9 4 4zm6 11l5-5 6 6-5 5z'/></svg></div>
  <div id='zoom'><svg viewBox='0 0 24 24'><path d='M10 2a8 8 0 016 13l6 6-2 2-6-6A8 8 0 1110 2zm0 3a5 5 0 100 10 5 5 0 000-10z'/></svg>ZOOM</div>
  <div id='bar'></div>
  <div id='coverBtn'>COVER</div>

  <div id='nade' class='item'><svg viewBox='0 0 24 24'><path d='M9 2h8v3h-3v2a7.500 7.500 0 11-4 0V5H9z'/></svg><span id='nadeN'>2</span></div>
  <div id='med' class='item'><svg viewBox='0 0 24 24'><path d='M8 3h8v4h6v14H2V7h6zm2 2v2h4V5zm1 5v3H8v3h3v3h2v-3h3v-3h-3v-3z'/></svg><span id='medN'>1</span></div>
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
const MIN_SCORE = 0.4;
const CROSS_TOL = 14;
const GRACE = 700;
const HOLD_MS = 250, PHONE_HOLD_MS = 1500;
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
let nades = 2, meds = 1, bandStart = 0, nadeStart = 0;
function showItems() { document.getElementById('nadeN').textContent = nades; document.getElementById('medN').textContent = meds; }
const coverBtn = document.getElementById('coverBtn');
coverBtn.addEventListener('touchstart', e => { e.preventDefault(); covered = true; coverBtn.classList.add('down'); }, { passive: false });
for (const ev of ['touchend', 'touchcancel']) coverBtn.addEventListener(ev, () => { covered = false; coverBtn.classList.remove('down'); });
function useItem(kind) {
  if (dead) { bandStart = 0; nadeStart = 0; return; }
  if (bandStart || nadeStart) return;
  if (kind === 'nade') {
    if (nades < 1 || reloading) return;
    if (!target) return showHit('AIM AT PLAYER');
    const mine = nadeStart = performance.now(), aimedAt = targetId;
    firing = false;
    initAudio();
    setTimeout(() => {                                     // explosion
      if (nadeStart !== mine || dead) return;
      sfxShot(WEAPONS[WEAPONS.length - 1]);
      if (online) { if (aimedAt && ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'item', item: 'nade', to: aimedAt })); }
      else { nades -= 1; showItems(); showHit('GRENADE -100'); enemyHp -= 100; if (enemyHp <= 0) { scoreA += 1; enemyHp = MAX_HP; sfxKill(); updateHud(); } }
    }, 1100);
    setTimeout(() => { if (nadeStart === mine) nadeStart = 0; }, 1500);
  } else if (meds > 0 && !bandStart && !reloading) {
    if (online && hp >= MAX_HP) return showHit('HP FULL');
    const mine = bandStart = performance.now();
    firing = false;
    setTimeout(() => {
      if (bandStart !== mine) return;
      bandStart = 0;
      if (dead) return;
      if (!online) { meds -= 1; hp = Math.min(MAX_HP, hp + 150); updateHud(); showItems(); }
      else if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'item', item: 'med' }));
    }, 3000);
  }
  showItems();
}
for (const kind of ['nade', 'med']) document.getElementById(kind).addEventListener('touchstart', e => { e.preventDefault(); useItem(kind); }, { passive: false });
const feed = document.getElementById('feed');

let running = false, online = false, dead = false, reloading = false, needPhone = false;
let hp = MAX_HP, enemyHp = MAX_HP, scoreA = 0, scoreB = 0;
let zoomLevel = 1, weaponIdx = 0;
let ammo = WEAPONS.map(w => w.mag);
let stream = null, model = null, detecting = false;
let persons = [], phones = [], personsAt = 0, phonesAt = 0;
let target = null, lastTarget = null, lastLock = 0;
let tracers = [], lastShot = 0, firing = false;
let recoil = 0, flash = 0, gunDip = 0, reloadStart = 0, muzzle = { x: 0, y: 0 };
let ws = null, myId = null, players = [], targetId = null, roomCode = '';
let reloadTimer = null, msgTimer = null, feedTimer = null;

// game box is always 16:9, centered
function resize() {
  const portrait = window.innerHeight > window.innerWidth;
  const aw = portrait ? window.innerHeight : window.innerWidth;
  const ah = portrait ? window.innerWidth : window.innerHeight;
  const w = aw, h = ah;                                    // fill the whole screen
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
function hshade(x0, x1, a, b, c) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, a); g.addColorStop(0.35, b); g.addColorStop(1, c);
  return g;
}
// tapered part seen from behind: bottom y0 (half width w0) to top y1 (half width w1)
function taper(y0, w0, y1, w1, c) { P([-w0, y0, w0, y0, w1, y1, -w1, y1], c); }
function magazine(t) {
  if (t === 'AK-47') P([-24, -66, -54, -62, -82, -34, -98, 6, -68, 18, -50, -20, -24, -40], '#1b1d21');
  else if (t === 'SNIPER') P([-24, -60, -52, -56, -58, -22, -28, -24], '#1b1d21');
  else P([-24, -68, -52, -64, -72, 4, -42, 10], t === 'SCAR' ? '#4a4d52' : '#17191d');
}
const GUN_VIEW = {
  'AK-47':  { dark: '#4a230d', mid: '#a85f2c', hi: '#d98b4a', metal: '#3a3f46', top: -195 },
  'M416':   { dark: '#0d0f12', mid: '#2b3038', hi: '#5b626d', metal: '#2b3038', top: -195, scope: 1 },
  'SCAR':   { dark: '#66532f', mid: '#a58c5c', hi: '#d3bd8a', metal: '#3a3f46', top: -190 },
  'SNIPER': { dark: '#1e2a1b', mid: '#3f5236', hi: '#6f8560', metal: '#30353c', top: -212, scope: 2 }
};
function rifle(name) {
  const v = GUN_VIEW[name];
  const wood = hshade(-40, 40, v.hi, v.mid, v.dark);
  const steel = hshade(-26, 26, '#6b7280', v.metal, '#0e1013');
  taper(-145, 7, v.top, 4, steel);                          // barrel
  box(-7, v.top - 10, 14, 12, '#0e1013');                   // muzzle
  taper(-92, 22, -148, 13, wood);                           // handguard
  taper(-30, 34, -96, 24, steel);                           // receiver
  taper(70, 56, -30, 32, wood);                             // stock
  taper(-30, 9, -146, 4, '#15171a');                        // top rail
  if (v.scope) {
    const r = v.scope === 2 ? 27 : 20;
    box(-8, -82, 16, 30, '#111');
    ctx.fillStyle = hshade(-r, r, '#6b7280', '#23272e', '#050608');
    ctx.beginPath(); ctx.arc(0, -86, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#1d4e7a'; ctx.beginPath(); ctx.arc(0, -86, r - 7, 0, 7); ctx.fill();
  } else {
    box(-3, v.top - 24, 6, 18, '#111');                     // front sight
    box(-15, -94, 9, 14, '#111'); box(6, -94, 9, 14, '#111'); // rear sight
  }
  return { muzzle: v.top - 12, grip: [36, 8], fore: [-27, -130] };
}
function pistol() {
  const steel = hshade(-28, 28, '#8a919b', '#3a3f47', '#121418');
  taper(30, 30, -40, 26, '#1d2025');                        // grip
  taper(-40, 29, -128, 15, steel);                          // slide
  box(-4, -140, 8, 13, '#0e1013');
  box(-19, -52, 10, 14, '#111'); box(9, -52, 10, 14, '#111');
  return { muzzle: -140, grip: [26, 10], fore: [-24, 22] };
}
function mix(a, b, t) { return a + (b - a) * Math.max(0, Math.min(1, t)); }
// photo guns: gun-<name>.png, else gun.png for rifles, else the drawn gun
const PICS = {};
for (const f of ['gun', 'gun-pistol', 'gun-ak47', 'gun-m416', 'gun-scar', 'gun-sniper', 'sight']) {
  const im = new Image();
  im.onload = () => { PICS[f] = im; };
  im.src = '/' + f + '.png';
}
// k: size (share of screen height), mx/my: muzzle inside the picture, x/y: muzzle on screen (in screen heights from centre / top)
const LAYOUT = {
  'gun':        { w: 798,  h: 441, mx: 355, my: 100, k: 0.64, x: 0.24,  y: 0.58 },
  'gun-ak47':   { w: 1688, h: 932, mx: 780, my: 190, k: 0.78, x: 0.12,  y: 0.54 },
  'gun-pistol': { w: 1688, h: 932, mx: 950, my: 250, k: 0.75, x: 0.02,  y: 0.56 },
  'gun-sniper': { w: 1688, h: 932, mx: 790, my: 310, k: 0.80, x: 0.12,  y: 0.55 }
};
const scaled = {};
function sized(key, w, h) {
  w = Math.round(w); h = Math.round(h);
  let c = scaled[key];
  if (!c || c.width !== w || c.height !== h) {
    c = scaled[key] = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(PICS[key], 0, 0, w, h);
  }
  return c;
}
function flashAt(x, y, r) {
  ctx.fillStyle = '#ffb52e'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff6c9'; ctx.beginPath(); ctx.arc(x, y, r / 2, 0, 7); ctx.fill();
}
function reloadMag(x, y, H, withHand) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(H / 440, H / 440); ctx.rotate(0.3);
  if (withHand) { arm(-10, 70, -110, 250); }
  P([-20, -48, 20, -48, 30, 46, -10, 54], '#2b2f36');
  box(-17, -56, 34, 9, '#d9a43a');
  for (let i = 0; i < 4; i++) box(-10 + i * 2, -34 + i * 19, 22, 4, '#111');
  if (withHand) hand(2, 50);
  ctx.restore();
}
// outline of the supporting hand inside each picture, and its finger tips
const HANDS = {
  'gun-ak47':   { tip: [790, 300], poly: [0,932, 0,700, 300,700, 500,560, 620,480, 700,320, 790,245, 830,290, 835,340, 880,440, 910,520, 955,580, 950,700, 935,740, 860,800, 800,880, 720,932] },
  'gun-sniper': { tip: [860, 480], poly: [320,932, 500,800, 640,730, 750,630, 775,540, 845,455, 895,470, 900,520, 925,570, 960,640, 990,720, 998,800, 995,932] },
  'gun-pistol': { tip: [850, 540], poly: [300,932, 520,760, 660,620, 750,500, 860,510, 890,560, 940,660, 985,740, 1000,820, 985,932] },
  'gun':        { tip: [360, 135], poly: [0,441, 0,300, 120,280, 220,240, 260,180, 320,120, 375,130, 382,180, 415,265, 418,330, 390,390, 345,441] }
};
const layers = {};
function splitHand(key, w, h) {
  const full = sized(key, w, h);
  let c = layers[key];
  if (c && c.full === full) return c;
  const L = LAYOUT[key], sw = key === 'gun' ? L.w : 1688, sh = key === 'gun' ? L.h : 932;
  const part = keepHand => {
    const out = document.createElement('canvas'); out.width = full.width; out.height = full.height;
    const g = out.getContext('2d');
    g.drawImage(full, 0, 0);
    g.globalCompositeOperation = keepHand ? 'destination-in' : 'destination-out';
    g.beginPath();
    const q = HANDS[key].poly;
    for (let i = 0; i < q.length; i += 2) g.lineTo(q[i] / sw * out.width, q[i + 1] / sh * out.height);
    g.fill();
    return out;
  };
  return (c = layers[key] = { full: full, gun: part(false), hand: part(true) });
}
// magazine: curved for the AK, straight for the others, with a round showing on top
function magazineShape(x, y, H, key, angle) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(H / 440, H / 440); ctx.rotate(angle);
  const small = key === 'gun-pistol', w = small ? 11 : 19, len = small ? 82 : 108;
  const bend = key === 'gun-ak47' ? -34 : 0;
  const g = ctx.createLinearGradient(-w, 0, w, 0);
  g.addColorStop(0, '#15171b'); g.addColorStop(0.35, '#565d68'); g.addColorStop(0.55, '#2b2f36'); g.addColorStop(1, '#0c0d10');
  ctx.fillStyle = g; ctx.strokeStyle = '#050506'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-w, -len / 2); ctx.lineTo(w, -len / 2);
  ctx.quadraticCurveTo(w + bend * 0.2, 0, w + bend, len / 2); ctx.lineTo(bend - w, len / 2 + 5);
  ctx.quadraticCurveTo(-w + bend * 0.2, 0, -w, -len / 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
  for (const k of [-0.45, 0, 0.45]) { ctx.beginPath(); ctx.moveTo(w * k, -len / 2 + 14); ctx.quadraticCurveTo(w * k + bend * 0.2, 0, w * k + bend * 0.85, len / 2 - 8); ctx.stroke(); }
  ctx.fillStyle = '#c99a3a'; ctx.fillRect(-w * 0.55, -len / 2 - 6, w * 1.1, 7);
  ctx.fillStyle = '#b8642f'; ctx.beginPath(); ctx.arc(w * 0.55, -len / 2 - 2.5, 3.5, 0, 7); ctx.fill();
  ctx.restore();
}
// metal click for the reload steps
function mech(vol, freq) {
  if (!actx) return;
  if (!noiseBuf) {
    noiseBuf = actx.createBuffer(1, actx.sampleRate * 3, actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    master = actx.createDynamicsCompressor(); master.connect(actx.destination);
  }
  noise(actx.currentTime, 0.04, vol, 'bandpass', freq, freq * 0.7);
  noise(actx.currentTime + 0.06, 0.03, vol * 0.7, 'bandpass', freq * 1.4, freq);
}
// hand positions during a reload: [time, x, y] in screen heights from its resting place
const MOVES = [[0, 0, 0], [0.14, -0.07, 0.06], [0.22, -0.07, 0.06], [0.33, -0.13, 0.13], [0.47, -0.26, 0.32],
  [0.6, -0.11, 0.13], [0.69, -0.06, 0.04], [0.74, -0.07, 0.07], [0.77, -0.05, 0.03], [0.84, 0.07, -0.02], [0.89, 0.12, 0.04], [1, 0, 0]];
let lastP = 0;
function drawPhotoGun(key, W, H, p) {
  const L = LAYOUT[key] || LAYOUT.gun;
  const s = H * L.k / (key === 'gun' ? L.h : 932);
  const extra = key === 'gun-pistol' ? 0 : Math.max(0, W - H * 16 / 9) / 2;
  const mx = W / 2 + L.x * H + extra + recoil * 0.012 * H;
  const my = H * L.y + recoil * 0.028 * H;
  const left = mx - L.mx * s, top = my - L.my * s;
  muzzle.x = mx; muzzle.y = my;
  if (p === 0) {
    lastP = 0;
    ctx.drawImage(sized(key, L.w * s, L.h * s), left, top);
    if (flash > 0) flashAt(mx, my, H * 0.04);
    return;
  }
  const crossed = t => lastP < t && p >= t;
  if (crossed(0.2)) mech(0.5, 2600);                       // release catch
  if (crossed(0.69)) mech(0.9, 1500);                      // magazine seats
  if (crossed(0.84)) mech(0.8, 2000);                      // bolt back
  if (crossed(0.92)) mech(1, 1300);                        // bolt forward
  lastP = p;
  const ease = t => t * t * (3 - 2 * t);
  const step = (a, b) => ease(Math.max(0, Math.min(1, (p - a) / (b - a))));
  let i = 1; while (i < MOVES.length - 1 && p > MOVES[i][0]) i++;
  const A = MOVES[i - 1], B = MOVES[i], t = step(A[0], B[0]);
  const hx = (A[1] + (B[1] - A[1]) * t) * H, hy = (A[2] + (B[2] - A[2]) * t) * H;
  const tilt = Math.min(step(0, 0.14), 1 - step(0.9, 1));  // gun rolls toward the loading hand
  const bump = Math.sin(Math.PI * step(0.69, 0.76)) * 0.025 + Math.sin(Math.PI * step(0.84, 0.94)) * 0.02;
  const parts = splitHand(key, L.w * s, L.h * s), tip = HANDS[key].tip;
  const px = mx + 0.25 * H, py = my + 0.3 * H;             // tilt around the grip
  ctx.save();
  ctx.translate(px, py - (0.03 * tilt + bump) * H); ctx.rotate(-0.2 * tilt); ctx.translate(-px, -py);
  ctx.drawImage(parts.gun, left, top);
  ctx.restore();
  const tx = left + tip[0] * s + hx - 0.01 * H, ty = top + tip[1] * s + hy - 0.05 * H;
  if (p >= 0.33 && p < 0.6) {                              // empty magazine falls away
    const f = Math.max(0, Math.min(1, (p - 0.33) / 0.2));
    magazineShape(mx - (0.1 + 0.1 * f) * H, my + (0.2 + 0.9 * f * f) * H, H, key, 0.35 - 1.6 * f);
  }
  if (p >= 0.2 && p < 0.33) magazineShape(tx, ty, H, key, 0.3 - step(0.2, 0.33) * 0.5);
  if (p >= 0.5 && p < 0.72) magazineShape(tx, ty, H, key, -0.25 + step(0.6, 0.7) * 0.6);
  ctx.drawImage(parts.hand, left + hx, top + hy);
}
// bandage: the right hand wraps the left forearm for 3 seconds
function drawBandage(W, H, p) {
  const u = H / 440;
  ctx.save();
  ctx.translate(W / 2, H); ctx.scale(u, u);
  arm(-250, 40, 40, -110);
  hand(62, -122);
  const turns = Math.floor(p * 9);
  ctx.lineCap = 'butt'; ctx.strokeStyle = '#f2efe6'; ctx.lineWidth = 17;
  for (let i = 0; i < turns; i++) {
    const x = -130 + i * 16, y = 40 - (x + 250) * 0.517;
    ctx.beginPath(); ctx.moveTo(x - 14, y - 25); ctx.lineTo(x + 14, y + 25); ctx.stroke();
  }
  const x = -130 + p * 140, y = 40 - (x + 250) * 0.517, ang = p * Math.PI * 14;
  const hx = x + Math.sin(ang) * 30, hy = y + Math.cos(ang) * 46;
  ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(hx, hy); ctx.stroke();
  arm(hx + 20, hy + 14, 250, 90);
  hand(hx, hy);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx - 8, hy - 6, 17, 0, 7); ctx.fill();
  ctx.fillStyle = '#d33'; ctx.fillRect(hx - 11, hy - 13, 6, 14); ctx.fillRect(hx - 15, hy - 9, 14, 6);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 18px Arial'; ctx.textAlign = 'center';
  ctx.fillText('BANDAGING... ' + Math.ceil(3 - p * 3), 0, -255);
  ctx.restore();
}
// red dot sight: the dot sits exactly on the centre of the screen
function drawSight(W, H) {
  const s = H / 941;
  const y = H / 2 - 456 * s + recoil * 0.02 * H;
  ctx.drawImage(sized('sight', 1672 * s, 941 * s), W / 2 - 836 * s, y);
  muzzle.x = W / 2; muzzle.y = H * 0.7;
  if (flash > 0) flashAt(W / 2, H * 0.66, H * 0.025);
}
function grenade(x, y, r) {
  ctx.fillStyle = '#4f6b2a'; ctx.beginPath(); ctx.ellipse(x, y, r * 0.8, r, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#25330f'; ctx.lineWidth = r * 0.08;
  for (const k of [-0.4, 0, 0.4]) { ctx.beginPath(); ctx.moveTo(x - r * 0.75, y + r * k); ctx.lineTo(x + r * 0.75, y + r * k); ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.32, r, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#9aa0a8'; ctx.fillRect(x - r * 0.3, y - r * 1.3, r * 0.6, r * 0.38); ctx.fillRect(x + r * 0.2, y - r * 1.3, r * 0.65, r * 0.16);
}
// gun goes down, a hand brings the grenade and throws it, it explodes, the gun comes back
function drawGun(W, H) {
  if (!nadeStart) return drawWeapon(W, H);
  const p = Math.min(1, (performance.now() - nadeStart) / 1500);
  cross.style.opacity = 1;
  if (p < 0.15 || p > 0.85) {
    const k = p < 0.15 ? p / 0.15 : (1 - p) / 0.15;
    ctx.save(); ctx.translate(0, H * 0.7 * k); drawWeapon(W, H); ctx.restore();
    return;
  }
  const u = H / 440;
  ctx.save(); ctx.translate(W / 2, H); ctx.scale(u, u);
  if (p < 0.6) {                                           // raise and pull back
    const up = Math.min(1, (p - 0.15) / 0.2), back = Math.max(0, (p - 0.4) / 0.2);
    const x = 90 + 70 * back, y = 60 - 180 * up + 50 * back;
    arm(x + 14, y + 26, 250, 90);
    grenade(x, y - 22, 34);
    hand(x, y + 6);
  } else {                                                 // arm swings forward, grenade flies
    const t = Math.min(1, (p - 0.6) / 0.13), x = 160 - 110 * t, y = -70 - 70 * t + 260 * Math.max(0, p - 0.73) * 5;
    arm(x + 14, y + 26, 260, 90);
    hand(x, y);
    const f = Math.min(1, (p - 0.62) / 0.11);
    if (f > 0 && p < 0.73) grenade(x * (1 - f), y - (y + 220) * f - 60 * Math.sin(Math.PI * f), 34 - 24 * f);
  }
  ctx.restore();
  if (p >= 0.73) {                                         // explosion at the crosshair
    const e = (p - 0.73) / 0.12;
    ctx.globalAlpha = Math.max(0, 1 - e * 0.6);
    flashAt(W / 2, H / 2, H * (0.06 + 0.2 * e));
    ctx.globalAlpha = 1;
  }
}
function drawWeapon(W, H) {
  if (bandStart) { cross.style.opacity = 1; return drawBandage(W, H, Math.min(1, (performance.now() - bandStart) / 3000)); }
  const name = WEAPONS[weaponIdx].name;
  const w = WEAPONS[weaponIdx];
  const p = reloading ? Math.min(1, (performance.now() - reloadStart) / w.reload) : 0;
  const aiming = zoomLevel > 1 && !reloading && PICS.sight;
  cross.style.opacity = aiming && !target ? 0 : 1;
  if (aiming) return drawSight(W, H);
  const own = 'gun-' + name.toLowerCase().replace('-', '');
  const key = PICS[own] ? own : (name !== 'PISTOL' && PICS.gun ? 'gun' : null);
  if (key) return drawPhotoGun(key, W, H, p);
  const s = H / 440;
  const tx = W * 0.5;
  const ty = H - 72 * s + recoil * 16 * s;
  const small = name === 'PISTOL';
  const magPath = () => {
    if (small) P([-15, -6, 15, -6, 17, 58, -17, 58], '#2a2e35');
    else magazine(name);
  };
  const home = small ? [-4, 58] : [-66, -18];               // hand position holding the magazine
  ctx.save();
  ctx.translate(tx, ty); ctx.scale(s, s * 0.72);
  ctx.rotate(-0.12 * Math.sin(Math.PI * p));                // tilt while reloading
  const fore = small ? [-24, 22] : [-27, -130];
  let hx = fore[0], hy = fore[1], mag = null;               // mag: offset from the seated position
  if (p === 0) mag = [0, 0];
  else if (p < 0.2) { mag = [0, 0]; hx = mix(fore[0], home[0], p / 0.2); hy = mix(fore[1], home[1], p / 0.2); }
  else if (p < 0.45) {                                      // old magazine falls away
    const t = (p - 0.2) / 0.25;
    ctx.save(); ctx.translate(-50 * t, 260 * t * t); magPath(); ctx.restore();
    hx = mix(home[0], home[0] - 90, t); hy = mix(home[1], 180, t);
  } else if (p < 0.85) {                                    // new magazine comes up and goes in
    const t = (p - 0.45) / 0.35;
    mag = [mix(-90, 0, t), mix(190, 0, t)];
    hx = home[0] + mag[0]; hy = home[1] + mag[1];
  } else {
    const t = (p - 0.85) / 0.15;
    mag = [0, 0]; hx = mix(home[0], fore[0], t); hy = mix(home[1], fore[1], t);
  }
  const drawMag = () => { if (mag) { ctx.save(); ctx.translate(mag[0], mag[1]); magPath(); ctx.restore(); } };
  if (small) drawMag();
  const a = small ? pistol() : rifle(name);
  if (!small) drawMag();
  arm(a.grip[0] + 14, a.grip[1] + 16, a.grip[0] + 110, 190);
  hand(a.grip[0], a.grip[1]);
  arm(hx - 12, hy + 16, hx - 120, hy + 230);
  hand(hx, hy);
  if (flash > 0) {
    const y = a.muzzle;
    P([0, y - 55, 9, y - 18, 30, y - 24, 8, y - 4, 0, y, -8, y - 4, -30, y - 24, -9, y - 18], '#ffb52e');
    ctx.fillStyle = '#fff6c9'; ctx.beginPath(); ctx.arc(0, y - 9, 10, 0, 7); ctx.fill();
  }
  ctx.restore();
  muzzle.x = tx;
  muzzle.y = ty + s * 0.72 * a.muzzle;
}

// ---------- AI MODEL ----------
let modelJob = null;
function loadModel() {
  if (!modelJob) modelJob = (async () => {
    try {
      await tf.ready();
      model = await cocoSsd.load({ base: 'mobilenet_v2' });
      const test = document.createElement('canvas'); test.width = 480; test.height = 270;
      await model.detect(test);                            // first run warms the phone up
      const t0 = performance.now();
      await model.detect(test);
      if (performance.now() - t0 > 180) { model.dispose(); model = await cocoSsd.load({ base: MODEL_BASE }); }
      // body shape model: optional, the game still works with boxes if it fails
      const bp = window['body-pix'] || window.bodyPix;       // the library's global name has a hyphen
      if (bp) bp.load({ architecture: 'MobileNetV1', outputStride: 16, multiplier: 0.5, quantBytes: 2 })
        .then(m => { bodyModel = m; aiStatus.textContent = 'AI READY+'; }).catch(e => console.log('body model failed', e));
      aiStatus.textContent = 'AI READY';
      aiStatus.style.color = '#3dff6b';
    } catch (e) {
      modelJob = null;
      aiStatus.textContent = 'AI ERROR';
      aiStatus.style.color = '#ff3b3b';
    }
  })();
  return modelJob;
}

// ---------- CAMERA ----------
async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } }, audio: false });
    cam.srcObject = stream;
  } catch (e) { alert('Camera could not start. Please allow camera access.'); }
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
const lobby = document.getElementById('lobby');
document.addEventListener('contextmenu', e => e.preventDefault());
document.getElementById('cam').setAttribute('disablepictureinpicture', '');
// tap a side in the lobby to move to that team
['sideA', 'sideB'].forEach((id, team) => document.getElementById(id).addEventListener('touchstart', e => {
  e.preventDefault();
  if (!started && ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'team', team: team }));
}, { passive: false }));
let started = false, resultUntil = 0, resultTitle = '';
function renderLobby() {
  const result = performance.now() < resultUntil;
  lobby.style.display = online && (!started || result) ? 'flex' : 'none';
  document.getElementById('lobbyTitle').textContent = result ? resultTitle : 'ROOM: ' + roomCode + '  (' + players.length + '/10)';
  ['sideA', 'sideB'].forEach((id, team) => {
    const box = document.getElementById(id);
    box.textContent = '';
    if (!result && !players.some(p => p.id === myId && p.team === team)) {
      const hint = document.createElement('div');
      hint.textContent = 'TAP TO JOIN'; hint.style.opacity = '0.6';
      box.appendChild(hint);
    }
    players.filter(p => p.team === team).sort((a, b) => b.score - a.score).forEach(p => {
      const d = document.createElement('div');
      d.textContent = p.name + (p.id === myId ? ' (You)' : '') + (result || p.score || p.deaths ? '   K ' + p.score + '  D ' + p.deaths + '  W ' + p.wins : '');
      box.appendChild(d);
    });
  });
  const ready = players.some(p => p.team === 0) && players.some(p => p.team === 1);
  const btn = document.getElementById('startBtn');
  btn.style.display = result ? 'none' : 'block';
  btn.textContent = ready ? 'START' : 'Waiting for players...';
}
document.getElementById('startBtn').addEventListener('touchstart', e => { e.preventDefault(); initAudio(); if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'start' })); }, { passive: false });
document.getElementById('leaveBtn').addEventListener('touchstart', e => { e.preventDefault(); location.reload(); }, { passive: false });
function connect(room, name) {
  const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
  setStatus('CONNECTING...');
  ws = new WebSocket(url);
  ws.onopen = () => ws.send(JSON.stringify({ t: 'join', room: room, name: name }));
  ws.onmessage = ev => { try { handleMsg(JSON.parse(ev.data)); } catch (e) {} };
  ws.onclose = () => { if (running && online) setStatus('DISCONNECTED'); };
  ws.onerror = () => setStatus('SERVER ERROR');
}
function enemies() { const me = players.find(p => p.id === myId); return players.filter(p => p.id !== myId && (!me || p.team !== me.team)); }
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
    started = m.started;
    const me = players.find(p => p.id === myId);
    if (me) {
      hp = me.hp; scoreA = me.score; scoreB = me.deaths;
      nades = me.nades; meds = me.med; showItems();
      if (me.hp <= 0) dead = true;
      else if (dead) { dead = false; }
    }
    pickTarget();
    renderBoard();
    updateStatus();
    updateHud();
    renderLobby();
  } else if (m.t === 'round') {
    resultTitle = m.final ? 'MATCH WINNER: ' + m.champ : 'ROUND ' + m.round + ' WINNER: ' + m.winner;
    resultUntil = performance.now() + 3800;
    if (m.final) setTimeout(endGame, 3800);
    renderLobby();
    setTimeout(renderLobby, 3900);
    const msg = m.final ? 'MATCH WINNER: ' + m.champ : 'ROUND ' + m.round + ' WINNER: ' + m.winner;
    flashMsg(msg, 3800);
    showFeed(msg);
  } else if (m.t === 'hit') {
    if (m.to === myId) {
      flashHurt(); sfxHurt();
      if (navigator.vibrate) navigator.vibrate(120);
      if (m.kill) { dead = true; bandStart = 0; nadeStart = 0; flashMsg('YOU DIED', 3000); }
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
  coverBtn.style.display = online ? 'none' : 'flex';
  nades = 2; meds = 1; bandStart = 0; nadeStart = 0; showItems();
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
  started = false; resultUntil = 0; lobby.style.display = 'none';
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
  if (location.protocol === 'file:') { alert('Open the game from the server link, not as a file.'); return; }
  const room = prompt('Enter room code (everyone uses the same code):', 'ROOM1');
  if (!room) return;
  const name = prompt('Your name:', 'Player') || 'Player';
  startGame(true, room.trim().toUpperCase().slice(0, 12), name);
};
document.getElementById('btnTest').onclick = () => {
  const D = window.DeviceOrientationEvent;                  // iPhone asks permission for the motion sensor
  if (D && D.requestPermission) D.requestPermission().catch(() => {});
  foes = drone = null; onDrone = false; covered = false; hp = MAX_HP;
  startGame(false);
};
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
  if (reloading || dead || bandStart || nadeStart) return;
  const w = WEAPONS[weaponIdx];
  if (ammo[weaponIdx] >= w.mag) return;
  reloading = true;
  reloadStart = performance.now();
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
const small = document.createElement('canvas');
const modes = { red: false, blue: false, person: true };
try { Object.assign(modes, JSON.parse(localStorage.getItem('modes'))); } catch (e) {}
function showModes() {
  for (const [k, id, label] of [['red', 'mRed', 'MAROON TEAM'], ['blue', 'mBlue', 'BROWN TEAM'], ['person', 'mPerson', 'PERSON']]) {
    const el = document.getElementById(id);
    el.textContent = label + (modes[k] ? ' ON' : ' OFF');
    el.className = modes[k] ? 'on' : '';
  }
}
for (const [k, id] of [['red', 'mRed'], ['blue', 'mBlue'], ['person', 'mPerson']])
  document.getElementById(id).addEventListener('touchstart', e => { e.preventDefault(); modes[k] = !modes[k]; try { localStorage.setItem('modes', JSON.stringify(modes)); } catch (x) {} showModes(); }, { passive: false });
// look at the chest area of a person and see whether it is mostly red or blue
let slowRuns = 0, bodyModel = null, centrePart = null;   // part under the crosshair: -1 = not on a body, 0-1 face, null = unknown
// chest colour of a person: maroon (red switch) or brown / badami (blue switch)
function shirtColour(box, parts) {
  const x0 = Math.max(0, Math.round(box[0])), y0 = Math.max(0, Math.round(box[1]));
  const w = Math.min(small.width - x0, Math.round(box[2])), h = Math.min(small.height - y0, Math.round(box[3]));
  if (w < 6 || h < 6) return {};
  const d = small.getContext('2d').getImageData(x0, y0, w, h).data;
  const count = useParts => {
    let n = 0, red = 0, blue = 0;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      if (useParts) { const part = parts[(y0 + y) * small.width + x0 + x]; if (part !== 12 && part !== 13) continue; }
      else if (x < w * 0.3 || x > w * 0.7 || y < h * 0.22 || y > h * 0.52) continue;
      const i = (y * w + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
      const max = Math.max(r, g, b), diff = max - Math.min(r, g, b);
      n++;
      if (max < 35 || diff < max * 0.3) continue;
      const hue = (max === r ? (g - b) / diff : max === g ? 2 + (b - r) / diff : 4 + (r - g) / diff) * 60;
      if (hue > -30 && hue < 12 && diff > max * 0.45 && max < 190) red++;
      else if (hue >= 14 && hue < 42 && max < 200) blue++;
    }
    return { n: n, red: n > 0 && red / n > 0.25, blue: n > 0 && blue / n > 0.25 };
  };
  let c = parts ? count(true) : { n: 0 };
  if (c.n < 20) c = count(false);
  return { red: c.red, blue: c.blue };
}
// is the crosshair on the body itself, and on which part?
async function readParts(preds) {
  centrePart = null;
  const cx = small.width / 2, cy = small.height / 2;
  const near = preds.some(p => p.class === 'person' && p.score >= MIN_SCORE && cx >= p.bbox[0] && cx <= p.bbox[0] + p.bbox[2] && cy >= p.bbox[1] && cy <= p.bbox[1] + p.bbox[3]);
  if (!bodyModel || !near || firing) return null;
  try {
    const began = performance.now();
    const seg = await bodyModel.segmentPersonParts(small, { internalResolution: 'low', segmentationThreshold: 0.5 });
    slowRuns = performance.now() - began > 250 ? slowRuns + 1 : 0;
    if (slowRuns >= 4) { bodyModel = null; document.getElementById('aiStatus').textContent = 'AI READY'; }
    centrePart = -1;
    for (const [dx, dy] of [[0, 0], [-5, 0], [5, 0], [0, -5], [0, 5], [0, 10], [-8, 8], [8, 8]]) {
      const part = seg.data[(Math.round(cy) + dy) * seg.width + Math.round(cx) + dx];
      if (part >= 0) { centrePart = part; break; }
    }
    return seg.data;
  } catch (e) { return null; }
}
function allowed(p) { return modes.person || (modes.red && p.red) || (modes.blue && p.blue); }
showModes();
async function detectLoop() {
  let spent = 0;
  while (running) {
    if (model && cam.videoWidth && !detecting) {
      detecting = true;
      const began = performance.now();
      try {
        // camera stays sharp; the AI reads a small copy
        const k = Math.min(1, 480 / cam.videoWidth);
        small.width = Math.round(cam.videoWidth * k); small.height = Math.round(cam.videoHeight * k);
        small.getContext('2d').drawImage(cam, 0, 0, small.width, small.height);
        const preds = await model.detect(small, 20, 0.15);
        const parts = await readParts(preds);
        preds.forEach(p => { if (p.class === 'person') Object.assign(p, shirtColour(p.bbox, parts)); p.bbox = p.bbox.map(v => v / k); });
        const now = performance.now();
        const np = preds.filter(p => p.class === 'person' && p.score >= MIN_SCORE);
        const nph = preds.filter(p => {
          if (p.class !== 'cell phone' || p.score < MIN_PHONE_SCORE) return false;
          const r = p.bbox[2] / p.bbox[3];
          return r >= PHONE_RATIO_MIN && r <= PHONE_RATIO_MAX;
        });
        if (np.length) { persons = np; personsAt = now; } else if (now - personsAt > HOLD_MS) persons = [];
        if (nph.length) { phones = nph; phonesAt = now; } else if (now - phonesAt > PHONE_HOLD_MS) phones = [];
      } catch (e) {}
      detecting = false;
      spent = performance.now() - began;
    }
    await new Promise(r => setTimeout(r, firing ? 320 : Math.min(160, Math.max(60, spent * 0.6))));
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
    if (!allowed(p)) continue;
    const x = p.bbox[0], y = p.bbox[1], w = p.bbox[2], h = p.bbox[3];
    if (cx >= x + w * (centrePart === null ? 0.15 : 0) && cx <= x + w * (centrePart === null ? 0.85 : 1) && cy >= y && cy <= y + h) {
      if (!best || p.score > best.score) best = p;
    }
  }
  if (!best) return null;
  const bx = best.bbox[0], by = best.bbox[1], bw = best.bbox[2], bh = best.bbox[3];
  const headZone = cx >= bx + bw * 0.25 && cx <= bx + bw * 0.75 && cy >= by - bh * 0.03 && cy <= by + bh * 0.3;
  const core = cx >= bx + bw * 0.22 && cx <= bx + bw * 0.78 && cy >= by && cy <= by + bh * 0.9;
  if (centrePart === -1 && !headZone && !core) return null;
  const head = headZone || (centrePart !== null && centrePart >= 0 && centrePart < 2);
  return { head: head };
}

// ---------- FIRE ----------
const fireBtn = document.getElementById('fire');
fireBtn.addEventListener('touchstart', e => { e.preventDefault(); initAudio(); firing = true; fireBtn.classList.add('down'); shoot(performance.now()); }, { passive: false });
fireBtn.addEventListener('touchend', () => { firing = false; fireBtn.classList.remove('down'); });
fireBtn.addEventListener('touchcancel', () => { firing = false; });

// ---------- PRACTICE DRONE ----------
// lives at a direction in the room; turning the phone looks around for it
let drone = null, view = null, onDrone = false;
window.addEventListener('deviceorientation', e => {
  if (e.alpha === null) return;
  const r = Math.PI / 180, a = e.alpha * r, b = e.beta * r, g = e.gamma * r;
  const x = -(Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g));
  const y = -(Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g));
  const z = -(Math.cos(b) * Math.cos(g));
  view = { yaw: Math.atan2(x, y), pitch: Math.asin(Math.max(-1, Math.min(1, z))) };
});
// two virtual enemies: a flying drone and a soldier on foot. COVER blocks their shots.
let foes = null, covered = false, shake = 0;
const casings = [], puffs = [];
function newFoe(kind) {
  const side = Math.random() < 0.5 ? -1 : 1, yaw = (view ? view.yaw : 0) + side * (0.9 + Math.random() * 0.8);
  return { kind: kind, name: kind === 'drone' ? 'DRONE' : 'SOLDIER', yaw: yaw, hp: 100, t: Math.random() * 6, shot: performance.now() + (kind === 'drone' ? 0 : 1500), flash: 0, deadUntil: 0 };
}
function part(x, y, w, h, a, b) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, a); g.addColorStop(1, b);
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.35); ctx.fill();
}
function drawDrone(r, now, firingNow) {
  ctx.lineCap = 'round'; ctx.strokeStyle = '#1b1e23'; ctx.lineWidth = r * 0.16;
  for (const i of [-1, 1]) for (const j of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(i * r * 1.6, j * r * 0.45 - r * 0.15); ctx.stroke(); }
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const px = i * r * 1.6, py = j * r * 0.45 - r * 0.15;
    part(px - r * 0.13, py - r * 0.22, r * 0.26, r * 0.34, '#8d949e', '#22262c');
    ctx.fillStyle = 'rgba(190,200,215,0.28)'; ctx.beginPath(); ctx.ellipse(px, py - r * 0.25, r * 0.75, r * 0.13, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(30,32,36,0.8)'; ctx.lineWidth = r * 0.05; const sp = now / 18 + i * 2 + j;
    ctx.beginPath(); ctx.moveTo(px - Math.cos(sp) * r * 0.72, py - r * 0.25 - Math.sin(sp) * r * 0.11); ctx.lineTo(px + Math.cos(sp) * r * 0.72, py - r * 0.25 + Math.sin(sp) * r * 0.11); ctx.stroke();
  }
  part(-r * 0.85, -r * 0.45, r * 1.7, r * 0.8, '#7b828d', '#1d2126');
  part(-r * 0.35, r * 0.25, r * 0.7, r * 0.45, '#4a5059', '#101216');
  ctx.fillStyle = '#05070a'; ctx.beginPath(); ctx.arc(0, r * 0.48, r * 0.2, 0, 7); ctx.fill();
  ctx.fillStyle = now % 700 < 350 ? '#ff2a2a' : '#661111'; ctx.beginPath(); ctx.arc(0, -r * 0.18, r * 0.1, 0, 7); ctx.fill();
  part(r * 0.25, r * 0.45, r * 0.12, r * 0.45, '#666', '#111');
  if (firingNow) flashAt(r * 0.31, r * 0.95, r * 0.3);
}
function drawSoldier(r, now, firingNow) {
  const walk = Math.sin(now / 180) * r * 0.15;
  part(-r * 0.62, r * 0.9, r * 0.5, r * 1.7 + walk, '#5d6247', '#2b2e20'); part(r * 0.12, r * 0.9, r * 0.5, r * 1.7 - walk, '#4d523a', '#23261a');
  part(-r * 0.66, r * 2.45 + walk, r * 0.58, r * 0.32, '#222', '#000'); part(r * 0.08, r * 2.45 - walk, r * 0.58, r * 0.32, '#222', '#000');
  part(-r * 0.78, -r * 0.45, r * 1.56, r * 1.55, '#6a704f', '#2d3122');
  part(-r * 0.52, -r * 0.2, r * 1.04, r * 0.95, '#3a3d33', '#15170f');
  for (const i of [-0.42, -0.1, 0.22]) part(r * i, r * 0.35, r * 0.24, r * 0.34, '#55593f', '#25281b');
  part(-r * 0.36, -r * 1.12, r * 0.72, r * 0.74, '#c99472', '#7a5138');
  part(-r * 0.46, -r * 1.34, r * 0.92, r * 0.5, '#666c4a', '#282c1c');
  part(-r * 0.36, -r * 0.72, r * 0.72, r * 0.3, '#2a2a2a', '#111');
  part(-r * 1.02, -r * 0.3, r * 0.36, r * 1.05, '#6a704f', '#2d3122'); part(r * 0.66, -r * 0.3, r * 0.36, r * 1.05, '#53583d', '#23261a');
  part(-r * 0.95, r * 0.42, r * 1.75, r * 0.3, '#3a3f46', '#0c0d10'); part(r * 0.05, r * 0.6, r * 0.22, r * 0.55, '#222', '#000');
  part(-r * 0.25, r * 0.4, r * 0.34, r * 0.34, '#333', '#111');
  if (firingNow) flashAt(-r * 1.05, r * 0.57, r * 0.3);
}
function droneTick(W, H) {
  if (online) { foes = drone = null; return false; }
  if (!foes) foes = [newFoe('drone'), newFoe('soldier')];
  const now = performance.now(), dt = Math.min(0.1, (now - (droneTick.last || now)) / 1000);
  droneTick.last = now; drone = null;
  const eye = view || { yaw: 0, pitch: 0 }, f = W / 2 / Math.tan(0.57) * zoomLevel;
  foes.forEach((o, n) => {
    if (o.deadUntil) { if (now > o.deadUntil) foes[n] = newFoe(o.kind); return; }
    o.t += dt;
    const fly = o.kind === 'drone';
    o.yaw += (fly ? 0.22 : 0.09) * dt * Math.sin(o.t * 0.4);
    if (!view) o.yaw = 0.7 * Math.sin(o.t * 0.4 + n * 2);
    const pitch = fly ? 0.14 + 0.12 * Math.sin(o.t * 0.9) : -0.06;
    const dyaw = Math.atan2(Math.sin(o.yaw - eye.yaw), Math.cos(o.yaw - eye.yaw)), dp = pitch - eye.pitch;
    const x = W / 2 + Math.tan(dyaw) * f, y = H / 2 - Math.tan(dp) * f, r = H * (fly ? 0.065 : 0.08) * zoomLevel;
    const seen = Math.abs(dyaw) < 1.3 && x > 0 && x < W && y > -r && y < H;
    if (now - o.shot > 3500 && !dead) {
      o.shot = now; o.flash = now + 150;
      if (covered) showHit(o.name + ' MISSED (COVER)');
      else {
        hp = Math.max(0, hp - 20); updateHud(); sfxHurt20(); shake = 1;
        showHit(o.name + ' -20'); puffs.push({ red: true, life: 1 });
        if (hp === 0) {
          dead = true; bandStart = 0; nadeStart = 0; flashMsg('YOU DIED', 3000);
          setTimeout(() => { if (!online && running) { dead = false; hp = MAX_HP; updateHud(); foes = null; } }, 3000);
        }
      }
    }
    ctx.save();
    if (seen) {
      ctx.translate(x, y + (fly ? Math.sin(now / 200) * r * 0.1 : 0));
      (fly ? drawDrone : drawSoldier)(r, now, now < o.flash);
      ctx.fillStyle = '#000'; ctx.fillRect(-r, -r * 1.65, r * 2, r * 0.18);
      ctx.fillStyle = '#3dff6b'; ctx.fillRect(-r, -r * 1.65, r * 2 * o.hp / 100, r * 0.18);
      const ax = W / 2 - x, ay = H / 2 - y;
      if (Math.abs(ax) < r * (fly ? 1.7 : 1.1) && ay > -r * 1.4 && ay < r * (fly ? 1 : 2.8)) drone = o;
    } else {
      const ang = Math.atan2(-dp, dyaw), R = H * (fly ? 0.3 : 0.24);
      ctx.translate(W / 2 + Math.cos(ang) * R, H / 2 + Math.sin(ang) * R); ctx.rotate(ang);
      ctx.fillStyle = fly ? '#ff3b30' : '#ffb000'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-11, -17); ctx.lineTo(-3, 0); ctx.lineTo(-11, 17); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.rotate(-ang); ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Arial'; ctx.textAlign = 'center'; ctx.fillText(o.name, 0, 34);
    }
    ctx.restore();
  });
  if (covered) { ctx.fillStyle = 'rgba(10,14,20,0.45)'; ctx.fillRect(0, H * 0.72, W, H * 0.28); }
  return !!drone;
}
// shells, smoke and the red hurt flash
function effects(W, H) {
  for (let i = casings.length - 1; i >= 0; i--) {
    const c = casings[i]; c.x += c.vx; c.y += c.vy; c.vy += H * 0.0022; c.a += 0.35;
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); part(-H * 0.018, -H * 0.006, H * 0.036, H * 0.012, '#ffe29a', '#9a6a18'); ctx.restore();
    if (c.y > H) casings.splice(i, 1);
  }
  for (let i = puffs.length - 1; i >= 0; i--) {
    const q = puffs[i]; q.life -= q.red ? 0.07 : 0.045;
    if (q.life <= 0) { puffs.splice(i, 1); continue; }
    if (q.red) { ctx.fillStyle = 'rgba(255,0,0,' + 0.3 * q.life + ')'; ctx.fillRect(0, 0, W, H); }
    else { q.y -= H * 0.003; ctx.fillStyle = 'rgba(215,215,215,' + 0.28 * q.life + ')'; ctx.beginPath(); ctx.arc(q.x, q.y, H * 0.015 + H * 0.05 * (1 - q.life), 0, 7); ctx.fill(); }
  }
  shake *= 0.82;
  cross.style.transform = 'translate(' + (Math.random() - 0.5) * shake * 12 + 'px,' + (Math.random() - 0.5) * shake * 12 + 'px) scale(' + (1 + shake * 0.5) + ')';
}
function sfxHurt20() { if (actx) beep(140, 0.18, 'square', 0.2, -60); }
function shoot(time) {
  if (dead || reloading || bandStart || nadeStart || covered) return;
  const w = WEAPONS[weaponIdx];
  if (time - lastShot < w.delay) return;
  if (ammo[weaponIdx] <= 0) { startReload(); return; }
  lastShot = time;
  ammo[weaponIdx] -= 1;
  recoil = 1; flash = 3; shake = 1;
  sfxShot(w);
  if (navigator.vibrate) navigator.vibrate(w.name === 'SNIPER' ? 110 : 35);
  const H = canvas.height;
  casings.push({ x: canvas.width * 0.62, y: H * 0.72, vx: H * (0.012 + Math.random() * 0.008), vy: -H * 0.028, a: 0 });
  puffs.push({ x: muzzle.x, y: muzzle.y, life: 0.9 });
  updateWeaponUI();

  if (!online && onDrone && drone && !drone.deadUntil) {
    drone.hp = Math.max(0, drone.hp - w.dmg);
    showHit(drone.name + ' HIT -' + w.dmg); sfxHit();
    if (drone.hp === 0) { drone.deadUntil = performance.now() + 3000; scoreA += 1; sfxKill(); flashMsg(drone.name + ' DOWN!', 1200); updateHud(); }
  } else if (target) {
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
  onDrone = droneTick(W, H);
  if (onDrone) cross.classList.add('locked');
  drawGun(W, H);
  effects(W, H);

  if (tracers.length) {
    ctx.strokeStyle = target ? '#ff2a2a' : '#00e5ff';
    ctx.lineWidth = 4;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 0;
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
// loading page: at least 5 seconds, and get the AI ready meanwhile (give up waiting after 30s)
const wait = ms => new Promise(r => setTimeout(r, ms));
const loaded = new Promise(r => window.addEventListener('load', r));
Promise.all([wait(5000), Promise.race([loaded.then(loadModel), wait(30000)])])
  .then(() => document.getElementById('splash').remove());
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
  if (/^\/(sight|gun(-[a-z0-9]+)?)\.png$/.test(path)) {
    return require('fs').readFile(require('path').join(__dirname, path.slice(1)), (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' });
      res.end(err ? '' : data);
    });
  }
  if (path === '/menu-bg.jpg') {
    return require('fs').readFile(require('path').join(__dirname, 'menu-bg.jpg'), (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' });
      res.end(err ? '' : data);
    });
  }
  if (path === '/manifest.json') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json' });
    return res.end(MANIFEST);
  }
  if (path === '/icon-192.png' || path === '/icon-512.png') {
    // also accept "icon-192 (1).png", the name a phone gives a second download
    const want = path.slice(1);
    const copy = want.replace('.png', ' (1).png');
    const name = require('fs').existsSync(require('path').join(__dirname, want)) ? want : copy;
    return require('fs').readFile(require('path').join(__dirname, name), (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' });
      res.end(err ? '' : data);
    });
  }
  const file = req.url.split('?')[0].slice(1);
  if (SOUND_FILES.includes(file)) {
    // accept names like Ak-47.mp3 or M416.mp3 too
    const plain = n => n.toLowerCase().replace(/[^a-z0-9.]/g, '');
    const real = require('fs').readdirSync(__dirname).find(n => plain(n) === file) || file;
    return require('fs').readFile(require('path').join(__dirname, real), (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=3600' });
      res.end(err ? '' : data);
    });
  }
  if (/gzip/.test(req.headers['accept-encoding'] || '')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Encoding': 'gzip' });
    return res.end(require('zlib').gzipSync(HTML));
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
  const players = [...room.values()].map(p => ({ team: p.team, id: p.id, name: p.name, hp: p.hp, score: p.score, deaths: p.deaths, wins: p.wins || 0, round: room.round || 1, nades: p.nades ?? 2, med: p.med ?? 1 }));
  broadcast(room, { t: 'state', started: !!room.started, players });
}

function revive(room) {
  for (const p of room.values()) { p.hp = MAX_HP; p.dead = false; p.nades = 2; p.med = 1; }
}
function checkRound(room) {
  if (room.pause) return;
  const all = [...room.values()];
  if (all.length < MIN_PLAYERS) { room.started = false; revive(room); pushState(room); return; }
  // if one whole side has left, move one player across
  if (all.every(p => p.team === all[0].team)) { all[0].team = 1 - all[0].team; revive(room); pushState(room); return; }
  const aliveTeams = new Set(all.filter(p => !p.dead).map(p => p.team));
  if (aliveTeams.size > 1) return;
  const side = all.filter(p => aliveTeams.has(p.team));
  side.forEach(p => { p.wins = (p.wins || 0) + 1; });
  const winner = side.length ? { name: side.map(p => p.name).join(', ') } : null;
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
    if (final) room.started = false;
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
      if (!code) return send(ws, { t: 'error', msg: 'Room code required' });
      let room = rooms.get(code);
      if (!room) { room = new Map(); rooms.set(code, room); }
      if (room.size >= MAX_PLAYERS) return send(ws, { t: 'error', msg: 'Room full (max 10). Try another code.' });
      me.name = String(m.name || 'Player').slice(0, 12);
      { // join the side with fewer players (5 vs 5 at most)
        const there = rooms.get(String(m.room || '').trim().toUpperCase()) || rooms.get(m.room);
        const count = t => there ? [...there.values()].filter(p => p !== me && p.team === t).length : 0;
        me.team = count(0) <= count(1) ? 0 : 1;
      }
      me.code = code;
      room.set(me.id, me);
      send(ws, { t: 'joined', id: me.id });
      pushState(room);
    }

    else if (m.t === 'team') {
      const room = rooms.get(me.code);
      const team = m.team === 1 ? 1 : 0;
      if (!room || room.started || me.team === team) return;
      if ([...room.values()].filter(p => p.team === team).length >= 5) return;
      me.team = team;
      pushState(room);
    }
    else if (m.t === 'start') {
      const room = rooms.get(me.code);
      if (!room || room.started) return;
      const teams = new Set([...room.values()].map(p => p.team));
      if (teams.size < 2) return;
      room.started = true;
      revive(room);
      pushState(room);
    }
    else if (m.t === 'item') {
      const room = rooms.get(me.code);
      if (!room || !room.started || me.dead || room.pause || room.size < MIN_PLAYERS) return;
      if (m.item === 'med' && (me.med ?? 1) > 0 && me.hp < MAX_HP) {
        me.med = (me.med ?? 1) - 1;
        me.hp = Math.min(MAX_HP, me.hp + 150);
        pushState(room);
      } else if (m.item === 'nade' && (me.nades ?? 2) > 0) {
        const target = room.get(Number(m.to));
        if (!target || target.team === me.team || target.dead) return;
        me.nades = (me.nades ?? 2) - 1;
        target.hp = Math.max(0, target.hp - 100);
        target.hurtAt = Date.now();
        const kill = target.hp === 0;
        if (kill) { target.dead = true; target.deaths += 1; me.score += 1; }
        broadcast(room, { t: 'hit', from: me.id, to: target.id, dmg: 100, head: false, kill, fromName: me.name, toName: target.name });
        pushState(room);
        if (kill) checkRound(room);
      }
    }
    else if (m.t === 'hit') {
      const room = rooms.get(me.code);
      if (!room || !room.started || me.dead || room.pause || room.size < MIN_PLAYERS) return;
      const now = Date.now();
      if (now - me.lastHit < 80) return;
      me.lastHit = now;
      const dmg = Math.min(Math.max(Number(m.dmg) || 0, 0), 400);
      const target = room.get(Number(m.to));
      if (!target || target.team === me.team || target.dead || !dmg) return;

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
