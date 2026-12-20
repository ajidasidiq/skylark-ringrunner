// Chase / cockpit camera: a damped follower that never fights the pilot —
// it banks at a fraction of the aircraft's roll and lags pitch on purpose.
import { clamp, lerp } from './math.js';

export function createCamera() {
  return { x: 0, y: 30, z: 230, heading: 0, pitch: 0, roll: 0, shake: 0 };
}
export function updateCamera(cam, plane, dt, mode, time) {
  if (mode === 'cockpit') {
    cam.x = plane.x; cam.y = plane.y + 1.6; cam.z = plane.z;
    cam.heading = plane.heading; cam.pitch = plane.pitch; cam.roll = plane.roll;
    return;
  }
  const back = 30 + plane.speed * 0.10;
  const tx = plane.x - Math.sin(plane.heading) * back;
  const tz = plane.z + Math.cos(plane.heading) * back;
  const ty = plane.y + 9.5 - plane.pitch * 12;
  const k = clamp(dt * 3.2, 0, 1);
  cam.x = lerp(cam.x, tx, k); cam.z = lerp(cam.z, tz, k); cam.y = lerp(cam.y, ty, clamp(dt * 2.4, 0, 1));
  let dh = plane.heading - cam.heading;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  cam.heading += dh * clamp(dt * 4.2, 0, 1);
  cam.pitch = lerp(cam.pitch, plane.pitch * 0.55 - 0.045, clamp(dt * 3, 0, 1));
  cam.roll = lerp(cam.roll, plane.roll * 0.38, clamp(dt * 3, 0, 1));
  cam.shake = Math.max(0, cam.shake - dt * 2.2);
  cam.shakeX = Math.sin(time * 47) * cam.shake;
  cam.shakeY = Math.cos(time * 39) * cam.shake;
}
export function snapCamera(cam, plane, mode) {
  cam.heading = plane.heading; cam.pitch = plane.pitch * 0.55 - 0.045; cam.roll = plane.roll * 0.38;
  const back = 30 + plane.speed * 0.10;
  cam.x = plane.x - Math.sin(plane.heading) * back;
  cam.z = plane.z + Math.cos(plane.heading) * back;
  cam.y = plane.y + 9.5 - plane.pitch * 12;
  if (mode === 'cockpit') updateCamera(cam, plane, 1, mode, 0);
}
// Projector: world point -> screen, or null behind the camera.
export function makeProjector(cam, width, height) {
  const focal = height * 1.18;
  const ch = Math.cos(cam.heading), sh = Math.sin(cam.heading);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  const cx = width / 2 + (cam.shakeX || 0), cy = height * 0.52 + (cam.shakeY || 0);
  return function project(x, y, z) {
    let dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    // into heading frame: forward is -z rotated by heading
    let fx = dx * ch + dz * sh;
    let fz = -dx * sh + dz * ch;
    let fy = dy;
    // pitch
    const py = fy * cp - (-fz) * sp;
    const pz = fy * sp + (-fz) * cp;
    fy = py;
    const depth = pz;
    if (depth < 2.5) return null;
    // roll
    const rx = fx * cr - fy * sr;
    const ry = fx * sr + fy * cr;
    return { x: cx + (rx / depth) * focal, y: cy - (ry / depth) * focal, depth, scale: focal / depth };
  };
}
