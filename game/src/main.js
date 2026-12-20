// Skylark: Ringrunner of the Amber Coast — game state, sortie logic,
// collisions with rings / beacons / pickups, particles and the main loop.
import { clamp, wrapAngle } from './math.js';
import { buildWorld } from './world.js';
import { MISSIONS } from './missions.js';
import { createPlane, stepFlight } from './flight.js';
import { createCamera, makeProjector, snapCamera, updateCamera } from './camera.js';
import { drawCloudsAndLife, drawPickups, drawRain, drawRings, drawRunway, drawSky, drawTerrain, drawTowers } from './render-world.js';
import { drawChasePlane, drawCockpit } from './render-plane.js';
import { drawDebrief, drawHud, drawPause, drawTitleScreen } from './render-hud.js';
import { attachInput, createControls, drawTouchButtons } from './input.js';
import { SoundEngine } from './audio.js';
import { applyShot } from './shots.js';
import { heightAt } from './terrain.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 1280, H = 480;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const sound = new SoundEngine();
const controls = createControls();
const state = {
  mode: 'title', view: 'chase', time: 0, missionIndex: 0,
  missions: MISSIONS, mission: MISSIONS[0],
  world: buildWorld(), plane: createPlane(), cam: createCamera(),
  score: 0, combo: 0, bestCombo: 0, comboTimer: 0,
  progress: { ringsDone: 0, towersDone: 0 }, activeRing: 0,
  buzzed: new Set(), timeLeft: 240, banner: '', bannerSub: '', bannerT: 0,
  endReason: '', particles: [], trail: [], nextTarget: null,
  best: loadBest(), warnCooldown: 0, shotMode: false,
};
function loadBest() {
  try { return JSON.parse(localStorage.getItem('skylark-best') || '[]'); } catch { return []; }
}
function saveBest() {
  try { localStorage.setItem('skylark-best', JSON.stringify(state.best)); } catch { /* private mode */ }
}

