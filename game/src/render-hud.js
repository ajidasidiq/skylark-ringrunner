// Heads-up display: compass ribbon, speed and altitude tapes, mission card,
// throttle / fuel / hull bars, a coast minimap, warnings and the screens
// that bookend a sortie (title, pause, debrief).
import { clamp, formatClock } from './math.js';
import { heightAt } from './terrain.js';
import { objectiveLine } from './missions.js';

const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
function panel(ctx, x, y, w, h, alpha = 0.52) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fillStyle = `rgba(10,18,30,${alpha})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,224,160,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}
export function headingDegrees(plane) {
  return ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
}

export function drawHud(ctx, W, H, state) {
  const { plane, mission, progress, score, combo, timeLeft, view } = state;
  const s = H / 480;
  drawCompass(ctx, W, plane, s);
  if (view === 'chase') {
    drawTape(ctx, 26 * s, H * 0.30, 74 * s, H * 0.40, plane.speed * 1.944, 10, 'KT', '#ffd98a', s);
    drawTape(ctx, W - 100 * s, H * 0.30, 74 * s, H * 0.40, Math.max(0, plane.y * 3.281), 100, 'FT', '#a8e6ff', s);
  }
  // Mission card, top-left.
  panel(ctx, 16 * s, 14 * s, 330 * s, 86 * s);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd98a';
  ctx.font = `800 ${17 * s}px ${FONT}`;
  ctx.fillText(mission.name.toUpperCase(), 30 * s, 40 * s);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${16.5 * s}px ${FONT}`;
  ctx.fillText(objectiveLine(mission, progress), 30 * s, 64 * s);
  ctx.fillStyle = 'rgba(220,235,250,0.85)';
  ctx.font = `600 ${13.5 * s}px ${FONT}`;
  const target = state.nextTarget;
  ctx.fillText(target ? `Next mark ${Math.round(target.dist)} m ${target.arrow}` : 'All marks done — come home', 30 * s, 86 * s);
  // Score card, top-right.
  panel(ctx, W - 236 * s, 14 * s, 220 * s, 86 * s);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${26 * s}px ${FONT}`;
  ctx.fillText(score.toLocaleString('en-US'), W - 32 * s, 46 * s);
  ctx.fillStyle = combo > 1 ? '#ffd23e' : 'rgba(220,235,250,0.8)';
  ctx.font = `700 ${15 * s}px ${FONT}`;
  ctx.fillText(combo > 1 ? `COMBO ×${combo}` : 'SCORE', W - 32 * s, 68 * s);
  ctx.fillStyle = timeLeft < 30 ? '#ff8a7a' : 'rgba(220,235,250,0.9)';
  ctx.font = `700 ${15 * s}px ${FONT}`;
  ctx.fillText(`TIME ${formatClock(timeLeft)}`, W - 32 * s, 90 * s);
  // Flight data strip: altitude, speed, heading, vertical speed, G.
  // (In the cockpit the gauges carry this, so the strip steps aside.)
  const agl = clamp((plane.y - heightAt(plane.x, plane.z)) * 3.281, 0, Math.max(0, plane.y * 3.281));
  if (view !== 'cockpit') panel(ctx, W / 2 - 272 * s, H - 52 * s, 544 * s, 38 * s, 0.46);
  ctx.textAlign = 'center';
  ctx.font = `800 ${16 * s}px ${FONT}`;
  const cells = [
    [`ALT ${Math.round(plane.y * 3.281)} FT`, '#a8e6ff'],
    [`SPD ${Math.round(plane.speed * 1.944)} KT`, '#ffd98a'],
    [`HDG ${String(Math.round(headingDegrees(plane))).padStart(3, '0')}°`, '#ffffff'],
    [`AGL ${Math.round(agl)} FT`, agl < 120 && !plane.onGround ? '#ff8a7a' : '#b8f0c0'],
    [`${plane.vy >= 0 ? '+' : ''}${Math.round(plane.vy * 196.85)} FPM`, '#e6d7ff'],
    [`${plane.gForce.toFixed(1)} G`, '#ffd0e0'],
  ];
  if (view !== 'cockpit') {
    cells.forEach(([text, color], i) => {
      ctx.fillStyle = color;
      ctx.fillText(text, W / 2 - 226 * s + i * 90 * s, H - 27 * s);
    });
    drawBars(ctx, s, H, plane);
    drawMinimap(ctx, W, H, s, state);
  }
  drawReticle(ctx, W, H, plane, s);
  drawWarnings(ctx, W, H, state, s);
  if (state.banner && state.bannerT > 0) drawBanner(ctx, W, H, state, s);
}

function drawCompass(ctx, W, plane, s) {
  const w = 420 * s, x = W / 2 - w / 2, y = 14 * s, h = 40 * s;
  panel(ctx, x, y, w, h, 0.5);
  const deg = headingDegrees(plane);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const bearing = Math.round((deg + d) / 5) * 5;
    const off = (bearing - deg) * (w / 110);
    const bx = W / 2 + off;
    const norm = ((bearing % 360) + 360) % 360;
    const major = norm % 45 === 0;
    ctx.strokeStyle = major ? '#ffd98a' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath(); ctx.moveTo(bx, y + h - 4 * s); ctx.lineTo(bx, y + h - (major ? 15 : 9) * s); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[norm];
      ctx.fillStyle = norm === 0 ? '#ff8a7a' : '#ffffff';
      ctx.font = `800 ${15 * s}px ${FONT}`;
      ctx.fillText(label, bx, y + 19 * s);
    }
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(W / 2, y + h + 2); ctx.lineTo(W / 2 - 8 * s, y + h + 13 * s); ctx.lineTo(W / 2 + 8 * s, y + h + 13 * s);
  ctx.closePath(); ctx.fillStyle = '#ffd23e'; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${14 * s}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(deg)).padStart(3, '0')}°`, W / 2, y + h + 29 * s);
}

