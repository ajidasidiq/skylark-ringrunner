// The Skylark herself: a cream-and-crimson taildragger drawn in chase view
// with flexing wings, a blurred prop disc and lit nav lights — plus a full
// cockpit with working gauges for the pilot's-eye view.
import { clamp } from './math.js';

export function drawChasePlane(ctx, W, H, plane, time, particles) {
  const cx = W / 2 + plane.roll * W * 0.018;
  const cy = H * 0.665 - plane.pitch * H * 0.16;
  const s = H / 480 * 0.84;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.92);
  ctx.scale(s, s);
  const flex = clamp((plane.gForce - 1) * 7, -4, 13);
  const aileron = clamp(plane.roll, -1, 1) * 7;

  // Shadow-side wing undersides first, then the lit tops.
  wing(ctx, -1, flex, aileron, '#7e1f24', '#a52a30');
  wing(ctx, 1, flex, -aileron, '#7e1f24', '#a52a30');
  // Horizontal tail and fin.
  ctx.beginPath();
  ctx.moveTo(-58, 26); ctx.lineTo(-16, 15); ctx.lineTo(16, 15); ctx.lineTo(58, 26);
  ctx.lineTo(50, 36); ctx.lineTo(-50, 36); ctx.closePath();
  ctx.fillStyle = '#b03036'; ctx.fill();
  ctx.strokeStyle = 'rgba(60,10,14,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-5, 30); ctx.quadraticCurveTo(-7, -34, 3, -52);
  ctx.quadraticCurveTo(14, -34, 10, 30); ctx.closePath();
  const finGrad = ctx.createLinearGradient(-8, 0, 14, 0);
  finGrad.addColorStop(0, '#8c242c'); finGrad.addColorStop(0.55, '#c93a40'); finGrad.addColorStop(1, '#7e1f24');
  ctx.fillStyle = finGrad; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, -18); ctx.quadraticCurveTo(4, -24, 11, -16); ctx.lineTo(10, 2);
  ctx.quadraticCurveTo(3, -4, -4, 2); ctx.closePath();
  ctx.fillStyle = '#f3e3c2'; ctx.fill();
  // Fuselage: tapered body running away from the camera to the spinner.
  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, '#c9b18c');
  body.addColorStop(0.32, '#f6ead0');
  body.addColorStop(0.55, '#fff6e0');
  body.addColorStop(1, '#b89a72');
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(17, -112, 25, -78, 24, -40);
  ctx.bezierCurveTo(23, 2, 15, 30, 6, 40);
  ctx.lineTo(-6, 40);
  ctx.bezierCurveTo(-15, 30, -23, 2, -24, -40);
  ctx.bezierCurveTo(-25, -78, -17, -112, 0, -118);
  ctx.closePath();
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,36,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Crimson cheatline along the spine.
  ctx.beginPath();
  ctx.moveTo(-4.5, -104); ctx.lineTo(4.5, -104); ctx.lineTo(3, 34); ctx.lineTo(-3, 34);
  ctx.closePath(); ctx.fillStyle = '#b03036'; ctx.fill();
  // Canopy glass with a sky reflection and the pilot's helmet inside.
  const glass = ctx.createLinearGradient(-16, -70, 16, -18);
  glass.addColorStop(0, 'rgba(190,230,250,0.95)');
  glass.addColorStop(0.45, 'rgba(70,130,175,0.92)');
  glass.addColorStop(1, 'rgba(28,58,92,0.96)');
  ctx.beginPath();
  ctx.ellipse(0, -46, 15.5, 27, 0, 0, Math.PI * 2);
  ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,20,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -38, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = '#e8e2d2'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -40, 8.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.lineWidth = 4.5; ctx.strokeStyle = '#8c4a2a'; ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-6, -58, 4.5, 11, 0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
  // Cowling intakes and exhaust stubs.
  ctx.fillStyle = '#4a4238';
  ctx.beginPath(); ctx.ellipse(-14, -96, 6, 9, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(14, -96, 6, 9, -0.2, 0, Math.PI * 2); ctx.fill();
  // Propeller: translucent disc, two blades, crimson spinner.
  const propR = 57;
  ctx.beginPath(); ctx.ellipse(0, -112, propR, propR * 0.96, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(230,238,245,${0.05 + plane.throttle * 0.07})`; ctx.fill();
  ctx.strokeStyle = `rgba(240,246,250,${0.16 + plane.throttle * 0.2})`;
  ctx.lineWidth = 2.5; ctx.stroke();
  for (let i = 0; i < 2; i++) {
    const a = plane.propAngle + i * Math.PI;
    ctx.save();
    ctx.translate(0, -112); ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-4.5, 0); ctx.lineTo(-3, -propR); ctx.quadraticCurveTo(0, -propR - 4, 3.4, -propR);
    ctx.lineTo(4.5, 0); ctx.closePath();
    ctx.fillStyle = 'rgba(46,38,32,0.82)'; ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(-3.2, -propR, 6.8, 8);
    ctx.restore();
  }
  ctx.beginPath(); ctx.ellipse(0, -112, 8, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#c93a40'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(-2.5, -116, 2.6, 3.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fill();
  // Fixed gear legs and wheels when the gear is down.
  if (plane.gear) {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#5a5148'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(side * 34, 8); ctx.lineTo(side * 52, 46); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(side * 54, 54, 9, 13, side * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = '#22252a'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(side * 54, 54, 4, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#cfd6dd'; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(side * 40, 2); ctx.lineTo(side * 58, 40); ctx.lineTo(side * 46, 44); ctx.lineTo(side * 30, 10);
      ctx.closePath(); ctx.fillStyle = '#a52a30'; ctx.fill();
    }
  }
  // Nav lights: port red, starboard green, tail white strobe.
  navLight(ctx, -196, -6 - flex, '#ff3b30', 0.75 + 0.25 * Math.sin(time * 4));
  navLight(ctx, 196, -6 - flex, '#2ee66b', 0.75 + 0.25 * Math.sin(time * 4 + 1));
  if (Math.sin(time * 5.2) > 0.86) navLight(ctx, 0, 40, '#ffffff', 1);
  ctx.restore();
  void particles;
}
function wing(ctx, side, flex, aileron, dark, lit) {
  const tipX = side * 198, tipY = -14 - flex;
  const grad = ctx.createLinearGradient(0, 0, tipX, 0);
  grad.addColorStop(0, lit); grad.addColorStop(0.7, side > 0 ? '#c93a40' : '#9c2830'); grad.addColorStop(1, dark);
  ctx.beginPath();
  ctx.moveTo(side * 14, -34);
  ctx.quadraticCurveTo(side * 110, -40 - flex * 0.6, tipX, tipY - 9);
  ctx.quadraticCurveTo(tipX + side * 7, tipY + 2, tipX - side * 4, tipY + 13 + aileron * 0.4);
  ctx.quadraticCurveTo(side * 105, 4 + aileron * 0.55, side * 16, 10);
  ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(70,14,18,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Cream tip band and aileron hinge line.
  ctx.beginPath();
  ctx.moveTo(side * 168, -30 - flex * 0.85);
  ctx.lineTo(side * 182, -32 - flex * 0.92);
  ctx.lineTo(side * 180, 2 - flex * 0.8);
  ctx.lineTo(side * 166, 0 - flex * 0.75);
  ctx.closePath(); ctx.fillStyle = 'rgba(246,234,208,0.92)'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(side * 92, -2 + aileron * 0.3);
  ctx.quadraticCurveTo(side * 150, -6 - flex * 0.6 + aileron * 0.5, side * 192, tipY + 11 + aileron * 0.4);
  ctx.strokeStyle = 'rgba(70,14,18,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
}
function navLight(ctx, x, y, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, 17);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
}

export function drawCockpit(ctx, W, H, plane, time) {
  const s = H / 480;
  // Nose and prop ahead of the windscreen.
  ctx.save();
  ctx.translate(W / 2, H * 0.78);
  ctx.rotate(plane.roll * 0.12);
  ctx.scale(s, s);
  const nose = ctx.createLinearGradient(-90, 0, 90, 0);
  nose.addColorStop(0, '#a98a64'); nose.addColorStop(0.5, '#f6ead0'); nose.addColorStop(1, '#a98a64');
  ctx.beginPath();
  ctx.moveTo(-118, 130); ctx.quadraticCurveTo(-70, -58, -26, -92);
  ctx.lineTo(26, -92); ctx.quadraticCurveTo(70, -58, 118, 130);
  ctx.closePath(); ctx.fillStyle = nose; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-7, 130); ctx.lineTo(-5, -92); ctx.lineTo(5, -92); ctx.lineTo(7, 130);
  ctx.closePath(); ctx.fillStyle = '#b03036'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -98, 150, 144, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(235,242,248,${0.04 + plane.throttle * 0.06})`; ctx.fill();
  ctx.strokeStyle = `rgba(245,250,252,${0.14 + plane.throttle * 0.18})`; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i < 2; i++) {
    ctx.save(); ctx.translate(0, -98); ctx.rotate(plane.propAngle + i * Math.PI);
    ctx.fillStyle = 'rgba(46,38,32,0.42)';
    ctx.fillRect(-4, -148, 8, 148);
    ctx.fillStyle = 'rgba(242,193,78,0.75)'; ctx.fillRect(-4, -148, 8, 16);
    ctx.restore();
  }
  ctx.restore();
  // Windscreen frame pillars.
  ctx.fillStyle = '#2e2a26';
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(W * 0.028, H * 0.34); ctx.lineTo(W * 0.062, H * 0.34); ctx.lineTo(W * 0.075, H); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, H); ctx.lineTo(W * 0.972, H * 0.34); ctx.lineTo(W * 0.938, H * 0.34); ctx.lineTo(W * 0.925, H); ctx.closePath(); ctx.fill();
  ctx.fillRect(W * 0.30, 0, W * 0.012, H * 0.20);
  ctx.fillRect(W * 0.688, 0, W * 0.012, H * 0.20);
  // Instrument panel with lit gauges.
  const panelY = H * 0.735;
  const panel = ctx.createLinearGradient(0, panelY, 0, H);
  panel.addColorStop(0, '#3a3f47'); panel.addColorStop(0.12, '#262b33'); panel.addColorStop(1, '#14181f');
  ctx.beginPath();
  ctx.moveTo(W * 0.06, H);
  ctx.lineTo(W * 0.10, panelY + 14 * s);
  ctx.quadraticCurveTo(W * 0.5, panelY - 26 * s, W * 0.90, panelY + 14 * s);
  ctx.lineTo(W * 0.94, H);
  ctx.closePath(); ctx.fillStyle = panel; ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  const gy = panelY + H * 0.115, gr = H * 0.082;
  gauge(ctx, W * 0.245, gy, gr, 'KNOTS', plane.speed * 1.944, 0, 200, '#ffd98a');
  attitudeGauge(ctx, W * 0.395, gy, gr, plane);
  gauge(ctx, W * 0.545, gy, gr, 'ALT FT', Math.max(0, plane.y * 3.281), 0, 2000, '#a8e6ff');
  gauge(ctx, W * 0.695, gy, gr, 'FUEL', plane.fuel, 0, 100, plane.fuel < 22 ? '#ff6b5e' : '#9fe8a8');
  // Compass card and throttle quadrant.
  const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.save();
  ctx.translate(W * 0.815, gy);
  ctx.beginPath(); ctx.arc(0, 0, gr, 0, Math.PI * 2);
  ctx.fillStyle = '#10141b'; ctx.fill();
  ctx.strokeStyle = '#c8b98a'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.rotate(-plane.heading);
  ctx.fillStyle = '#f3e9cf'; ctx.font = `700 ${gr * 0.34}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [label, a] of [['N', 0], ['E', Math.PI / 2], ['S', Math.PI], ['W', -Math.PI / 2]]) {
    ctx.fillText(label, Math.sin(a) * gr * 0.66, -Math.cos(a) * gr * 0.66);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(W * 0.815, gy - gr - 4); ctx.lineTo(W * 0.815 - 7, gy - gr - 15); ctx.lineTo(W * 0.815 + 7, gy - gr - 15);
  ctx.closePath(); ctx.fillStyle = '#ffd23e'; ctx.fill();
  ctx.fillStyle = '#f3e9cf'; ctx.font = `700 ${15 * s}px system-ui, sans-serif`; ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(headingDeg)).padStart(3, '0')}°`, W * 0.815, gy + gr + 18 * s);
  // Yoke that moves with the controls.
  ctx.save();
  ctx.translate(W / 2, H * 1.01);
  ctx.rotate(plane.roll * 0.55);
  ctx.strokeStyle = '#191d24'; ctx.lineWidth = 11 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, W * 0.058, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -H * 0.055); ctx.stroke();
  ctx.restore();
  void time;
}
function gauge(ctx, x, y, r, label, value, min, max, color) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#10141b'; ctx.fill();
  ctx.strokeStyle = '#c8b98a'; ctx.lineWidth = 2.5; ctx.stroke();
  const frac = clamp((value - min) / (max - min), 0, 1);
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i % 5 === 0 ? '#f3e9cf' : 'rgba(243,233,207,0.5)';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(na) * r * 0.8, y + Math.sin(na) * r * 0.8); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.1, 0, Math.PI * 2); ctx.fillStyle = '#e8dcc0'; ctx.fill();
  ctx.fillStyle = '#d8cba6'; ctx.font = `700 ${r * 0.24}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + r * 0.52);
  ctx.fillStyle = color; ctx.font = `800 ${r * 0.3}px system-ui, sans-serif`;
  ctx.fillText(String(Math.round(value)), x, y - r * 0.42);
}
function attitudeGauge(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = '#3f8fd2'; ctx.fillRect(-r * 1.4, -r * 1.4 + pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 1.4, pitchPx - 1.5, r * 2.8, 3);
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = '#c8b98a'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.16, y); ctx.lineTo(x, y + r * 0.14);
  ctx.lineTo(x + r * 0.16, y); ctx.lineTo(x + r * 0.55, y);
  ctx.stroke();
}