state.startMission = function startMission(index, silent = false) {
  state.missionIndex = clamp(index, 0, MISSIONS.length - 1);
  state.mission = MISSIONS[state.missionIndex];
  state.world = buildWorld();
  state.plane = createPlane();
  state.plane.fuel = state.mission.fuel;
  state.score = 0; state.combo = 0; state.bestCombo = 0; state.comboTimer = 0;
  state.progress = { ringsDone: 0, towersDone: 0 };
  state.activeRing = state.mission.ringStart % state.world.rings.length;
  state.buzzed = new Set();
  state.timeLeft = state.mission.time;
  state.particles = []; state.trail = [];
  state.banner = ''; state.bannerT = 0; state.endReason = '';
  state.view = 'chase';
  snapCamera(state.cam, state.plane, state.view);
  state.refreshTarget();
  if (!silent) showBanner(state.mission.name.toUpperCase(), state.mission.brief);
};
state.refreshTarget = function refreshTarget() {
  const plane = state.plane;
  let target = null;
  if (state.progress.ringsDone < state.mission.rings) {
    const ring = state.world.rings[state.activeRing];
    target = { x: ring.x, y: ring.y, z: ring.z, kind: 'ring' };
  } else if (state.mission.towers && state.progress.towersDone < state.mission.towers) {
    let nearest = null;
    for (const t of state.world.towers) {
      if (state.buzzed.has(t)) continue;
      const d = Math.hypot(t.x - plane.x, t.z - plane.z);
      if (!nearest || d < nearest.d) nearest = { x: t.x, y: t.base + t.height, z: t.z, kind: 'tower', d };
    }
    target = nearest;
  } else {
    target = { x: 0, y: 10, z: 0, kind: 'runway' };
  }
  if (target) {
    target.dist = Math.hypot(target.x - plane.x, target.y - plane.y, target.z - plane.z);
    const bearing = Math.atan2(target.x - plane.x, -(target.z - plane.z));
    const rel = wrapAngle(bearing - plane.heading);
    target.arrow = Math.abs(rel) < 0.22 ? '▲ ahead' : rel > 0 ? '▶ right' : '◀ left';
    target.rel = rel;
  }
  state.nextTarget = target;
};
function showBanner(text, sub = '') {
  state.banner = text; state.bannerSub = sub; state.bannerT = 2.6;
}
function burst(x, y, z, colors, count, speed, life, size, gravity = -3) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.5) * 1.6;
    state.particles.push({
      x, y, z,
      vx: Math.cos(a) * Math.cos(e) * speed * (0.4 + Math.random()),
      vy: Math.sin(e) * speed + 4,
      vz: Math.sin(a) * Math.cos(e) * speed * (0.4 + Math.random()),
      life: life * (0.6 + Math.random() * 0.7), maxLife: life,
      color: colors[i % colors.length], size: size * (0.6 + Math.random()),
      gravity,
    });
  }
}
function objectivesDone() {
  return state.progress.ringsDone >= state.mission.rings &&
    (!state.mission.towers || state.progress.towersDone >= state.mission.towers);
}
function checkObjectives(dt) {
  const plane = state.plane;
  if (plane.onGround || state.mode !== 'flying') return;
  // Active ring: thread the hoop, keep the combo alive.
  if (state.progress.ringsDone < state.mission.rings) {
    const ring = state.world.rings[state.activeRing];
    const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
    if (d < ring.r + 4) {
      ring.taken = true;
      state.progress.ringsDone++;
      state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      state.comboTimer = 14;
      const gained = 500 + state.combo * 100;
      state.score += gained;
      burst(ring.x, ring.y, ring.z, ['#ffd23e', '#fff3c4', '#ff8a3c'], 42, 17, 0.9, 3.2);
      sound.ring(state.combo);
      state.activeRing = (state.mission.ringStart + state.progress.ringsDone) % state.world.rings.length;
      showBanner(state.progress.ringsDone >= state.mission.rings && objectivesDone()
        ? 'ALL MARKS — LAND AT SKYLARK FIELD' : `RING ${state.progress.ringsDone}/${state.mission.rings}`,
        `+${gained} · combo ×${state.combo}`);
    }
  }
  // Beacon buzz: pass low and close, but not into the mast.
  if (state.mission.towers && state.progress.towersDone < state.mission.towers) {
    for (const tower of state.world.towers) {
      if (state.buzzed.has(tower)) continue;
      const horizontal = Math.hypot(plane.x - tower.x, plane.z - tower.z);
      if (horizontal < 13 && plane.y < tower.base + tower.height) {
        plane.hull = clamp(plane.hull - 26, 0, 100);
        state.cam.shake = 1.4;
        burst(plane.x, plane.y, plane.z, ['#ffb03a', '#8a8f96'], 26, 12, 0.7, 2.6);
        sound.thud(true);
        showBanner('CLIPPED THE MAST!', 'Hull −26%');
        state.buzzed.add(tower);
        if (plane.hull <= 0) endSortie('crashed', 'The wing folded after the mast strike.');
      } else if (horizontal < 78 && plane.y < tower.base + tower.height + 34 && plane.y > tower.base + 8) {
        state.buzzed.add(tower);
        state.progress.towersDone++;
        state.score += 450;
        burst(tower.x, tower.base + tower.height, tower.z, ['#7ee787', '#d8ffd8'], 30, 13, 0.8, 2.8);
        sound.pickup();
        showBanner(`BEACON ${state.progress.towersDone}/${state.mission.towers}`, '+450 · low pass logged');
      }
    }
  }
  // Fuel drums and repair crates floating on the course.
  for (const pickup of state.world.pickups) {
    if (pickup.taken) continue;
    const d = Math.hypot(plane.x - pickup.x, plane.y - pickup.y, plane.z - pickup.z);
    if (d < 30) {
      pickup.taken = true;
      if (pickup.kind === 'fuel') {
        plane.fuel = clamp(plane.fuel + 34, 0, 100);
        showBanner('FUEL +34%', 'The coast crews keep her flying');
        burst(pickup.x, pickup.y, pickup.z, ['#ffb03a', '#ffe0a8'], 28, 11, 0.8, 3);
      } else {
        plane.hull = clamp(plane.hull + 30, 0, 100);
        showBanner('REPAIRS +30%', 'Patched with canvas and hope');
        burst(pickup.x, pickup.y, pickup.z, ['#54e39a', '#d8ffd8'], 28, 11, 0.8, 3);
      }
      state.score += 150;
      sound.pickup();
    }
  }
  state.comboTimer -= dt;
  if (state.comboTimer <= 0) state.combo = 0;
  state.refreshTarget();
}
function endSortie(mode, reason) {
  state.mode = mode;
  state.endReason = reason;
  if (mode === 'complete') {
    const bonus = Math.round(state.plane.fuel * 8 + state.plane.hull * 6 + state.timeLeft * 5);
    state.score += bonus;
    state.endReason = `${reason} Landing bonus +${bonus}.`;
    sound.fanfare();
    if (!state.best[state.missionIndex] || state.score > state.best[state.missionIndex]) {
      state.best[state.missionIndex] = state.score;
      saveBest();
    }
  } else if (mode === 'crashed') {
    burst(state.plane.x, state.plane.y + 3, state.plane.z, ['#ff6b3a', '#ffb03a', '#4a4a52'], 90, 20, 1.6, 4.5);
    state.cam.shake = 2.2;
    sound.thud(true);
  }
}
function handleFlightEvent(event) {
  if (!event) return;
  const plane = state.plane;
  if (event.type === 'crash') {
    endSortie('crashed', event.reason);
  } else if (event.type === 'scrape') {
    state.cam.shake = 1.1;
    sound.thud(false);
    burst(plane.x, plane.y, plane.z, ['#c9b18c', '#8a7a5c'], 30, 10, 0.7, 3);
    showBanner('ROUGH ARRIVAL', 'Hull damaged — get airborne or stop');
  } else if (event.type === 'touchdown') {
    sound.thud(event.quality === 'heavy');
    burst(plane.x, plane.y - 1, plane.z, ['#ffffff', '#d8e2ea'], event.quality === 'greased' ? 12 : 30, 7, 0.6, 2.6, 1);
    if (objectivesDone()) {
      state.score += event.quality === 'greased' ? 800 : event.quality === 'firm' ? 500 : 250;
      showBanner(event.quality === 'greased' ? 'GREASED IT!' : 'TOUCHDOWN', 'Roll out and stop on the strip');
    } else {
      plane.fuel = clamp(plane.fuel + 45, 0, 100);
      plane.hull = clamp(plane.hull + 25, 0, 100);
      showBanner('REFUELLED & PATCHED', 'Throttle up (W) and take off again');
    }
  }
}
function update(dt) {
  state.time += dt;
  state.bannerT = Math.max(0, state.bannerT - dt);
  for (const p of state.particles) {
    p.life -= dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  const plane = state.plane;
  if (state.mode === 'title') {
    // Gentle autopilot circuit behind the title card.
    plane.heading = wrapAngle(plane.heading + dt * 0.11);
    plane.roll = -0.34 + Math.sin(state.time * 0.5) * 0.05;
    plane.pitch = Math.sin(state.time * 0.4) * 0.03;
    plane.y = 128 + Math.sin(state.time * 0.33) * 9;
    plane.x += Math.sin(plane.heading) * plane.speed * dt;
    plane.z += -Math.cos(plane.heading) * plane.speed * dt;
    plane.propAngle += dt * 42;
    if (Math.hypot(plane.x, plane.z + 200) > 1500) { plane.x *= 0.4; plane.z = plane.z * 0.4 - 120; }
    updateCamera(state.cam, plane, dt, 'chase', state.time);
    return;
  }
  if (state.mode !== 'flying') {
    updateCamera(state.cam, plane, dt, state.view, state.time);
    return;
  }
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    endSortie('timeout', 'The light went and the course closed.');
    return;
  }
  const event = stepFlight(plane, controls, dt, state.mission.weather, state.time);
  handleFlightEvent(event);
  checkObjectives(dt);
  if (state.mode === 'flying' && objectivesDone() && plane.landed) {
    endSortie('complete', 'Down safe at Skylark Field with the mail aboard.');
  }
  // Exhaust puffs and wingtip vortices sell speed and load.
  if (!plane.onGround && plane.throttle > 0.15 && Math.random() < 0.75) {
    state.particles.push({
      x: plane.x - Math.sin(plane.heading) * 7, y: plane.y - 1, z: plane.z + Math.cos(plane.heading) * 7,
      vx: -plane.vx * 0.12, vy: -1.5, vz: -plane.vz * 0.12,
      life: 0.55, maxLife: 0.55, color: 'rgba(235,240,245,0.5)', size: 2.4, gravity: 1.5,
    });
  }
  if (plane.gForce > 1.7 && Math.random() < 0.8) {
    for (const side of [-1, 1]) {
      const wx = plane.x + Math.cos(plane.heading) * side * 17;
      const wz = plane.z + Math.sin(plane.heading) * side * 17;
      state.particles.push({
        x: wx, y: plane.y - 0.5, z: wz, vx: 0, vy: -0.6, vz: 0,
        life: 0.8, maxLife: 0.8, color: 'rgba(255,255,255,0.55)', size: 2.0, gravity: 0,
      });
    }
  }
  state.warnCooldown -= dt;
  if ((plane.stalled || (plane.y - heightAt(plane.x, plane.z) < 24 && plane.vy < -4 && !plane.onGround)) && state.warnCooldown <= 0) {
    sound.warning();
    state.warnCooldown = 0.85;
  }
  updateCamera(state.cam, plane, dt, state.view, state.time);
  sound.update(plane, true);
}
function drawParticles(project) {
  const sorted = state.particles.map((p) => ({ p, s: project(p.x, p.y, p.z) })).filter((o) => o.s).sort((a, b) => b.s.depth - a.s.depth);
  for (const { p, s } of sorted) {
    const r = clamp(p.size * 46 / s.depth, 0.8, 15) * (1.6 - p.life / p.maxLife);
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1) * 0.9;
    ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.fillStyle = p.color; ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawTargetMarker(project) {
  const target = state.nextTarget;
  if (!target || state.mode !== 'flying') return;
  const p = project(target.x, target.y, target.z);
  const s = H / 480;
  if (p && p.x > 30 && p.x < W - 30 && p.y > 30 && p.y < H - 30) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.4;
    const r = 13 * s + Math.sin(state.time * 5) * 2;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    ctx.fillStyle = '#ffd98a';
    ctx.font = `800 ${13 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(target.dist)} m`, p.x, p.y - 26 * s);
  } else {
    // Edge arrow pointing toward the mark.
    const rel = target.rel || 0;
    const ex = clamp(W / 2 + Math.sin(rel) * W * 0.44, 44, W - 44);
    const ey = rel > 2.4 || rel < -2.4 ? H - 90 * s : H * 0.42;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(rel);
    ctx.beginPath();
    ctx.moveTo(0, -17 * s); ctx.lineTo(11 * s, 10 * s); ctx.lineTo(0, 4 * s); ctx.lineTo(-11 * s, 10 * s);
    ctx.closePath(); ctx.fillStyle = '#ffd23e'; ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffd98a';
    ctx.font = `800 ${13 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(target.dist)} m`, ex, ey + 32 * s);
  }
}
function render() {
  const phase = state.mission.phase;
  drawSky(ctx, W, H, phase, state.cam, state.time, state.mission.weather);
  const project = makeProjector(state.cam, W, H);
  drawTerrain(ctx, W, H, state.cam, project, phase);
  drawRunway(ctx, project, phase, state.time);
  drawTowers(ctx, project, state.world, state.time, phase, state.buzzed);
  drawPickups(ctx, project, state.world, state.time);
  drawRings(ctx, project, state.world, state.mode === 'title' ? 0 : state.activeRing, state.time, phase);
  drawCloudsAndLife(ctx, W, H, project, state.world, state.time, phase, state.plane);
  drawParticles(project);
  if (state.view === 'cockpit' && state.mode !== 'title') {
    drawCockpit(ctx, W, H, state.plane, state.time);
  } else if (state.mode !== 'crashed') {
    drawChasePlane(ctx, W, H, state.plane, state.time, state.particles);
  }
  if (state.mission.weather === 'storm' && state.mode !== 'title') drawRain(ctx, W, H, state.time, 0);
  if (state.mode === 'title') {
    drawTitleScreen(ctx, W, H, state);
  } else {
    drawTargetMarker(project);
    drawHud(ctx, W, H, state);
    if ('ontouchstart' in window && state.mode === 'flying') drawTouchButtons(ctx, W, H);
    if (state.mode === 'paused') drawPause(ctx, W, H);
    if (['complete', 'crashed', 'timeout'].includes(state.mode)) drawDebrief(ctx, W, H, state);
  }
}
function launch(index = state.missionIndex) {
  sound.ensure();
  if (sound.ctx && sound.ctx.state === 'suspended') sound.ctx.resume();
  state.startMission(index);
  state.mode = 'flying';
}
attachInput(canvas, controls, {
  onKey(code) {
    sound.ensure();
    if (state.mode === 'title') {
      if (code === 'ArrowLeft' || code === 'KeyA') state.missionIndex = (state.missionIndex + MISSIONS.length - 1) % MISSIONS.length;
      if (code === 'ArrowRight' || code === 'KeyD') state.missionIndex = (state.missionIndex + 1) % MISSIONS.length;
      if (code === 'Enter' || code === 'Space') launch();
      state.mission = MISSIONS[state.missionIndex];
      return;
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (state.mode === 'flying' && code === 'KeyP') state.mode = 'paused';
      else if (state.mode === 'paused' && code === 'KeyP') state.mode = 'flying';
      else if (code === 'Escape') { state.mode = 'title'; state.startMission(state.missionIndex, true); state.mode = 'title'; placeTitlePlane(); }
      return;
    }
    if (['complete', 'crashed', 'timeout'].includes(state.mode)) {
      if (code === 'Enter') launch(state.mode === 'complete' ? Math.min(4, state.missionIndex + 1) : state.missionIndex);
      if (code === 'KeyR') launch();
      return;
    }
    if (state.mode === 'paused') {
      if (code === 'KeyR') launch();
      return;
    }
    if (code === 'KeyG') { state.plane.gear = !state.plane.gear; showBanner(state.plane.gear ? 'GEAR DOWN' : 'GEAR UP'); }
    if (code === 'KeyF') { state.plane.flaps = !state.plane.flaps; showBanner(state.plane.flaps ? 'FLAPS SET' : 'FLAPS UP'); }
    if (code === 'KeyC') {
      state.view = state.view === 'chase' ? 'cockpit' : 'chase';
      snapCamera(state.cam, state.plane, state.view);
      showBanner(state.view === 'cockpit' ? 'COCKPIT VIEW' : 'CHASE VIEW');
    }
    if (code === 'KeyM') showBanner(sound.toggleMute() ? 'SOUND OFF' : 'SOUND ON');
    if (code === 'KeyR') launch();
  },
  onPointerDown() { sound.ensure(); },
  onTap(event) {
    sound.ensure();
    if (state.mode === 'title') {
      const s = H / 480;
      const cardW = 196 * s;
      for (let i = 0; i < MISSIONS.length; i++) {
        const x = W / 2 + (i - 2) * (cardW + 12 * s) - cardW / 2;
        if (event.clientX >= x && event.clientX <= x + cardW && event.clientY >= H * 0.70 && event.clientY <= H * 0.70 + 74 * s) {
          if (state.missionIndex === i) launch(i);
          else { state.missionIndex = i; state.mission = MISSIONS[i]; }
          return;
        }
      }
      launch();
    } else if (['complete', 'crashed', 'timeout'].includes(state.mode)) {
      launch(state.mode === 'complete' ? Math.min(4, state.missionIndex + 1) : state.missionIndex);
    } else if (state.mode === 'paused') {
      state.mode = 'flying';
    }
  },
  onWheel(dir) {
    if (state.mode === 'flying') state.plane.throttle = clamp(state.plane.throttle + dir * 0.08, 0, 1);
  },
});
function placeTitlePlane() {
  const plane = state.plane;
  plane.x = -160; plane.y = 128; plane.z = -260; plane.heading = 0.55;
  plane.speed = 56; plane.roll = -0.34; plane.throttle = 0.8;
  plane.onGround = false; plane.gear = false;
  snapCamera(state.cam, plane, 'chase');
}
state.startMission(0, true);
state.mode = 'title';
placeTitlePlane();

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  state.shotMode = true;
  applyShot(state, shot);
  render();
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (state.mode !== 'paused') update(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