function drawTape(ctx, x, y, w, h, value, step, unit, color, s) {
  panel(ctx, x, y, w, h, 0.48);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  const pxPerUnit = h / (step * 6);
  const first = Math.floor((value - step * 3) / step) * step;
  ctx.textAlign = 'center';
  for (let v = first; v <= value + step * 3; v += step) {
    if (v < 0) continue;
    const ty = y + h / 2 - (v - value) * pxPerUnit;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x + w - 14 * s, ty); ctx.lineTo(x + w - 5 * s, ty); ctx.stroke();
    ctx.fillStyle = 'rgba(235,244,252,0.9)';
    ctx.font = `600 ${12.5 * s}px ${FONT}`;
    ctx.fillText(String(v), x + w / 2 - 6 * s, ty + 4 * s);
  }
  ctx.restore();
  // Current-value window.
  ctx.beginPath();
  ctx.roundRect(x + 4 * s, y + h / 2 - 17 * s, w - 8 * s, 34 * s, 7);
  ctx.fillStyle = 'rgba(8,14,24,0.92)'; ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = `800 ${19 * s}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), x + w / 2, y + h / 2 + 2 * s);
  ctx.font = `700 ${10.5 * s}px ${FONT}`;
  ctx.fillText(unit, x + w / 2, y + h / 2 + 15 * s);
}

function drawBars(ctx, s, H, plane) {
  const x = 18 * s, w = 196 * s;
  const rows = [
    ['THROTTLE', plane.throttle * 100, '#ffd23e'],
    ['FUEL', plane.fuel, plane.fuel < 22 ? '#ff6b5e' : '#ffb03a'],
    ['HULL', plane.hull, plane.hull < 35 ? '#ff6b5e' : '#54e39a'],
  ];
  panel(ctx, x, H - 132 * s, w + 24 * s, 116 * s, 0.48);
  rows.forEach(([label, value, color], i) => {
    const y = H - 104 * s + i * 34 * s;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(235,244,252,0.92)';
    ctx.font = `700 ${12 * s}px ${FONT}`;
    ctx.fillText(label, x + 12 * s, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = color;
    ctx.fillText(`${Math.round(value)}%`, x + w + 12 * s, y);
    ctx.beginPath(); ctx.roundRect(x + 12 * s, y + 5 * s, w, 9 * s, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
    ctx.beginPath(); ctx.roundRect(x + 12 * s, y + 5 * s, w * clamp(value / 100, 0, 1), 9 * s, 4);
    ctx.fillStyle = color; ctx.fill();
  });
  ctx.textAlign = 'left';
  ctx.font = `700 ${12 * s}px ${FONT}`;
  ctx.fillStyle = plane.gear ? '#9fe8a8' : 'rgba(220,235,250,0.6)';
  ctx.fillText(plane.gear ? 'GEAR DOWN' : 'GEAR UP', x + 12 * s, H - 24 * s);
  ctx.fillStyle = plane.flaps ? '#ffd98a' : 'rgba(220,235,250,0.6)';
  ctx.fillText(plane.flaps ? 'FLAPS' : 'CLEAN', x + 118 * s, H - 24 * s);
}

function drawMinimap(ctx, W, H, s, state) {
  const size = 148 * s, x = W - size - 16 * s, y = H - size - 16 * s;
  panel(ctx, x, y, size, size, 0.55);
  const scale = size / 3400;
  const toMap = (wx, wz) => [x + size / 2 + wx * scale, y + size / 2 + wz * scale];
  // Coast blobs sampled from the real heightfield.
  for (let gz = -16; gz <= 16; gz++) {
    for (let gx = -16; gx <= 16; gx++) {
      const wx = gx * 105, wz = gz * 105 - 200;
      const h = heightAt(wx, wz);
      if (h < 1) continue;
      const [mx, my] = toMap(wx, wz);
      ctx.fillStyle = h > 60 ? 'rgba(190,178,160,0.9)' : 'rgba(96,168,96,0.85)';
      ctx.fillRect(mx - 2.6 * s, my - 2.6 * s, 5.2 * s, 5.2 * s);
    }
  }
  // Runway.
  const [rx, ry] = toMap(0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(rx - 2 * s, ry - 11 * s, 4 * s, 22 * s);
  // Rings: active gold and pulsing, upcoming pale.
  state.world.rings.forEach((ring) => {
    const [mx, my] = toMap(ring.x, ring.z);
    if (mx < x || mx > x + size || my < y || my > y + size) return;
    const active = ring.index === state.activeRing;
    ctx.beginPath();
    ctx.arc(mx, my, (active ? 5.5 + Math.sin(state.time * 5) * 1.4 : 3) * s, 0, Math.PI * 2);
    ctx.fillStyle = ring.taken ? 'rgba(120,220,150,0.5)' : active ? '#ffd23e' : 'rgba(255,255,255,0.75)';
    ctx.fill();
  });
  // Aircraft arrow.
  const [px, py] = toMap(state.plane.x, state.plane.z);
  ctx.save();
  ctx.translate(clamp(px, x + 8, x + size - 8), clamp(py, y + 8, y + size - 8));
  ctx.rotate(state.plane.heading);
  ctx.beginPath();
  ctx.moveTo(0, -9 * s); ctx.lineTo(6 * s, 7 * s); ctx.lineTo(0, 3.5 * s); ctx.lineTo(-6 * s, 7 * s);
  ctx.closePath(); ctx.fillStyle = '#ffdf6b'; ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,0,0.7)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(235,244,252,0.9)';
  ctx.font = `700 ${11 * s}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('AMBER COAST', x + 9 * s, y + 16 * s);
  ctx.textAlign = 'right';
  ctx.fillText('N ↑', x + size - 9 * s, y + 16 * s);
}

