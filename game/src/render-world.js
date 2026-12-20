// Rendering the coast: gradient sky with sun and stars, a shaded heightfield
// mesh with beaches and forest, the lit runway, rings, towers, clouds, boats.
import { clamp, hash2, lerp, mixColor, rgb } from './math.js';
import { biomeColor, heightAt, paletteFor, RUNWAY, slopeAt } from './terrain.js';

export const SKIES = {
  dawn: { top: [58, 96, 168], mid: [244, 166, 110], low: [255, 214, 160], fog: [246, 190, 150], sun: [255, 226, 170], sunAlt: 0.16, stars: 0 },
  noon: { top: [42, 120, 210], mid: [128, 196, 238], low: [214, 240, 250], fog: [196, 228, 244], sun: [255, 250, 224], sunAlt: 0.72, stars: 0 },
  dusk: { top: [44, 52, 112], mid: [196, 96, 96], low: [255, 168, 104], fog: [214, 140, 118], sun: [255, 196, 140], sunAlt: 0.10, stars: 0.35 },
  night: { top: [6, 12, 38], mid: [18, 34, 72], low: [42, 62, 104], fog: [30, 46, 78], sun: [226, 236, 255], sunAlt: 0.42, stars: 1 },
};

export function drawSky(ctx, W, H, phase, cam, time, weather) {
  const sky = SKIES[phase] || SKIES.dawn;
  const horizonY = H * 0.52 + Math.tan(cam.pitch) * H * 1.18;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, 1));
  grad.addColorStop(0, rgb(sky.top));
  grad.addColorStop(0.62, rgb(sky.mid));
  grad.addColorStop(1, rgb(sky.low));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Sea base below the horizon so gaps in the mesh read as open water.
  const sea = ctx.createLinearGradient(0, horizonY, 0, H);
  const pal = paletteFor(phase);
  sea.addColorStop(0, rgb(mixColor(pal.shallow, sky.fog, 0.55)));
  sea.addColorStop(1, rgb(pal.deep));
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, W, H - horizonY);
  if (sky.stars > 0) {
    ctx.fillStyle = `rgba(255,255,255,${0.85 * sky.stars})`;
    for (let i = 0; i < 170; i++) {
      const sx = ((hash2(i, 77) * W * 1.6 - cam.heading * 320) % W + W) % W;
      const sy = hash2(i, 31) * horizonY * 0.85;
      const tw = 0.6 + hash2(i, 9) * 1.5;
      ctx.globalAlpha = sky.stars * (0.45 + 0.55 * Math.abs(Math.sin(time * 1.4 + i)));
      ctx.fillRect(sx, sy, tw, tw);
    }
    ctx.globalAlpha = 1;
  }
  // Sun (or moon at night), fixed to a compass bearing so turns feel real.
  const sunBearing = phase === 'dawn' ? 1.25 : phase === 'dusk' ? -1.85 : phase === 'night' ? 2.4 : 0.7;
  let rel = sunBearing - cam.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  if (Math.abs(rel) < 1.35) {
    const sx = W / 2 + Math.tan(rel) * H * 1.18;
    const sy = horizonY - sky.sunAlt * H * 1.05;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, H * 0.55);
    glow.addColorStop(0, rgb(sky.sun, 0.95));
    glow.addColorStop(0.12, rgb(sky.sun, 0.55));
    glow.addColorStop(1, rgb(sky.sun, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(sx - H * 0.55, sy - H * 0.55, H * 1.1, H * 1.1);
    ctx.beginPath();
    ctx.arc(sx, sy, phase === 'night' ? 21 : 30, 0, Math.PI * 2);
    ctx.fillStyle = rgb(sky.sun);
    ctx.fill();
    if (phase === 'night') {
      ctx.beginPath(); ctx.arc(sx + 11, sy - 6, 18, 0, Math.PI * 2);
      ctx.fillStyle = rgb(sky.top); ctx.fill();
    }
  }
  if (weather === 'storm') {
    ctx.fillStyle = 'rgba(38,44,62,0.34)';
    ctx.fillRect(0, 0, W, H * 0.42);
  }
  return horizonY;
}

