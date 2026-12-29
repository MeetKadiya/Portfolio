// Procedural art: every texture in the game is painted at boot with the Canvas 2D API (no external assets).
import { LOOT } from './config.js';
import { mulberry32 } from './utils.js';

export const ICONS = {}; // texture key -> data URL, used by the DOM UI

const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function tex(scene, key, w, h, fn, icon) {
  const c = mkCanvas(w, h); const g = c.getContext('2d');
  fn(g, w, h);
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, c);
  if (icon) ICONS[key] = c.toDataURL();
  return c;
}
function frames(scene, key, fw, fh, n, fn) {
  const c = mkCanvas(fw * n, fh); const g = c.getContext('2d');
  for (let i = 0; i < n; i++) { g.save(); g.translate(i * fw, 0); g.beginPath(); g.rect(0, 0, fw, fh); g.clip(); fn(g, i, fw, fh); g.restore(); }
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const t = scene.textures.addCanvas(key, c);
  for (let i = 0; i < n; i++) t.add(i, 0, i * fw, 0, fw, fh);
}
const rr = (g, x, y, w, h, r) => {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
};
const lin = (g, x0, y0, x1, y1, stops) => { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
const rad = (g, x, y, r0, r1, stops) => { const gr = g.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
const glowDot = (g, x, y, r, col) => { g.fillStyle = rad(g, x, y, 0, r, [[0, col], [1, 'rgba(0,0,0,0)']]); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const poly = (g, pts) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); };
const ell = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };

// ---------------------------------------------------------------- player & weapons
function drawPlayer(g, i, dead) {
  if (dead) {
    g.fillStyle = 'rgba(130,12,28,.6)'; ell(g, 24, 24, 21, 15); g.fill();
    g.fillStyle = 'rgba(200,25,45,.35)'; ell(g, 21, 22, 13, 9, 0.3); g.fill();
    g.save(); g.translate(24, 24); g.rotate(0.5);
    g.fillStyle = '#185b75'; ell(g, 0, 0, 14, 7.5); g.fill();
    g.fillStyle = '#242b45'; rr(g, -11, -5, 6, 10, 2); g.fill();
    g.fillStyle = '#2c3a5c'; g.beginPath(); g.arc(13, 0, 6.5, 0, 7); g.fill();
    g.fillStyle = '#ff3b4e'; g.fillRect(15, -2, 2, 4);
    g.restore();
    return;
  }
  const idle = i >= 8;
  const phase = idle ? (i - 8) * Math.PI : (i / 8) * Math.PI * 2;
  const sw = idle ? 0 : Math.sin(phase) * 5.2;
  const bob = idle ? Math.sin(phase) * 0.6 : Math.abs(Math.cos(phase)) * 1.1;

  // Striding boots (drawn under torso)
  if (!idle) {
    g.fillStyle = '#141824';
    rr(g, 20 + sw * 1.15, 13, 9, 5, 2); g.fill();
    rr(g, 20 - sw * 1.15, 30, 9, 5, 2); g.fill();
    g.fillStyle = '#2c3347';
    g.fillRect(26 + sw * 1.15, 13.5, 2.5, 4);
    g.fillRect(26 - sw * 1.15, 30.5, 2.5, 4);
  }

  // Tactical backpack + rolled bedroll + telemetry LED
  g.fillStyle = lin(g, 6, 15, 17, 33, [[0, '#364166'], [1, '#1a2036']]);
  rr(g, 7, 15, 11, 18, 3); g.fill();
  g.strokeStyle = '#0e111c'; g.lineWidth = 1; g.stroke();
  g.fillStyle = '#5a4630'; rr(g, 5, 17, 4, 14, 2); g.fill();
  g.fillStyle = '#35e0ff'; g.fillRect(10, 20, 2, 8);
  glowDot(g, 11, 24, 5, 'rgba(53,224,255,.45)');

  // Armored jacket torso + shoulder pads
  g.save();
  g.translate(bob, 0);
  g.fillStyle = lin(g, 14, 9, 31, 39, [[0, '#35a6ca'], [0.6, '#1f6f8e'], [1, '#123e54']]);
  ell(g, 22, 24, 9, 15.5); g.fill();
  g.strokeStyle = '#0d2636'; g.lineWidth = 1.2; g.stroke();
  // Tactical chest rig & shoulder plates
  g.fillStyle = '#252c44';
  rr(g, 17, 10, 9, 7, 3); g.fill();
  rr(g, 17, 31, 9, 7, 3); g.fill();
  g.strokeStyle = '#7ef0ff'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(16, 24); g.lineTo(29, 24); g.stroke();

  // Articulated arms & gloves
  g.lineCap = 'round'; g.strokeStyle = '#1f708f'; g.lineWidth = 5.2;
  g.beginPath(); g.moveTo(23, 11); g.lineTo(34 + sw * 0.45, 17); g.stroke();
  g.beginPath(); g.moveTo(23, 37); g.lineTo(34 - sw * 0.45, 31); g.stroke();
  g.fillStyle = '#282d3d';
  g.beginPath(); g.arc(35 + sw * 0.45, 17, 3.2, 0, 7); g.fill();
  g.beginPath(); g.arc(35 - sw * 0.45, 31, 3.2, 0, 7); g.fill();

  // Head & tactical helmet with glowing cyan visor
  g.fillStyle = '#34261f'; g.beginPath(); g.arc(24, 24, 7.8, 0, 7); g.fill();
  g.fillStyle = lin(g, 17, 17, 31, 31, [[0, '#445785'], [1, '#1f2842']]);
  g.beginPath(); g.arc(23.5, 24, 7.2, -2.05, 2.05, false); g.closePath(); g.fill();
  g.strokeStyle = '#6f87ba'; g.lineWidth = 0.9; g.stroke();
  glowDot(g, 29.5, 24, 6, 'rgba(53,224,255,.45)');
  g.fillStyle = '#35e0ff'; rr(g, 28.2, 20, 2.8, 8, 1.2); g.fill();
  g.fillStyle = '#c8fbff'; g.fillRect(28.6, 21, 1, 2.5);
  g.restore();
}
function drawWeapon(g, k) {
  g.translate(0, 0);
  switch (k) {
    case 'pipe': g.fillStyle = lin(g, 0, 6, 0, 14, [[0, '#dce3ec'], [0.5, '#7f8b96'], [1, '#434a54']]); rr(g, 2, 7, 38, 6, 3); g.fill(); g.fillStyle = '#8a4a22'; g.fillRect(14, 7, 5, 6); g.fillStyle = '#222'; g.fillRect(2, 7, 7, 6); break;
    case 'knife': g.fillStyle = '#222'; rr(g, 2, 8, 10, 5, 2); g.fill(); g.fillStyle = lin(g, 0, 6, 0, 14, [[0, '#f5f8fc'], [1, '#828e9b']]); poly(g, [12, 7, 34, 9.5, 36, 11, 12, 14]); g.fill(); break;
    case 'pistol': g.fillStyle = '#2c3038'; rr(g, 6, 6, 26, 6, 2); g.fill(); g.fillStyle = '#1a1c22'; rr(g, 6, 10, 8, 9, 2); g.fill(); g.fillStyle = '#687182'; g.fillRect(22, 6, 10, 2); break;
    case 'shotgun': g.fillStyle = '#6b3f1d'; rr(g, 0, 7, 16, 7, 2); g.fill(); g.fillStyle = '#23262c'; rr(g, 14, 7, 30, 4, 2); g.fill(); g.fillStyle = '#3a3f49'; rr(g, 14, 11, 24, 3, 1); g.fill(); g.fillStyle = '#8a5a2a'; rr(g, 24, 10, 10, 5, 2); g.fill(); break;
    case 'rifle': g.fillStyle = '#1d2026'; rr(g, 0, 7, 14, 7, 2); g.fill(); rr(g, 12, 6, 30, 6, 2); g.fill(); g.fillStyle = '#3b414d'; rr(g, 40, 7, 6, 3, 1); g.fill(); g.fillStyle = '#14161a'; rr(g, 18, 11, 6, 8, 1); g.fill(); g.fillStyle = '#ffb347'; g.fillRect(28, 4, 3, 2); break;
    case 'energy': g.fillStyle = '#2a3550'; rr(g, 2, 6, 34, 9, 4); g.fill(); g.fillStyle = '#35e0ff'; rr(g, 10, 8, 18, 5, 2); g.fill(); glowDot(g, 40, 10, 9, 'rgba(53,224,255,.95)'); g.fillStyle = '#c4fbff'; g.fillRect(34, 8, 8, 4); break;
    default: break;
  }
}