function drawReticle(ctx, W, H, plane, s) {
  const cx = W / 2, cy = H * 0.46;
  ctx.strokeStyle = 'rgba(160,255,190,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 17 * s, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 34 * s, cy); ctx.lineTo(cx - 20 * s, cy);
  ctx.moveTo(cx + 20 * s, cy); ctx.lineTo(cx + 34 * s, cy);
  ctx.moveTo(cx, cy - 30 * s); ctx.lineTo(cx, cy - 20 * s);
  ctx.stroke();
  // Flight-path marker drifts with pitch and roll.
  const fx = cx + plane.roll * 46 * s, fy = cy - plane.pitch * 90 * s;
  ctx.strokeStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(fx, fy, 8 * s, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx - 20 * s, fy); ctx.lineTo(fx - 9 * s, fy);
  ctx.moveTo(fx + 9 * s, fy); ctx.lineTo(fx + 20 * s, fy);
  ctx.moveTo(fx, fy - 14 * s); ctx.lineTo(fx, fy - 9 * s);
  ctx.stroke();
}

function drawWarnings(ctx, W, H, state, s) {
  const { plane } = state;
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL — NOSE DOWN, ADD POWER', '#ff5040']);
  if (plane.fuel <= 0 && !plane.onGround) warnings.push(['ENGINE OUT — GLIDE TO THE STRIP', '#ff5040']);
  else if (plane.fuel < 18) warnings.push(['LOW FUEL', '#ffb03a']);
  const agl = plane.y - heightAt(plane.x, plane.z);
  if (!plane.onGround && agl < 26 && plane.vy < -4) warnings.push(['PULL UP — TERRAIN', '#ff5040']);
  if (plane.hull < 35) warnings.push(['HULL CRITICAL', '#ff8a7a']);
  warnings.slice(0, 2).forEach(([text, color], i) => {
    const blink = Math.sin(state.time * 7) > -0.35;
    if (!blink) return;
    ctx.font = `800 ${19 * s}px ${FONT}`;
    const w = ctx.measureText(text).width + 36 * s;
    panel(ctx, W / 2 - w / 2, H * 0.60 + i * 42 * s, w, 34 * s, 0.62);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(text, W / 2, H * 0.60 + i * 42 * s + 24 * s);
  });
}