export function drawTerrain(ctx, W, H, cam, project, phase) {
  const sky = SKIES[phase] || SKIES.dawn;
  const step = 38, radius = 1220;
  const gx0 = Math.round((cam.x - radius) / step), gx1 = Math.round((cam.x + radius) / step);
  const gz0 = Math.round((cam.z - radius) / step), gz1 = Math.round((cam.z + radius) / step);
  // Vertex heights sampled once into a grid; quads share their corners.
  const cols = gx1 - gx0 + 1;
  const heights = new Float32Array(cols * (gz1 - gz0 + 1));
  for (let gz = gz0; gz <= gz1; gz++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      heights[(gz - gz0) * cols + (gx - gx0)] = heightAt(gx * step, gz * step);
    }
  }
  const at = (gx, gz) => heights[(gz - gz0) * cols + (gx - gx0)];
  const quads = [];
  for (let gz = gz0; gz < gz1; gz++) {
    for (let gx = gx0; gx < gx1; gx++) {
      const x = gx * step, z = gz * step;
      const cxm = x + step / 2, czm = z + step / 2;
      const dCam = Math.hypot(cxm - cam.x, czm - cam.z);
      if (dCam > radius) continue;
      const hs = [at(gx, gz), at(gx + 1, gz), at(gx + 1, gz + 1), at(gx, gz + 1)];
      const corners = [
        [x, hs[0], z], [x + step, hs[1], z],
        [x + step, hs[2], z + step], [x, hs[3], z + step],
      ];
      const pts = corners.map(([px, py, pz]) => project(px, py, pz));
      if (pts.some((p) => !p)) continue;
      if (pts.every((p) => p.x < -80 || p.x > W + 80 || p.y < -80 || p.y > H + 80)) continue;
      const hMid = (hs[0] + hs[1] + hs[2] + hs[3]) / 4;
      const slope = Math.hypot(hs[1] - hs[0], hs[3] - hs[0]) / step;
      const eastFace = ((hs[0] + hs[3]) - (hs[1] + hs[2])) / 2;
      const depth = pts.reduce((s, p) => s + p.depth, 0) / 4;
      quads.push({ pts, hMid, slope, eastFace, depth, gx, gz });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    let col = biomeColor(q.hMid, q.slope, phase, 0.5);
    // Sun shading from the east face so ridges read in relief.
    const shade = clamp(0.92 + q.eastFace * 0.016, 0.72, 1.14);
    col = [clamp(col[0] * shade, 0, 255) | 0, clamp(col[1] * shade, 0, 255) | 0, clamp(col[2] * shade, 0, 255) | 0];
    const fogT = clamp((q.depth - 520) / 820, 0, 0.88);
    col = mixColor(col, sky.fog, fogT);
    ctx.beginPath();
    ctx.moveTo(q.pts[0].x, q.pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(q.pts[i].x, q.pts[i].y);
    ctx.closePath();
    ctx.fillStyle = rgb(col);
    ctx.fill();
    // Foam line where land meets lagoon.
    if (q.hMid > -2 && q.hMid < 3.2 && q.depth < 700) {
      ctx.strokeStyle = 'rgba(255,252,240,0.5)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
}

function quad(ctx, project, pts, fill) {
  const p = pts.map(([x, y, z]) => project(x, y, z));
  if (p.some((v) => !v)) return null;
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  return p;
}

export function drawRunway(ctx, project, phase, time) {
  const { x, z, halfWidth: hw, halfLength: hl, height: y } = RUNWAY;
  quad(ctx, project, [[x - hw - 9, y + 0.15, z - hl - 26], [x + hw + 9, y + 0.15, z - hl - 26], [x + hw + 9, y + 0.15, z + hl + 26], [x - hw - 9, y + 0.15, z + hl + 26]], 'rgba(96,128,74,0.9)');
  quad(ctx, project, [[x - hw, y + 0.3, z - hl], [x + hw, y + 0.3, z - hl], [x + hw, y + 0.3, z + hl], [x - hw, y + 0.3, z + hl]], phase === 'night' ? '#232936' : '#3c434e');
  // Threshold bars and centreline dashes.
  for (const end of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const bx = x + i * 6.4;
      quad(ctx, project, [[bx - 1.7, y + 0.45, z + end * (hl - 16)], [bx + 1.7, y + 0.45, z + end * (hl - 16)], [bx + 1.7, y + 0.45, z + end * (hl - 3)], [bx - 1.7, y + 0.45, z + end * (hl - 3)]], 'rgba(245,248,250,0.95)');
    }
  }
  for (let dz = -hl + 34; dz < hl - 30; dz += 42) {
    quad(ctx, project, [[x - 1.1, y + 0.45, z + dz], [x + 1.1, y + 0.45, z + dz], [x + 1.1, y + 0.45, z + dz + 20], [x - 1.1, y + 0.45, z + dz + 20]], 'rgba(250,226,150,0.95)');
  }
  // Edge lights, always lit: amber pairs marching down the strip.
  for (let dz = -hl; dz <= hl; dz += 39) {
    for (const side of [-1, 1]) {
      const p = project(x + side * (hw + 3.5), y + 1.1, z + dz);
      if (!p) continue;
      const r = clamp(90 / p.depth, 1.2, 5);
      const pulse = 0.75 + 0.25 * Math.sin(time * 3 + dz * 0.05);
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,190,80,${0.20 * pulse})`; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd98a'; ctx.fill();
    }
  }
  // Hangar, tower cab and windsock beside the strip.
  drawBuilding(ctx, project, x + 64, z + 90, 44, 30, 15, phase === 'night' ? '#2c3444' : '#8a5a44', '#5d3b2c');
  drawBuilding(ctx, project, x + 58, z - 40, 20, 20, 34, phase === 'night' ? '#39445a' : '#cfd6dd', '#7d8a96');
  const cab = project(x + 58, RUNWAY.height + 36, z - 40);
  if (cab) {
    ctx.fillStyle = phase === 'night' || phase === 'dusk' ? '#ffe9a8' : '#bfe6f2';
    const s = clamp(900 / cab.depth, 2, 16);
    ctx.fillRect(cab.x - s, cab.y - s * 0.5, s * 2, s);
  }
  const sockBase = project(x - 46, RUNWAY.height, z + 30);
  const sockTop = project(x - 46, RUNWAY.height + 17, z + 30);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8edf2'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    const flap = Math.sin(time * 5) * 3;
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + clamp(700 / sockTop.depth, 4, 30), sockTop.y + 4 + flap);
    ctx.lineTo(sockTop.x, sockTop.y + clamp(260 / sockTop.depth, 2, 10));
    ctx.closePath(); ctx.fillStyle = '#ff7a3c'; ctx.fill();
  }
}
function drawBuilding(ctx, project, x, z, w, d, h, wall, roof) {
  const y = heightAt(x, z);
  quad(ctx, project, [[x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y + h, z - d / 2], [x - w / 2, y + h, z - d / 2]], wall);
  quad(ctx, project, [[x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y + h, z + d / 2], [x + w / 2, y + h, z - d / 2]], wall);
  quad(ctx, project, [[x - w / 2 - 3, y + h, z - d / 2 - 3], [x + w / 2 + 3, y + h, z - d / 2 - 3], [x + w / 2 + 3, y + h, z + d / 2 + 3], [x - w / 2 - 3, y + h, z + d / 2 + 3]], roof);
}

export function drawRings(ctx, project, world, activeIndex, time, phase) {
  const sorted = world.rings.map((r) => ({ r, p: project(r.x, r.y, r.z) })).filter((o) => o.p).sort((a, b) => b.p.depth - a.p.depth);
  for (const { r, p } of sorted) {
    if (p.depth > 2400) continue;
    const radius = (r.r / p.depth) * p.scale * p.depth / p.scale; // r in world units
    const rr = r.r * p.scale;
    void radius;
    const active = r.index === activeIndex;
    const done = r.taken;
    const pulse = active ? 1 + Math.sin(time * 4.2) * 0.045 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    // Rings face the course direction: squash by viewing angle.
    ctx.scale(clamp(Math.abs(Math.cos(r.heading)) * 0.55 + 0.45, 0.4, 1), 1);
    ctx.beginPath();
    ctx.arc(0, 0, rr * pulse, 0, Math.PI * 2);
    ctx.lineWidth = clamp(rr * 0.14, 2, 15);
    ctx.strokeStyle = done ? 'rgba(120,220,150,0.30)' : active ? '#ffd23e' : phase === 'night' ? 'rgba(140,220,255,0.55)' : 'rgba(255,255,255,0.38)';
    if (active) { ctx.shadowColor = 'rgba(255,190,40,0.9)'; ctx.shadowBlur = 22; }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, 0, rr * pulse, 0, Math.PI * 2);
    ctx.lineWidth = clamp(rr * 0.05, 1, 5);
    ctx.strokeStyle = active ? '#fff3c4' : 'rgba(255,255,255,0.35)';
    ctx.stroke();
    // Segment lights around the active ring.
    if (active && rr > 16) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + time * 1.6;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rr * pulse, Math.sin(a) * rr * pulse, clamp(rr * 0.055, 1.5, 6), 0, Math.PI * 2);
        ctx.fillStyle = i % 2 ? '#ff8a3c' : '#fff0b0';
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

export function drawTowers(ctx, project, world, time, phase, buzzed) {
  for (const t of world.towers) {
    const top = project(t.x, t.base + t.height, t.z);
    const base = project(t.x, t.base, t.z);
    if (!top || !base || top.depth > 2600) continue;
    const w = clamp(620 / top.depth, 1.5, 26);
    if (t.kind === 'lighthouse') {
      for (let i = 0; i < 5; i++) {
        const y0 = lerp(base.y, top.y, i / 5), y1 = lerp(base.y, top.y, (i + 1) / 5);
        const w0 = w * (1 - i * 0.09), w1 = w * (1 - (i + 1) * 0.09);
        ctx.beginPath();
        ctx.moveTo(base.x - w0, y0); ctx.lineTo(base.x + w0, y0);
        ctx.lineTo(top.x + w1, y1); ctx.lineTo(top.x - w1, y1);
        ctx.closePath();
        ctx.fillStyle = i % 2 ? '#e8e2d4' : '#d84a3a';
        ctx.fill();
      }
      const beam = 0.5 + 0.5 * Math.sin(time * 1.7 + t.phase);
      ctx.beginPath(); ctx.arc(top.x, top.y, w * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,240,170,${0.55 + beam * 0.45})`; ctx.fill();
      if (phase === 'night' || phase === 'dusk') {
        const ang = time * 0.9 + t.phase;
        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.lineTo(top.x + Math.cos(ang) * w * 16, top.y + Math.sin(ang) * w * 3.2 - w * 2);
        ctx.lineTo(top.x + Math.cos(ang) * w * 16, top.y + Math.sin(ang) * w * 3.2 + w * 2);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,238,170,0.13)'; ctx.fill();
      }
    } else if (t.kind === 'windmill') {
      ctx.strokeStyle = phase === 'night' ? '#aebdd2' : '#f2f4f6';
      ctx.lineWidth = clamp(w * 0.22, 1, 6);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const a = time * 2.1 + t.phase + (i / 3) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(top.x, top.y);
        ctx.lineTo(top.x + Math.cos(a) * w * 2.6, top.y + Math.sin(a) * w * 2.6);
        ctx.lineWidth = clamp(w * 0.34, 1, 8); ctx.stroke();
      }
    } else {
      ctx.strokeStyle = phase === 'night' ? '#8fa2bc' : '#6d7885';
      ctx.lineWidth = clamp(w * 0.18, 1, 5);
      ctx.beginPath();
      ctx.moveTo(base.x - w, base.y); ctx.lineTo(top.x, top.y); ctx.lineTo(base.x + w, base.y);
      ctx.moveTo(lerp(base.x - w, top.x, 0.5), lerp(base.y, top.y, 0.5));
      ctx.lineTo(lerp(base.x + w, top.x, 0.5), lerp(base.y, top.y, 0.5));
      ctx.stroke();
      const blink = Math.sin(time * 2.6 + t.phase) > 0.25;
      ctx.beginPath(); ctx.arc(top.x, top.y, clamp(w * 0.4, 1.5, 7), 0, Math.PI * 2);
      ctx.fillStyle = blink ? '#ff4444' : 'rgba(255,68,68,0.25)'; ctx.fill();
    }
    if (buzzed && buzzed.has(t)) {
      ctx.beginPath(); ctx.arc(top.x, top.y - w * 2.2, clamp(w * 0.5, 2, 9), 0, Math.PI * 2);
      ctx.fillStyle = '#7ee787'; ctx.fill();
    }
  }
}