// ---------------------------------------------------------------- robots (4-frame animated)
const STEEL = ['#565f75', '#1b1f2b'];
function eye(g, x, y, r, col = '#ff2a3d') {
  glowDot(g, x, y, r * 3.8, 'rgba(255,40,60,.65)');
  g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * 0.25, y - r * 0.25, r * 0.38, 0, 7); g.fill();
}
function drawScout(g, i) {
  const phase = (i / 4) * Math.PI * 2;
  const o = Math.sin(phase) * 3.5;
  const pulse = 0.8 + 0.2 * Math.sin(phase);
  // 6 articulated spider legs
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    for (const k of [-1, 0, 1]) {
      const swing = (k === 0 ? -o : o) * s;
      const kx = 20 + k * 7 + swing * 0.35;
      const ky = 20 + s * 11;
      const fx = 20 + k * 10 + swing * 0.65;
      const fy = 20 + s * 16;
      g.strokeStyle = '#262b38'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(20, 20); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke();
      g.fillStyle = '#ff3b4e'; g.fillRect(fx - 1, fy - 1, 2, 2);
    }
  }
  // Chassis + rear comm antenna
  g.fillStyle = lin(g, 9, 9, 31, 31, [[0, STEEL[0]], [1, STEEL[1]]]);
  g.beginPath(); g.arc(20, 20, 10.5, 0, 7); g.fill();
  g.strokeStyle = '#8b95b0'; g.lineWidth = 1.4; g.stroke();
  g.fillStyle = '#131620'; g.beginPath(); g.arc(17, 20, 5, 0, 7); g.fill();
  g.fillStyle = i % 2 === 0 ? '#ffb347' : '#ff3b4e'; g.fillRect(11, 19, 2.5, 2.5);
  eye(g, 27, 20, 3.1 * pulse);
}
function drawHunter(g, i) {
  const phase = (i / 4) * Math.PI * 2;
  const s = Math.sin(phase) * 4.5;
  // Back thruster pack
  g.fillStyle = '#2a1015'; rr(g, 7, 17, 10, 18, 3); g.fill();
  glowDot(g, 7, 26, 7 + (i % 2) * 2, 'rgba(255,90,40,.75)');
  // Armored torso + hazard trim
  g.fillStyle = lin(g, 14, 13, 38, 39, [[0, '#68718f'], [1, '#1c202c']]);
  rr(g, 14, 14, 23, 24, 6); g.fill();
  g.strokeStyle = '#9aa4c2'; g.lineWidth = 1.2; g.stroke();
  g.fillStyle = '#ff3b4e'; g.fillRect(17, 18, 4, 2); g.fillRect(17, 32, 4, 2);
  // Twin plasma mantis blades
  for (const y of [10, 42]) {
    const sw = y < 26 ? s : -s;
    g.fillStyle = '#39405a'; g.beginPath(); g.arc(24, y, 6.5, 0, 7); g.fill();
    g.fillStyle = lin(g, 28, y, 50, y, [[0, '#dce2ec'], [0.6, '#ff3b4e'], [1, '#ffb3b8']]);
    poly(g, [28, y - 3.2, 49 + sw * 0.45, y + (y < 26 ? 5 : -5), 28, y + 3.2]); g.fill();
  }
  // Predatory visor head
  g.fillStyle = '#1e2436'; g.beginPath(); g.arc(36, 26, 7.2, 0, 7); g.fill();
  g.fillStyle = '#ff2a3d'; rr(g, 36, 22, 6, 8, 2); g.fill();
  eye(g, 40, 26, 2.5);
}
function drawTank(g, i) {
  const o = (i * 2.5) % 10;
  // Heavy treads with animated cleats
  for (const y of [7, 57]) {
    g.fillStyle = '#14161d'; rr(g, 8, y, 62, 16, 4); g.fill();
    g.fillStyle = '#485064';
    for (let x = 10 - o; x < 70; x += 10) g.fillRect(Math.max(9, x), y + 2, 4.5, 12);
    g.strokeStyle = '#2d3242'; g.lineWidth = 1; g.strokeRect(8, y, 62, 16);
  }
  // Main siege hull + reactive armor plates
  g.fillStyle = lin(g, 12, 17, 12, 63, [[0, '#727a94'], [0.5, '#464d63'], [1, '#202533']]);
  rr(g, 12, 17, 52, 46, 8); g.fill();
  g.strokeStyle = '#9aa4c2'; g.lineWidth = 1.6; g.stroke();
  // Exhaust vents
  g.fillStyle = '#181b26'; rr(g, 17, 23, 21, 34, 4); g.fill();
  g.fillStyle = i % 2 ? '#ff6a3a' : '#ffb347';
  g.fillRect(19, 26, 4, 5); g.fillRect(19, 49, 4, 5);
  // Hazard chevrons & rivets
  g.fillStyle = '#ffb347'; g.fillRect(14, 19, 7, 3); g.fillRect(14, 58, 7, 3);
  g.fillStyle = '#cfd6e6';
  for (const [rx, ry] of [[42, 22], [42, 58], [58, 24], [58, 56]]) { g.beginPath(); g.arc(rx, ry, 1.5, 0, 7); g.fill(); }
  // Cyclops core eye & spiked ram plow
  glowDot(g, 48, 40, 16, 'rgba(255,40,60,.75)');
  g.fillStyle = '#ff2a3d'; g.beginPath(); g.arc(48, 40, 6.5, 0, 7); g.fill();
  g.fillStyle = '#ffd6db'; g.beginPath(); g.arc(46.5, 38.5, 2.2, 0, 7); g.fill();
  g.fillStyle = lin(g, 62, 0, 79, 0, [[0, '#96a0bc'], [1, '#3a4050']]);
  poly(g, [62, 22, 79, 40, 62, 58]); g.fill();
  g.strokeStyle = '#ff3b4e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(64, 27); g.lineTo(75, 40); g.lineTo(64, 53); g.stroke();
}
function drawDrone(g, i) {
  const a0 = i * 0.785;
  g.strokeStyle = '#2d3345'; g.lineWidth = 3.8;
  g.beginPath(); g.moveTo(10, 10); g.lineTo(46, 46); g.moveTo(46, 10); g.lineTo(10, 46); g.stroke();
  for (const [x, y] of [[10, 10], [46, 10], [10, 46], [46, 46]]) {
    g.fillStyle = 'rgba(130,210,255,.16)'; g.beginPath(); g.arc(x, y, 10.5, 0, 7); g.fill();
    g.strokeStyle = 'rgba(210,235,255,.65)'; g.lineWidth = 1.6;
    const a = a0 + x * 0.1;
    g.beginPath(); g.moveTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); g.lineTo(x - Math.cos(a) * 10, y - Math.sin(a) * 10); g.stroke();
    g.beginPath(); g.moveTo(x + Math.cos(a + 1.57) * 8, y + Math.sin(a + 1.57) * 8); g.lineTo(x - Math.cos(a + 1.57) * 8, y - Math.sin(a + 1.57) * 8); g.stroke();
    g.fillStyle = i % 2 ? '#35e0ff' : '#ff3b4e'; g.beginPath(); g.arc(x, y, 2.3, 0, 7); g.fill();
  }
  g.fillStyle = lin(g, 19, 19, 37, 37, [[0, '#6b7494'], [1, '#1c202c']]);
  g.beginPath(); g.arc(28, 28, 10, 0, 7); g.fill();
  g.strokeStyle = '#9aa4c2'; g.lineWidth = 1.2; g.stroke();
  eye(g, 35, 28, 3.1);
}
function drawAssassin(g, i) {
  const phase = (i / 4) * Math.PI * 2;
  const s = Math.sin(phase) * 3.5;
  // Energy cloak blades
  g.strokeStyle = '#7c58ff'; g.lineWidth = 2.6; g.lineCap = 'round';
  g.shadowColor = '#8a6bff'; g.shadowBlur = 10;
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(21, 24 + k * 6);
    g.quadraticCurveTo(38 + s * 0.5, 24 + k * 15, 46, 24 + k * 6 + k * s * 0.4);
    g.stroke();
  }
  g.shadowBlur = 0;
  // Sleek obsidian hull
  g.fillStyle = lin(g, 10, 12, 34, 36, [[0, '#44376b'], [1, '#110f1b']]);
  ell(g, 22, 24, 11.5, 8.8); g.fill();
  g.strokeStyle = '#957aff'; g.lineWidth = 1; g.stroke();
  g.fillStyle = '#1c1830'; g.beginPath(); g.arc(30, 24, 5.8, 0, 7); g.fill();
  glowDot(g, 33, 24, 10, 'rgba(170,120,255,.85)');
  g.fillStyle = '#e5d4ff'; g.beginPath(); g.arc(33.5, 21.5, 1.8, 0, 7); g.arc(33.5, 26.5, 1.8, 0, 7); g.fill();
}
function drawGuardian(g, i) {
  const c = 90;
  const phase = (i / 4) * Math.PI * 2;
  const p = 0.5 + 0.5 * Math.sin(phase);
  // Shoulder plasma cannons with recoil
  const rec = (i % 2) * 3;
  for (const y of [22, 128]) {
    g.fillStyle = lin(g, 98, y, 98, y + 30, [[0, '#697290'], [1, '#1c202c']]);
    rr(g, 96, y, 52, 30, 6); g.fill();
    g.strokeStyle = '#9aa4c2'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#12141c'; rr(g, 140 - rec, y + 8, 38, 14, 3); g.fill();
    g.fillStyle = '#ff3b4e'; g.fillRect(146 - rec, y + 12, 20, 6);
    glowDot(g, 176 - rec, y + 15, 11, 'rgba(255,60,60,.85)');
  }
  // Rear thruster stabilizers
  g.fillStyle = '#1a1d27';
  for (const a of [2.5, 3.14, 3.78]) {
    poly(g, [c + Math.cos(a) * 58, c + Math.sin(a) * 58, c + Math.cos(a) * 86, c + Math.sin(a) * 86, c + Math.cos(a + 0.14) * 58, c + Math.sin(a + 0.14) * 58]);
    g.fill();
  }
  // Octagonal war-mech hull
  const hull = [];
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; hull.push(c + Math.cos(a) * 68, c + Math.sin(a) * 68); }
  g.fillStyle = lin(g, 25, 25, 155, 155, [[0, '#6a7496'], [0.5, '#2b3144'], [1, '#12141c']]);
  poly(g, hull); g.fill();
  g.strokeStyle = '#9ba6c9'; g.lineWidth = 3; g.stroke();
  // Rotating reactor ring
  g.fillStyle = '#161924'; g.beginPath(); g.arc(c, c, 46, 0, 7); g.fill();
  g.strokeStyle = '#3d4560'; g.lineWidth = 2; g.stroke();
  g.strokeStyle = '#ff3b4e'; g.lineWidth = 3.5; g.setLineDash([12, 8]);
  g.beginPath(); g.arc(c, c, 36, i * 0.45, i * 0.45 + 6.283); g.stroke(); g.setLineDash([]);
  glowDot(g, c, c, 42 + p * 8, 'rgba(255,40,60,.85)');
  g.fillStyle = '#ff2a3d'; g.beginPath(); g.arc(c, c, 17 + p * 3.5, 0, 7); g.fill();
  g.fillStyle = '#ffe0e4'; g.beginPath(); g.arc(c - 4, c - 4, 6.5, 0, 7); g.fill();
  g.fillStyle = '#ffb347'; for (const [x, y] of [[48, 48], [48, 132], [132, 48], [132, 132]]) g.fillRect(x, y, 6, 6);
}