function drawBanner(ctx, W, H, state, s) {
  const alpha = clamp(state.bannerT, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = `900 ${40 * s}px ${FONT}`;
  ctx.lineWidth = 7 * s;
  ctx.strokeStyle = 'rgba(20,26,40,0.75)';
  ctx.strokeText(state.banner, W / 2, H * 0.30);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(state.banner, W / 2, H * 0.30);
  if (state.bannerSub) {
    ctx.font = `700 ${18 * s}px ${FONT}`;
    ctx.strokeText(state.bannerSub, W / 2, H * 0.30 + 32 * s);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.bannerSub, W / 2, H * 0.30 + 32 * s);
  }
  ctx.restore();
}

export function drawTitleScreen(ctx, W, H, state) {
  const s = H / 480;
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(8,16,34,0.42)');
  shade.addColorStop(0.55, 'rgba(8,16,34,0.10)');
  shade.addColorStop(1, 'rgba(8,16,34,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = `900 ${76 * s}px ${FONT}`;
  ctx.lineWidth = 10 * s;
  ctx.strokeStyle = 'rgba(24,20,40,0.8)';
  ctx.strokeText('SKYLARK', W / 2, H * 0.205);
  const titleGrad = ctx.createLinearGradient(0, H * 0.08, 0, H * 0.22);
  titleGrad.addColorStop(0, '#fff3c4'); titleGrad.addColorStop(0.55, '#ffd23e'); titleGrad.addColorStop(1, '#ff8a3c');
  ctx.fillStyle = titleGrad;
  ctx.fillText('SKYLARK', W / 2, H * 0.205);
  ctx.font = `800 ${21 * s}px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(24,20,40,0.7)'; ctx.lineWidth = 5 * s;
  const sub = 'R I N G R U N N E R   O F   T H E   A M B E R   C O A S T';
  ctx.strokeText(sub, W / 2, H * 0.265);
  ctx.fillText(sub, W / 2, H * 0.265);
  // Mission picker.
  state.missions.forEach((m, i) => {
    const w = 196 * s, h = 74 * s;
    const x = W / 2 + (i - 2) * (w + 12 * s) - w / 2;
    const y = H * 0.70;
    const selected = i === state.missionIndex;
    panel(ctx, x, y, w, h, selected ? 0.82 : 0.55);
    if (selected) { ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke(); }
    ctx.fillStyle = selected ? '#ffd98a' : '#ffffff';
    ctx.font = `800 ${14.5 * s}px ${FONT}`;
    ctx.fillText(m.name.replace('Sortie ', '').toUpperCase(), x + w / 2, y + 26 * s);
    ctx.fillStyle = 'rgba(225,238,250,0.88)';
    ctx.font = `600 ${12 * s}px ${FONT}`;
    ctx.fillText(`${m.phase} · ${m.weather} · ${m.rings} rings`, x + w / 2, y + 47 * s);
    ctx.fillText(state.best[i] ? `Best ${state.best[i].toLocaleString('en-US')}` : `Par ${m.par.toLocaleString('en-US')}`, x + w / 2, y + 64 * s);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${16.5 * s}px ${FONT}`;
  ctx.strokeStyle = 'rgba(24,20,40,0.75)'; ctx.lineWidth = 4.5 * s;
  const line1 = 'ENTER / TAP  take off      ← →  bank      ↑ ↓  pitch      W / S  throttle      A / D  rudder';
  const line2 = 'G gear · F flaps · C cockpit · SPACE brake · P pause · M mute · drag mouse or touch to steer';
  ctx.strokeText(line1, W / 2, H * 0.915); ctx.fillText(line1, W / 2, H * 0.915);
  ctx.font = `600 ${14.5 * s}px ${FONT}`;
  ctx.strokeText(line2, W / 2, H * 0.955); ctx.fillText(line2, W / 2, H * 0.955);
}

export function drawDebrief(ctx, W, H, state) {
  const s = H / 480;
  ctx.fillStyle = 'rgba(6,12,24,0.58)';
  ctx.fillRect(0, 0, W, H);
  const w = 560 * s, h = 330 * s, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.88);
  ctx.textAlign = 'center';
  const won = state.mode === 'complete';
  ctx.fillStyle = won ? '#ffd23e' : '#ff8a7a';
  ctx.font = `900 ${42 * s}px ${FONT}`;
  ctx.fillText(won ? 'SORTIE COMPLETE' : state.mode === 'timeout' ? 'OUT OF TIME' : 'AIRCRAFT DOWN', W / 2, y + 62 * s);
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 ${17 * s}px ${FONT}`;
  ctx.fillText(state.endReason || '', W / 2, y + 96 * s);
  const rows = [
    ['Score', state.score.toLocaleString('en-US')],
    ['Rings threaded', `${state.progress.ringsDone} / ${state.mission.rings}`],
    ['Best combo', `×${state.bestCombo}`],
    ['Fuel remaining', `${Math.round(state.plane.fuel)}%`],
    ['Hull remaining', `${Math.round(state.plane.hull)}%`],
    ['Par', state.mission.par.toLocaleString('en-US')],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 140 * s + i * 30 * s;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(220,235,250,0.85)';
    ctx.font = `600 ${16 * s}px ${FONT}`;
    ctx.fillText(label, x + 70 * s, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd98a';
    ctx.font = `800 ${17 * s}px ${FONT}`;
    ctx.fillText(value, x + w - 70 * s, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${16 * s}px ${FONT}`;
  ctx.fillText(won && state.missionIndex < 4 ? 'ENTER — next sortie      R — fly it again      ESC — hangar' : 'ENTER / R — fly again      ESC — hangar', W / 2, y + h - 24 * s);
}

export function drawPause(ctx, W, H) {
  const s = H / 480;
  ctx.fillStyle = 'rgba(6,12,24,0.5)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `900 ${48 * s}px ${FONT}`;
  ctx.fillText('PAUSED', W / 2, H * 0.44);
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 ${17 * s}px ${FONT}`;
  ctx.fillText('P resume · R restart sortie · ESC hangar · M mute', W / 2, H * 0.44 + 42 * s);
  ctx.fillText('Bank with ← →, pitch with ↑ ↓, throttle W / S, rudder A / D, gear G, flaps F, camera C', W / 2, H * 0.44 + 72 * s);
}