export function drawPickups(ctx, project, world, time) {
  for (const pk of world.pickups) {
    if (pk.taken) continue;
    const bob = Math.sin(time * 2 + pk.phase) * 3;
    const p = project(pk.x, pk.y + bob, pk.z);
    if (!p || p.depth > 1800) continue;
    const s = clamp(1500 / p.depth, 3, 44);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.beginPath(); ctx.arc(0, 0, s * 0.95, 0, Math.PI * 2);
    ctx.fillStyle = pk.kind === 'fuel' ? 'rgba(255,150,40,0.20)' : 'rgba(80,220,150,0.20)';
    ctx.fill();
    ctx.strokeStyle = pk.kind === 'fuel' ? '#ffb03a' : '#54e39a';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = pk.kind === 'fuel' ? '#ff8a2a' : '#2fbf7f';
    if (pk.kind === 'fuel') {
      ctx.fillRect(-s * 0.34, -s * 0.42, s * 0.68, s * 0.84);
      ctx.fillStyle = '#fff2d8';
      ctx.font = `700 ${s * 0.62}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('F', 0, s * 0.04);
    } else {
      ctx.fillRect(-s * 0.14, -s * 0.44, s * 0.28, s * 0.88);
      ctx.fillRect(-s * 0.44, -s * 0.14, s * 0.88, s * 0.28);
    }
    ctx.restore();
  }
}

export function drawCloudsAndLife(ctx, W, H, project, world, time, phase, plane) {
  const clouds = world.clouds
    .map((c) => ({ c, p: project(c.x + Math.sin(time * 0.02 + c.seed) * 30, c.y, c.z) }))
    .filter((o) => o.p && o.p.depth < 3200)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { c, p } of clouds) {
    const s = c.s * p.scale * 0.36;
    if (s < 4) continue;
    const alpha = clamp(0.85 - p.depth / 3800, 0.08, 0.55);
    const tint = phase === 'night' ? '52,64,92' : phase === 'dusk' ? '252,196,168' : phase === 'dawn' ? '255,226,204' : '255,255,255';
    for (let i = 0; i < c.puffs; i++) {
      const ox = (hash2(c.seed * 10 | 0, i) - 0.5) * s * 2.5;
      const oy = (hash2(i, c.seed * 7 | 0) - 0.5) * s * 0.5;
      const r = s * (0.42 + hash2(i * 3, c.seed | 0) * 0.5);
      const g = ctx.createRadialGradient(p.x + ox, p.y + oy - r * 0.3, r * 0.1, p.x + ox, p.y + oy, r);
      g.addColorStop(0, `rgba(${tint},${alpha})`);
      g.addColorStop(1, `rgba(${tint},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x + ox, p.y + oy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Trees as dark cones on the near hills.
  for (const t of world.trees) {
    const p = project(t.x, t.y, t.z);
    if (!p || p.depth > 850 || p.depth < 30) continue;
    const s = clamp(340 * t.s / p.depth, 1.5, 17);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 2.1);
    ctx.lineTo(p.x - s * 0.62, p.y);
    ctx.lineTo(p.x + s * 0.62, p.y);
    ctx.closePath();
    ctx.fillStyle = phase === 'night' ? 'rgba(16,48,38,0.9)' : 'rgba(26,84,50,0.88)';
    ctx.fill();
  }
  // Boats with wakes in the lagoon.
  for (const b of world.boats) {
    const p = project(b.x, 0.6, b.z);
    if (!p || p.depth > 1600) continue;
    const s = clamp(900 / p.depth, 1.5, 20);
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(0, s * 0.4, s * 1.7, s * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = b.hue > 0.5 ? '#c64b3a' : '#2a6db0';
    ctx.beginPath();
    ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.lineTo(s * 0.62, s * 0.5); ctx.lineTo(-s * 0.62, s * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f1e6';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 1.7); ctx.lineTo(s * 0.85, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Birds wheeling near the coast.
  ctx.strokeStyle = phase === 'night' ? 'rgba(180,200,230,0.5)' : 'rgba(40,52,66,0.75)';
  ctx.lineWidth = 1.8;
  for (const b of world.birds) {
    const bx = b.x + Math.sin(time * 0.11 + b.phase) * 130;
    const bz = b.z + Math.cos(time * 0.09 + b.phase) * 130;
    const p = project(bx, b.y + Math.sin(time + b.phase) * 6, bz);
    if (!p || p.depth > 1100 || p.depth < 40) continue;
    const s = clamp(300 / p.depth, 2, 13);
    const flap = Math.sin(time * 9 + b.phase * 4) * s * 0.55;
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - flap);
    ctx.quadraticCurveTo(p.x - s * 0.3, p.y + s * 0.2, p.x, p.y);
    ctx.quadraticCurveTo(p.x + s * 0.3, p.y + s * 0.2, p.x + s, p.y - flap);
    ctx.stroke();
  }
  void plane; void W; void H;
}

export function drawRain(ctx, W, H, time, seedOffset) {
  ctx.strokeStyle = 'rgba(190,216,240,0.42)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < 220; i++) {
    const x = (hash2(i, 5) * (W + 200) + time * 260 + seedOffset) % (W + 200) - 100;
    const y = (hash2(i, 11) * (H + 120) + time * 780) % (H + 120) - 60;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 17);
  }
  ctx.stroke();
}