// ---------------------------------------------------------------- environment
function noiseFill(g, w, h, n, rnd, cols, sz = 2) {
  for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * sz, 1 + rnd() * sz); }
}
function drawGround(g, w, h) {
  const r = mulberry32(11);
  g.fillStyle = '#181a25'; g.fillRect(0, 0, w, h);
  // Subtle concrete paving grid
  g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  noiseFill(g, w, h, 3200, r, ['rgba(255,255,255,.038)', 'rgba(0,0,0,.22)', 'rgba(90,105,145,.06)', 'rgba(65,95,65,.045)']);
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,.18)'; ell(g, 24 + r() * (w - 48), 24 + r() * (h - 48), 8 + r() * 24, 6 + r() * 14, r() * 3); g.fill(); }
  // Overgrown dry moss patches
  for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(55,82,55,.16)'; ell(g, 20 + r() * (w - 40), 20 + r() * (h - 40), 10 + r() * 16, 6 + r() * 10, r() * 3); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,.46)'; g.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) { let x = 20 + r() * (w - 40), y = 20 + r() * (h - 40); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 34; y += (r() - 0.5) * 34; x = Math.max(4, Math.min(w - 4, x)); y = Math.max(4, Math.min(h - 4, y)); g.lineTo(x, y); } g.stroke(); }
}
function drawRoad(g, w, h, vertical) {
  const r = mulberry32(vertical ? 5 : 7);
  const W = vertical ? h : w, H = vertical ? w : h;
  g.save(); if (vertical) { g.translate(w, 0); g.rotate(Math.PI / 2); }
  g.fillStyle = '#11131b'; g.fillRect(0, 0, W, H);
  noiseFill(g, W, H, 2200, r, ['rgba(255,255,255,.032)', 'rgba(0,0,0,.28)']);
  g.fillStyle = '#2d3142'; g.fillRect(0, 0, W, 7); g.fillRect(0, H - 7, W, 7);
  g.fillStyle = '#1d202b'; g.fillRect(0, 7, W, 2); g.fillRect(0, H - 9, W, 2);
  g.fillStyle = 'rgba(220,200,110,.55)'; for (let x = 8; x < W; x += 64) g.fillRect(x, H / 2 - 2, 34, 4);
  g.fillStyle = 'rgba(235,235,235,.26)'; g.fillRect(0, 15, W, 2); g.fillRect(0, H - 17, W, 2);
  // Skid marks & potholes
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(20, H * 0.35); g.quadraticCurveTo(W * 0.4, H * 0.25, W * 0.75, H * 0.6); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1.3; let x = 30, y = H * 0.3; g.beginPath(); g.moveTo(x, y);
  for (let k = 0; k < 6; k++) { x += 30 + r() * 30; y += (r() - 0.5) * 40; g.lineTo(x, Math.max(8, Math.min(H - 8, y))); } g.stroke();
  g.restore();
}
function drawPlaza(g, w, h) {
  const r = mulberry32(3);
  g.fillStyle = '#1a2132'; g.fillRect(0, 0, w, h);
  noiseFill(g, w, h, 650, r, ['rgba(255,255,255,.045)', 'rgba(0,0,0,.22)']);
  g.strokeStyle = 'rgba(53,224,255,.24)'; g.lineWidth = 1.5; g.strokeRect(1, 1, w - 2, h - 2);
  g.strokeStyle = 'rgba(53,224,255,.1)'; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  g.fillStyle = 'rgba(255,179,71,.42)'; g.fillRect(0, 0, 12, 4); g.fillRect(w - 12, h - 4, 12, 4);
}
function drawRubble(g, w, h, seed) {
  const r = mulberry32(seed);
  for (let i = 0; i < 16; i++) {
    const x = w * 0.15 + r() * w * 0.7, y = h * 0.2 + r() * h * 0.6, s = 3 + r() * 9; const c = 40 + Math.floor(r() * 50);
    g.fillStyle = `rgb(${c},${c + 3},${c + 12})`; poly(g, [x, y, x + s, y + r() * 4, x + s * 0.7, y + s, x - 2, y + s * 0.6]); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1; g.stroke();
  }
  if (seed % 2) { g.strokeStyle = '#6b4a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.2, h * 0.7); g.lineTo(w * 0.85, h * 0.3); g.stroke(); }
}
function drawCar(g, w, h, col) {
  g.fillStyle = 'rgba(0,0,0,.4)'; rr(g, 4, 6, w - 6, h - 6, 8); g.fill();
  g.fillStyle = '#0d0e12'; for (const [x, y] of [[10, 1], [w - 22, 1], [10, h - 8], [w - 22, h - 8]]) { rr(g, x, y, 13, 7, 2); g.fill(); }
  g.fillStyle = lin(g, 0, 0, 0, h, [[0, col], [1, '#2a1c18']]); rr(g, 2, 4, w - 4, h - 8, 9); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = '#10131c'; rr(g, w * 0.3, 8, w * 0.36, h - 16, 4); g.fill(); g.fillStyle = 'rgba(80,120,200,.25)'; rr(g, w * 0.32, 9, w * 0.12, h - 18, 3); g.fill();
  g.fillStyle = 'rgba(120,60,20,.5)'; for (let i = 0; i < 6; i++) { ell(g, 6 + Math.random() * (w - 12), 8 + Math.random() * (h - 16), 3 + Math.random() * 4, 2 + Math.random() * 3); g.fill(); }
  g.fillStyle = '#ffd36a'; g.fillRect(w - 6, 9, 3, 4); g.fillRect(w - 6, h - 13, 3, 4);
}
function drawLamp(g) {
  g.fillStyle = '#1c2030'; g.fillRect(8, 14, 4, 38); g.fillStyle = '#2a3045'; g.fillRect(4, 48, 12, 6);
  g.fillStyle = '#394060'; rr(g, 3, 8, 14, 8, 3); g.fill(); glowDot(g, 10, 14, 8, 'rgba(255,220,150,.8)'); g.fillStyle = '#ffe6a8'; g.fillRect(6, 13, 8, 2);
}
function drawNeon(g, w, h, text, col) {
  g.fillStyle = '#0a0c14'; rr(g, 2, 2, w - 4, h - 4, 5); g.fill(); g.strokeStyle = col; g.lineWidth = 2; g.shadowColor = col; g.shadowBlur = 10; rr(g, 4, 4, w - 8, h - 8, 4); g.stroke();
  g.fillStyle = col; g.font = `900 ${h * 0.5}px "Segoe UI",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 1); g.shadowBlur = 0;
}
function windows(g, x, y, w, h, r, lit = 0.2, cols = ['#ffb347', '#35e0ff', '#ff6a8a']) {
  const cw = 9, ch = 12, gx = 7, gy = 9;
  for (let yy = y; yy + ch <= y + h; yy += ch + gy) for (let xx = x; xx + cw <= x + w; xx += cw + gx) {
    const on = r() < lit, broken = r() < 0.2;
    g.fillStyle = on ? cols[Math.floor(r() * cols.length)] : broken ? '#05060a' : '#10131d'; g.fillRect(xx, yy, cw, ch);
    if (on) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(xx, yy, cw, 2); }
  }
}
function drawSky(g, w, h, seed) {
  const r = mulberry32(seed), rh = 56;
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(6, rh + 10, w - 6, h - rh - 6);
  g.fillStyle = lin(g, 0, rh, 0, h, [[0, '#262b3d'], [1, '#12141f']]); g.fillRect(0, rh, w, h - rh);
  g.strokeStyle = '#3a4260'; g.lineWidth = 2; g.strokeRect(1, rh, w - 2, h - rh - 1);
  windows(g, 10, rh + 12, w - 20, h - rh - 24, r, 0.22);
  g.fillStyle = '#05060a'; // broken chunk
  poly(g, [w * 0.55, rh, w * 0.75, rh, w * 0.68, rh + 36 + r() * 30, w * 0.6, rh + 20]); g.fill();
  g.fillStyle = lin(g, 0, 0, 0, rh, [[0, '#3a4260'], [1, '#222738']]); poly(g, [0, rh, w, rh, w - 10, 6, 10, 6]); g.fill();
  g.strokeStyle = '#59628a'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = '#1a1e2c'; g.fillRect(w * 0.2, 14, 26, 18); g.fillRect(w * 0.6, 20, 34, 14);
  g.strokeStyle = '#59628a'; g.beginPath(); g.moveTo(w * 0.8, 6); g.lineTo(w * 0.8, -2); g.stroke(); g.fillStyle = '#ff3b4e'; g.fillRect(w * 0.8 - 1, 0, 3, 3);
  g.strokeStyle = '#ff3b4e'; g.globalAlpha = 0.4; g.beginPath(); for (let i = 0; i < 4; i++) { const x = 20 + r() * (w - 40); g.moveTo(x, rh + 4); g.lineTo(x + (r() - 0.5) * 20, rh + 40 + r() * 40); } g.stroke(); g.globalAlpha = 1;
}
function drawBuilding(g, w, h, o) {
  const r = mulberry32(o.seed || 1), rh = Math.round(h * 0.5);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(5, rh + 6, w - 4, h - rh - 4);
  g.fillStyle = lin(g, 0, rh, 0, h, [[0, o.wall], [1, '#14161f']]); g.fillRect(2, rh, w - 4, h - rh - 2);
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.strokeRect(2.5, rh + 0.5, w - 5, h - rh - 3);
  windows(g, 12, rh + 8, w - 24, h - rh - 28, r, 0.12);
  g.fillStyle = '#0a0b10'; rr(g, w / 2 - 9, h - 26, 18, 24, 2); g.fill(); g.strokeStyle = o.accent; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = lin(g, 0, 4, 0, rh, [[0, o.roof], [1, '#0e1018']]); poly(g, [0, rh, w, rh, w - 8, 4, 8, 4]); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.2; g.stroke();
  o.deco && o.deco(g, w, rh, r);
  g.fillStyle = '#05060a'; poly(g, [w * 0.62, 4, w * 0.8, 4, w * 0.74, 10 + r() * 18, w * 0.66, 18]); g.fill(); // hole
  noiseFill(g, w, h, 90, r, ['rgba(0,0,0,.35)', 'rgba(255,255,255,.05)']);
}
function drawWreck(g, w, h) {
  const r = mulberry32(21);
  g.fillStyle = 'rgba(0,0,0,.4)'; ell(g, w / 2, h - 10, w * 0.45, 10); g.fill();
  g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#59607a'], [1, '#1c202c']]); poly(g, [14, 40, 30, 14, 62, 10, 84, 30, 80, 46, 30, 50]); g.fill();
  g.strokeStyle = '#8791ad'; g.lineWidth = 1.5; g.stroke();
  g.strokeStyle = '#2a2f3d'; g.lineWidth = 4; g.lineCap = 'round'; for (const [x, y, x2, y2] of [[20, 44, 4, 52], [70, 46, 92, 54], [58, 12, 70, 2]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); }
  g.fillStyle = '#2a1015'; g.beginPath(); g.arc(62, 28, 6, 0, 7); g.fill(); g.fillStyle = '#6a0f1a'; g.beginPath(); g.arc(62, 28, 3, 0, 7); g.fill();
  g.strokeStyle = '#ffb347'; g.lineWidth = 1.5; for (let i = 0; i < 5; i++) { const x = 20 + r() * 60, y = 18 + r() * 28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y + (r() - 0.5) * 8); g.stroke(); }
}
const DECO = {
  house(g, w, rh, r) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; for (let y = 10; y < rh; y += 6) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); } g.fillStyle = '#2a2a33'; g.fillRect(w * 0.2, 8, 12, 14); },
  factory(g, w, rh) { g.fillStyle = '#2d3140'; for (let i = 0; i < 3; i++) { poly(g, [14 + i * 44, rh - 4, 14 + i * 44, 12, 50 + i * 44, rh - 4]); g.fill(); } g.fillStyle = '#1a1c26'; g.fillRect(w - 28, 4, 14, 26); g.fillStyle = 'rgba(120,120,130,.4)'; ell(g, w - 21, 2, 12, 5); g.fill(); },
  military(g, w, rh, r) { for (let i = 0; i < 9; i++) { g.fillStyle = ['#3a4a2c', '#2b3a22', '#4a5a38'][i % 3]; ell(g, 14 + r() * (w - 28), 8 + r() * (rh - 12), 12 + r() * 14, 5 + r() * 6, r() * 3); g.fill(); } g.fillStyle = '#1b2218'; rr(g, w / 2 - 14, rh / 2 - 6, 28, 14, 3); g.fill(); g.strokeStyle = '#ffb347'; g.lineWidth = 2; g.stroke(); },
  market(g, w, rh) { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#e8e0d0' : '#c0392b'; g.fillRect(10 + i * ((w - 20) / 8), rh - 16, (w - 20) / 8, 14); } drawNeon(g, 70, 24, 'MART', '#58e08a'); },
  hospital(g, w, rh) { g.fillStyle = '#d8dde6'; rr(g, w / 2 - 22, 6, 44, rh - 10, 4); g.fill(); g.fillStyle = '#d6263a'; g.fillRect(w / 2 - 4, 10, 8, rh - 18); g.fillRect(w / 2 - 15, rh / 2 - 3, 30, 8); },
};
const BLD = {
  house: { roof: '#6a4a3a', wall: '#3a3646', accent: '#ffb347', deco: DECO.house, seed: 31 },
  factory: { roof: '#4c5568', wall: '#2e3342', accent: '#ffb347', deco: DECO.factory, seed: 32 },
  military: { roof: '#3b4d33', wall: '#27302a', accent: '#8aff9a', deco: DECO.military, seed: 33 },
  market: { roof: '#4a3a5a', wall: '#34304a', accent: '#58e08a', deco: DECO.market, seed: 34 },
  hospital: { roof: '#aab4c6', wall: '#4a5264', accent: '#ff4a6a', deco: DECO.hospital, seed: 35 },
};
function drawBunker(g, w, h) {
  const r = mulberry32(8);
  g.fillStyle = 'rgba(0,0,0,.45)'; ell(g, w / 2 + 6, h - 14, w * 0.46, 16); g.fill();
  g.fillStyle = lin(g, 0, 20, 0, h, [[0, '#59627a'], [1, '#222737']]); rr(g, 8, 28, w - 16, h - 40, 16); g.fill(); g.strokeStyle = '#8a94b4'; g.lineWidth = 2; g.stroke();
  g.fillStyle = lin(g, 0, 8, 0, 70, [[0, '#7a849e'], [1, '#3a4258']]); rr(g, 22, 12, w - 44, 56, 18); g.fill(); g.stroke();
  noiseFill(g, w, h, 160, r, ['rgba(0,0,0,.25)', 'rgba(255,255,255,.06)']);
  g.fillStyle = '#0b0d14'; rr(g, w / 2 - 24, h - 52, 48, 40, 4); g.fill(); g.strokeStyle = '#35e0ff'; g.lineWidth = 2; g.shadowColor = '#35e0ff'; g.shadowBlur = 8; g.stroke(); g.shadowBlur = 0;
  g.fillStyle = '#35e0ff'; g.fillRect(w / 2 - 14, h - 40, 28, 3); g.fillStyle = '#ffb347'; for (let i = 0; i < 4; i++) g.fillRect(w / 2 - 20 + i * 11, h - 24, 7, 4);
  g.fillStyle = '#1a1e2c'; for (const x of [34, w - 52]) { rr(g, x, 24, 18, 10, 2); g.fill(); g.strokeStyle = '#4a5578'; g.stroke(); }
  g.strokeStyle = '#8a94b4'; g.lineWidth = 2; g.beginPath(); g.moveTo(w - 40, 14); g.lineTo(w - 40, -0); g.stroke(); glowDot(g, w - 40, 6, 7, 'rgba(53,224,255,.9)');
  glowDot(g, 26, h - 40, 10, 'rgba(88,224,138,.7)'); glowDot(g, w - 26, h - 40, 10, 'rgba(255,179,71,.7)');
}
function drawBench(g, w, h) {
  g.fillStyle = 'rgba(0,0,0,.4)'; ell(g, w / 2, h - 5, w * 0.45, 6); g.fill();
  g.fillStyle = '#5a3a1f'; rr(g, 4, 12, w - 8, 18, 3); g.fill(); g.fillStyle = '#7a5530'; g.fillRect(4, 12, w - 8, 5);
  g.fillStyle = '#2a2d38'; g.fillRect(8, 28, 6, 14); g.fillRect(w - 14, 28, 6, 14);
  g.fillStyle = '#9aa4b8'; g.fillRect(12, 6, 14, 6); g.fillStyle = '#ffb347'; g.fillRect(34, 8, 10, 4); glowDot(g, w - 14, 8, 8, 'rgba(255,200,90,.7)');
}

// ---------------------------------------------------------------- structures (32x32)
const ST = {
  barricade(g) { g.fillStyle = '#4a2f18'; g.fillRect(2, 4, 28, 24); for (let i = 0; i < 3; i++) { g.fillStyle = lin(g, 0, 4 + i * 8, 0, 11 + i * 8, [[0, '#a8743a'], [1, '#6a4521']]); g.fillRect(2, 4 + i * 8, 28, 7); } g.strokeStyle = '#2a1a0c'; g.lineWidth = 1.5; g.strokeRect(2, 4, 28, 24); g.fillStyle = '#cfd6e2'; for (const [x, y] of [[5, 7], [26, 7], [5, 23], [26, 23]]) g.fillRect(x, y, 2, 2); g.strokeStyle = '#8a5a2a'; g.beginPath(); g.moveTo(3, 6); g.lineTo(29, 26); g.stroke(); },
  wall(g) { g.fillStyle = lin(g, 0, 0, 32, 32, [[0, '#8a93ad'], [1, '#3a4054']]); rr(g, 1, 1, 30, 30, 3); g.fill(); g.strokeStyle = '#1a1d27'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#ffb347'; for (let i = 0; i < 4; i++) poly(g, [3 + i * 7, 29, 8 + i * 7, 29, 12 + i * 7, 25, 7 + i * 7, 25]), g.fill(); g.fillStyle = '#d7deea'; for (const [x, y] of [[5, 5], [25, 5], [5, 17], [25, 17]]) { g.beginPath(); g.arc(x + 1, y + 1, 1.6, 0, 7); g.fill(); } },
  fence(g, w, h, on) { g.fillStyle = '#1c202c'; g.fillRect(0, 26, 32, 5); for (const x of [3, 25]) { g.fillStyle = lin(g, x, 0, x + 5, 0, [[0, '#8a93ad'], [1, '#3a4054']]); g.fillRect(x, 3, 5, 26); g.fillStyle = on ? '#35e0ff' : '#555'; g.fillRect(x, 3, 5, 3); }
    g.strokeStyle = on ? '#9ff6ff' : '#6a7080'; g.lineWidth = 1.6; if (on) { g.shadowColor = '#35e0ff'; g.shadowBlur = 8; } for (const y of [10, 16, 22]) { g.beginPath(); g.moveTo(8, y); for (let x = 10; x < 25; x += 4) g.lineTo(x, y + (((x / 4) | 0) % 2 ? -2.5 : 2.5)); g.lineTo(25, y); g.stroke(); } g.shadowBlur = 0; },
  turretBase(g) { g.fillStyle = '#12141c'; poly(g, [9, 1, 23, 1, 31, 9, 31, 23, 23, 31, 9, 31, 1, 23, 1, 9]); g.fill(); g.strokeStyle = '#4a5578'; g.lineWidth = 2; g.stroke(); g.fillStyle = lin(g, 6, 6, 26, 26, [[0, '#59607a'], [1, '#232837']]); g.beginPath(); g.arc(16, 16, 10, 0, 7); g.fill(); g.strokeStyle = '#35e0ff'; g.lineWidth = 1.2; g.stroke(); },
  turretHead(g) { g.fillStyle = '#2a3045'; rr(g, 0, 4, 12, 12, 4); g.fill(); g.fillStyle = '#12141c'; rr(g, 8, 6, 22, 8, 2); g.fill(); g.fillStyle = '#ffb347'; g.fillRect(28, 7, 4, 6); g.strokeStyle = '#6a7390'; g.lineWidth = 1.2; rr(g, 0, 4, 12, 12, 4); g.stroke(); g.fillStyle = '#35e0ff'; g.fillRect(3, 8, 4, 4); },
  spikes(g) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(2, 2, 28, 28); g.fillStyle = '#3a2a1c'; g.fillRect(2, 2, 28, 28); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const cx = 7 + x * 9, cy = 7 + y * 9; g.fillStyle = lin(g, cx - 4, cy, cx + 4, cy, [[0, '#e2e8f0'], [1, '#6a7388']]); poly(g, [cx, cy - 6, cx + 4, cy + 4, cx - 4, cy + 4]); g.fill(); } },
  mine(g, w, h, on) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(16, 17, 12, 0, 7); g.fill(); g.fillStyle = lin(g, 6, 6, 26, 26, [[0, '#5a6078'], [1, '#232837']]); g.beginPath(); g.arc(16, 16, 11, 0, 7); g.fill(); g.strokeStyle = '#8791ad'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#ffb347'; g.fillRect(8, 15, 16, 2); g.fillRect(15, 8, 2, 16); if (on) glowDot(g, 16, 16, 10, 'rgba(255,40,60,.9)'); g.fillStyle = on ? '#ff3b4e' : '#5a1a22'; g.beginPath(); g.arc(16, 16, 3, 0, 7); g.fill(); },
  light(g) { g.fillStyle = 'rgba(0,0,0,.35)'; ell(g, 17, 27, 12, 5); g.fill(); g.fillStyle = lin(g, 0, 0, 32, 0, [[0, '#8a93ad'], [1, '#3a4054']]); poly(g, [8, 30, 24, 30, 20, 12, 12, 12]); g.fill(); g.strokeStyle = '#1a1d27'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#2a3045'; rr(g, 5, 3, 22, 12, 4); g.fill(); g.stroke(); glowDot(g, 16, 9, 12, 'rgba(255,240,180,.9)'); g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(16, 9, 4, 0, 7); g.fill(); },
  med(g) { g.fillStyle = lin(g, 0, 0, 0, 32, [[0, '#e8edf5'], [1, '#9aa4b8']]); rr(g, 2, 2, 28, 28, 4); g.fill(); g.strokeStyle = '#4a5578'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#d6263a'; g.fillRect(13, 6, 6, 20); g.fillRect(6, 13, 20, 6); glowDot(g, 26, 6, 5, 'rgba(88,224,138,.9)'); },
  storage(g) { g.fillStyle = lin(g, 0, 0, 0, 32, [[0, '#6a7a52'], [1, '#2f3a26']]); rr(g, 1, 3, 30, 26, 2); g.fill(); g.strokeStyle = '#1a2014'; g.lineWidth = 1.5; g.stroke(); g.strokeStyle = 'rgba(0,0,0,.4)'; for (let x = 6; x < 30; x += 5) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x, 28); g.stroke(); } g.fillStyle = '#ffb347'; g.fillRect(12, 13, 8, 6); g.fillStyle = '#2a2d38'; g.fillRect(14, 15, 4, 3); },
  repair(g) { g.fillStyle = '#232837'; rr(g, 2, 2, 28, 28, 4); g.fill(); g.strokeStyle = '#ffb347'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#ffb347'; g.beginPath(); g.arc(16, 16, 8, 0, 7); g.fill(); g.fillStyle = '#232837'; g.beginPath(); g.arc(16, 16, 3.5, 0, 7); g.fill(); g.strokeStyle = '#ffb347'; g.lineWidth = 4; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.beginPath(); g.moveTo(16 + Math.cos(a) * 8, 16 + Math.sin(a) * 8); g.lineTo(16 + Math.cos(a) * 12, 16 + Math.sin(a) * 12); g.stroke(); } },
};

// ---------------------------------------------------------------- UI icons (32x32)
const ICON = {
  wood(g) { g.save(); g.translate(16, 16); g.rotate(-0.5); g.fillStyle = lin(g, 0, -6, 0, 6, [[0, '#c48a4a'], [1, '#7a4f25']]); rr(g, -13, -5, 26, 10, 4); g.fill(); g.fillStyle = '#e0b377'; g.beginPath(); g.arc(13, 0, 5, 0, 7); g.fill(); g.strokeStyle = '#7a4f25'; g.beginPath(); g.arc(13, 0, 2.5, 0, 7); g.stroke(); g.restore(); g.fillStyle = '#a8743a'; rr(g, 4, 20, 22, 7, 3); g.fill(); },
  metal(g) { g.fillStyle = lin(g, 4, 6, 28, 26, [[0, '#d7deea'], [1, '#6a7388']]); poly(g, [4, 22, 10, 8, 28, 8, 24, 24]); g.fill(); g.strokeStyle = '#3a4054'; g.lineWidth = 1.5; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.moveTo(11, 11); g.lineTo(26, 11); g.stroke(); g.fillStyle = '#8a93ad'; poly(g, [4, 22, 24, 24, 20, 28, 6, 27]); g.fill(); },
  batteries(g) { g.fillStyle = '#1c202c'; rr(g, 8, 5, 16, 24, 3); g.fill(); g.fillStyle = lin(g, 8, 0, 24, 0, [[0, '#ffe066'], [1, '#d99a14']]); rr(g, 9, 8, 14, 20, 2); g.fill(); g.fillStyle = '#8a93ad'; g.fillRect(12, 2, 8, 4); g.fillStyle = '#12141c'; poly(g, [17, 11, 12, 18, 16, 18, 14, 25, 21, 16, 17, 16]); g.fill(); },
  components(g) { g.fillStyle = '#0f4a36'; rr(g, 3, 5, 26, 22, 3); g.fill(); g.strokeStyle = '#35e0ff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(6, 12); g.lineTo(14, 12); g.lineTo(18, 18); g.lineTo(26, 18); g.moveTo(6, 22); g.lineTo(12, 22); g.stroke(); g.fillStyle = '#1a1d27'; g.fillRect(14, 8, 9, 7); g.fillStyle = '#ffb347'; g.fillRect(8, 8, 3, 3); g.fillStyle = '#d7deea'; for (let i = 0; i < 3; i++) g.fillRect(15 + i * 3, 7, 1, 1); },
  food(g) { g.fillStyle = lin(g, 0, 6, 0, 28, [[0, '#d4d9e4'], [1, '#7f8aa0']]); rr(g, 6, 6, 20, 22, 3); g.fill(); g.fillStyle = '#e0562a'; g.fillRect(6, 12, 20, 10); g.fillStyle = '#fff'; g.fillRect(9, 15, 14, 4); g.fillStyle = '#e0562a'; g.fillRect(11, 16, 10, 2); g.strokeStyle = '#3a4054'; g.lineWidth = 1.2; rr(g, 6, 6, 20, 22, 3); g.stroke(); },
  medkits(g) { g.fillStyle = lin(g, 0, 6, 0, 28, [[0, '#f2f4f8'], [1, '#b6bfd0']]); rr(g, 4, 9, 24, 18, 3); g.fill(); g.strokeStyle = '#3a4054'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#8a93ad'; rr(g, 11, 4, 10, 6, 2); g.fill(); g.fillStyle = '#d6263a'; g.fillRect(14, 12, 4, 12); g.fillRect(10, 16, 12, 4); },
  fuel(g) { g.fillStyle = lin(g, 6, 0, 26, 0, [[0, '#3fc86f'], [1, '#17693a']]); rr(g, 6, 8, 18, 21, 4); g.fill(); g.strokeStyle = '#0d3a20'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#2a2d38'; g.fillRect(9, 4, 8, 5); g.fillRect(17, 3, 7, 3); g.fillStyle = '#e8ffe8'; poly(g, [15, 13, 20, 20, 15, 25, 10, 20]); g.fill(); },
};

// ---------------------------------------------------------------- generation pipeline
export function buildTasks(scene) {
  const T = [];
  const add = (label, fn) => T.push({ label, fn });

  add('Painting survivor...', () => {
    frames(scene, 'player', 48, 48, 10, (g, i) => drawPlayer(g, i, false));
    tex(scene, 'player_dead', 48, 48, (g) => drawPlayer(g, 0, true));
    for (const k of ['pipe', 'knife', 'pistol', 'shotgun', 'rifle', 'energy']) tex(scene, 'w_' + k, 48, 22, (g) => drawWeapon(g, k), true);
  });
  add('Assembling NEXUS machines...', () => {
    frames(scene, 'scout', 40, 40, 4, drawScout);
    frames(scene, 'hunter', 52, 52, 4, drawHunter);
    frames(scene, 'tank', 80, 80, 4, drawTank);
    frames(scene, 'drone', 56, 56, 4, drawDrone);
    frames(scene, 'assassin', 48, 48, 4, drawAssassin);
    frames(scene, 'guardian', 180, 180, 4, drawGuardian);
  });
  add('Projectiles & effects...', () => {
    tex(scene, 'bullet', 18, 6, (g) => { g.fillStyle = lin(g, 0, 0, 18, 0, [[0, 'rgba(255,200,80,0)'], [0.7, '#ffd36a'], [1, '#fff']]); rr(g, 0, 1, 18, 4, 2); g.fill(); });
    tex(scene, 'plasma', 26, 12, (g) => { glowDot(g, 13, 6, 12, 'rgba(53,224,255,.6)'); g.fillStyle = lin(g, 0, 0, 26, 0, [[0, 'rgba(53,224,255,0)'], [1, '#e8ffff']]); rr(g, 0, 3, 26, 6, 3); g.fill(); });
    tex(scene, 'ebullet', 18, 18, (g) => { glowDot(g, 9, 9, 9, 'rgba(255,50,70,.8)'); g.fillStyle = '#ff6a7a'; g.beginPath(); g.arc(9, 9, 4, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(8, 8, 1.6, 0, 7); g.fill(); });
    tex(scene, 'glow', 128, 128, (g) => { glowDot(g, 64, 64, 64, 'rgba(255,255,255,1)'); });
    tex(scene, 'cone', 360, 200, (g) => {
      for (let k = 0; k < 4; k++) { const sp = 78 - k * 16; g.save(); g.beginPath(); g.moveTo(0, 100); g.lineTo(360, 100 - sp); g.lineTo(360, 100 + sp); g.closePath(); g.clip(); g.fillStyle = rad(g, 0, 100, 0, 360, [[0, 'rgba(255,240,200,.16)'], [1, 'rgba(255,240,200,0)']]); g.fillRect(0, 0, 360, 200); g.restore(); }
    });
    tex(scene, 'spark', 12, 12, (g) => { g.fillStyle = rad(g, 6, 6, 0, 6, [[0, '#fff'], [0.4, '#ffd36a'], [1, 'rgba(255,100,0,0)']]); g.fillRect(0, 0, 12, 12); });
    tex(scene, 'smoke', 48, 48, (g) => { g.fillStyle = rad(g, 24, 24, 0, 24, [[0, 'rgba(180,180,190,.55)'], [1, 'rgba(120,120,130,0)']]); g.fillRect(0, 0, 48, 48); });
    tex(scene, 'debris', 6, 6, (g) => { g.fillStyle = '#8a93ad'; g.fillRect(0, 0, 6, 4); g.fillStyle = '#ff3b4e'; g.fillRect(4, 4, 2, 2); });
    tex(scene, 'casing', 5, 3, (g) => { g.fillStyle = '#f5c74d'; g.fillRect(0, 0, 4, 2); g.fillStyle = '#a67617'; g.fillRect(4, 0, 1, 2); });
    tex(scene, 'scorch', 64, 48, (g) => { g.fillStyle = rad(g, 32, 24, 4, 30, [[0, 'rgba(8,8,10,.7)'], [0.6, 'rgba(20,14,10,.4)'], [1, 'rgba(0,0,0,0)']]); ell(g, 32, 24, 28, 20); g.fill(); });
    tex(scene, 'dust', 10, 10, (g) => { g.fillStyle = rad(g, 5, 5, 0, 5, [[0, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(0, 0, 10, 10); });
    tex(scene, 'ring', 128, 128, (g) => { g.strokeStyle = rad(g, 64, 64, 40, 64, [[0, 'rgba(255,255,255,0)'], [0.9, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]); g.lineWidth = 14; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke(); });
    tex(scene, 'px', 2, 2, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 2, 2); });
    tex(scene, 'shadow', 64, 32, (g) => { g.fillStyle = rad(g, 32, 16, 0, 30, [[0, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]); ell(g, 32, 16, 30, 14); g.fill(); });
    tex(scene, 'vignette', 256, 256, (g) => { g.fillStyle = rad(g, 128, 128, 70, 190, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.78)']]); g.fillRect(0, 0, 256, 256); });
    tex(scene, 'marker', 24, 28, (g) => { glowDot(g, 12, 12, 12, 'rgba(255,179,71,.6)'); g.fillStyle = '#ffb347'; poly(g, [12, 2, 22, 12, 12, 22, 2, 12]); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#12141c'; g.fillRect(11, 7, 2, 7); g.fillRect(11, 16, 2, 2); });
    tex(scene, 'ghost_ok', 32, 32, (g) => { g.fillStyle = 'rgba(88,224,138,.35)'; g.fillRect(0, 0, 32, 32); g.strokeStyle = '#58e08a'; g.lineWidth = 2; g.strokeRect(1, 1, 30, 30); });
    tex(scene, 'ghost_bad', 32, 32, (g) => { g.fillStyle = 'rgba(255,59,78,.35)'; g.fillRect(0, 0, 32, 32); g.strokeStyle = '#ff3b4e'; g.lineWidth = 2; g.strokeRect(1, 1, 30, 30); });
  });
  add('Rebuilding the ruined city...', () => {
    tex(scene, 'ground', 256, 256, drawGround);
    tex(scene, 'road_h', 256, 128, (g, w, h) => drawRoad(g, w, h, false));
    tex(scene, 'road_v', 128, 256, (g, w, h) => drawRoad(g, w, h, true));
    tex(scene, 'plaza', 128, 128, drawPlaza);
    for (let i = 0; i < 4; i++) tex(scene, 'rubble' + i, 64, 48, (g, w, h) => drawRubble(g, w, h, 100 + i * 7));
    tex(scene, 'crater', 96, 64, (g) => { g.fillStyle = rad(g, 48, 32, 8, 46, [[0, 'rgba(0,0,0,.7)'], [0.7, 'rgba(10,10,14,.5)'], [1, 'rgba(0,0,0,0)']]); ell(g, 48, 32, 46, 28); g.fill(); g.strokeStyle = 'rgba(255,120,40,.25)'; g.lineWidth = 2; ell(g, 48, 32, 30, 18); g.stroke(); });
    ['#7a2a22', '#2a4a6a', '#6a6a2a', '#3a3a46'].forEach((c, i) => tex(scene, 'car' + i, 70, 36, (g, w, h) => drawCar(g, w, h, c)));
    tex(scene, 'barrel', 20, 22, (g) => { g.fillStyle = lin(g, 0, 0, 20, 0, [[0, '#a8431f'], [1, '#5a2310']]); rr(g, 2, 3, 16, 17, 4); g.fill(); g.strokeStyle = '#2a1008'; g.stroke(); g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(2, 9, 16, 2); });
    tex(scene, 'puddle', 56, 36, (g) => { g.fillStyle = rad(g, 28, 18, 4, 26, [[0, 'rgba(18,24,40,.65)'], [0.7, 'rgba(25,38,65,.45)'], [1, 'rgba(0,0,0,0)']]); ell(g, 28, 18, 24, 14); g.fill(); g.strokeStyle = 'rgba(90,150,210,.22)'; g.lineWidth = 1; ell(g, 24, 16, 15, 7); g.stroke(); });
    tex(scene, 'weeds', 36, 36, (g) => { const r = mulberry32(44); for (let i = 0; i < 8; i++) { const a = r() * 6.28, l = 6 + r() * 9; g.strokeStyle = i % 2 ? '#3b593a' : '#2a402c'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(18, 18); g.lineTo(18 + Math.cos(a) * l, 18 + Math.sin(a) * l); g.stroke(); } });
    tex(scene, 'barrier', 48, 18, (g) => { g.fillStyle = 'rgba(0,0,0,.4)'; rr(g, 3, 5, 44, 12, 3); g.fill(); g.fillStyle = lin(g, 0, 2, 0, 14, [[0, '#7c8599'], [1, '#3d4352']]); rr(g, 2, 2, 44, 12, 3); g.fill(); g.fillStyle = '#ffb347'; for (let x = 6; x < 42; x += 12) g.fillRect(x, 3, 6, 4); });
    tex(scene, 'lamp', 20, 56, drawLamp);
    [['OPEN', '#ff3b4e'], ['BAR', '#35e0ff'], ['HOTEL', '#ff4fd8'], ['24H', '#58e08a']].forEach(([t, c], i) => tex(scene, 'neon' + i, 100, 36, (g, w, h) => drawNeon(g, w, h, t, c)));
    for (let i = 0; i < 3; i++) tex(scene, 'sky' + i, 150 + i * 24, 250 + i * 28, (g, w, h) => drawSky(g, w, h, 50 + i * 9));
    for (const k of Object.keys(BLD)) tex(scene, 'b_' + k, ...(LOOT[k] ? LOOT[k].size : [100, 90]), (g, w, h) => drawBuilding(g, w, h, BLD[k]));
    tex(scene, 'b_wreck', 96, 56, drawWreck);
    tex(scene, 'bunker', 190, 130, drawBunker);
    tex(scene, 'workbench', 64, 44, drawBench);
  });
  add('Fortifying structures...', () => {
    for (const k of ['barricade', 'wall', 'spikes', 'light', 'med', 'storage', 'repair']) tex(scene, 'st_' + k, 32, 32, (g, w, h) => ST[k](g, w, h), true);
    tex(scene, 'st_fence', 32, 32, (g, w, h) => ST.fence(g, w, h, true), true);
    tex(scene, 'st_fence_off', 32, 32, (g, w, h) => ST.fence(g, w, h, false));
    tex(scene, 'st_turret', 32, 32, (g) => { ST.turretBase(g); }, true);
    tex(scene, 'st_turret_head', 34, 20, (g) => ST.turretHead(g));
    tex(scene, 'st_mine', 32, 32, (g, w, h) => ST.mine(g, w, h, true), true);
    tex(scene, 'st_mine_off', 32, 32, (g, w, h) => ST.mine(g, w, h, false));
  });
  add('Packing supplies...', () => {
    for (const k of Object.keys(ICON)) tex(scene, 'ic_' + k, 32, 32, (g) => ICON[k](g), true);
    // menu silhouettes
    for (let L = 0; L < 3; L++) tex(scene, 'sil' + L, 1024, 360, (g, w, h) => {
      const r = mulberry32(900 + L * 13); const col = ['#0c0f1c', '#0a0c16', '#06070d'][L];
      let x = -20; while (x < w) { const bw = 50 + r() * 90, bh = 90 + r() * (180 + L * 40); g.fillStyle = col; g.fillRect(x, h - bh, bw, bh);
        if (r() < 0.5) g.fillRect(x + bw * 0.4, h - bh - 30, 4, 30);
        for (let k = 0; k < 14; k++) if (r() < 0.25) { g.fillStyle = ['rgba(255,179,71,.6)', 'rgba(53,224,255,.55)', 'rgba(255,59,78,.5)'][Math.floor(r() * 3)]; g.fillRect(x + 6 + r() * (bw - 14), h - bh + 10 + r() * (bh - 20), 4, 6); }
        x += bw + r() * 12; }
    });
    tex(scene, 'menu_sky', 4, 512, (g, w, h) => { g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#07081a'], [0.55, '#241338'], [0.85, '#6a2440'], [1, '#c4532b']]); g.fillRect(0, 0, w, h); });
  });
  return T;
}

export function createAnimations(scene) {
  const a = scene.anims;
  const mkAnim = (key, tkey, fr, rate) => { if (!a.exists(key)) a.create({ key, frames: fr.map((f) => ({ key: tkey, frame: f })), frameRate: rate, repeat: -1 }); };
  mkAnim('p_walk', 'player', [0, 1, 2, 3, 4, 5, 6, 7], 13);
  mkAnim('p_idle', 'player', [8, 9], 2);
  mkAnim('scout_walk', 'scout', [0, 1, 2, 3], 12);
  mkAnim('hunter_walk', 'hunter', [0, 1, 2, 3], 8);
  mkAnim('tank_walk', 'tank', [0, 1, 2, 3], 6);
  mkAnim('drone_walk', 'drone', [0, 1, 2, 3], 24);
  mkAnim('assassin_walk', 'assassin', [0, 1, 2, 3], 12);
  mkAnim('guardian_walk', 'guardian', [0, 1, 2, 3], 4);
}
