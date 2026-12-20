// The Amber Coast: a seeded archipelago of islands, a lagoon, and one
// hand-placed home airfield whose strip is flattened into the headland.
import { clamp, fbm, lerp, mixColor } from './math.js';

export const RUNWAY = { x: 0, z: 0, halfWidth: 17, halfLength: 235, height: 7, heading: 0 };

const ISLANDS = [
  { x: -520, z: -640, r: 430, h: 118 }, { x: 430, z: -980, r: 520, h: 150 },
  { x: 980, z: -260, r: 460, h: 104 }, { x: -1050, z: 120, r: 560, h: 138 },
  { x: 240, z: 760, r: 620, h: 92 }, { x: -760, z: 980, r: 520, h: 126 },
  { x: 1250, z: 780, r: 580, h: 144 }, { x: -150, z: -1520, r: 700, h: 168 },
  { x: 1550, z: -1150, r: 640, h: 132 }, { x: -1620, z: -900, r: 660, h: 148 },
  { x: 60, z: 1650, r: 760, h: 118 }, { x: -1450, z: 1500, r: 700, h: 140 },
  { x: 0, z: 60, r: 470, h: 33 },
];

export function heightAt(x, z) {
  let h = -26;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z) / isl.r;
    if (d < 1.6) {
      const dome = Math.max(0, 1 - d * d);
      h += isl.h * dome * dome * (3 - 2 * dome);
    }
  }
  const detail = fbm(x * 0.0042 + 7.3, z * 0.0042 - 2.1, 4);
  const ridge = 1 - Math.abs(2 * fbm(x * 0.0016 - 4.0, z * 0.0016 + 9.0, 3) - 1);
  if (h > -8) h += (detail - 0.5) * 34 * clamp((h + 8) / 60, 0, 1) + ridge * ridge * 26 * clamp(h / 90, 0, 1);
  // Flatten the airfield plateau and its approach fans.
  const dx = Math.abs(x - RUNWAY.x), dz = Math.abs(z - RUNWAY.z);
  const pad = clamp(1 - Math.max(dx / 200, dz / 600), 0, 1);
  const smooth = pad * pad * (3 - 2 * pad);
  return lerp(h, RUNWAY.height, smooth);
}

export function slopeAt(x, z) {
  const e = 14;
  const gx = heightAt(x + e, z) - heightAt(x - e, z);
  const gz = heightAt(x, z + e) - heightAt(x, z - e);
  return Math.hypot(gx, gz) / (2 * e);
}

const PALETTES = {
  dawn: { deep: [18, 74, 110], shallow: [42, 148, 168], sand: [238, 205, 150], grass: [86, 158, 82], forest: [38, 106, 66], rock: [128, 116, 108], snow: [244, 246, 250] },
  noon: { deep: [16, 92, 148], shallow: [52, 178, 190], sand: [244, 218, 164], grass: [96, 176, 88], forest: [42, 122, 72], rock: [140, 128, 118], snow: [250, 252, 255] },
  dusk: { deep: [26, 58, 104], shallow: [58, 118, 150], sand: [226, 178, 128], grass: [76, 132, 78], forest: [34, 92, 62], rock: [124, 104, 100], snow: [240, 232, 238] },
  night: { deep: [8, 30, 58], shallow: [18, 62, 92], sand: [150, 138, 112], grass: [40, 86, 58], forest: [20, 62, 46], rock: [76, 74, 82], snow: [196, 208, 226] },
};
export const paletteFor = (phase) => PALETTES[phase] || PALETTES.dawn;

export function biomeColor(h, slope, phase, jitter) {
  const p = paletteFor(phase);
  let c;
  if (h < -14) c = p.deep;
  else if (h < 1.5) c = mixColor(p.deep, p.shallow, (h + 14) / 15.5);
  else if (h < 5) c = mixColor(p.shallow, p.sand, (h - 1.5) / 3.5);
  else if (h < 16) c = mixColor(p.sand, p.grass, (h - 5) / 11);
  else if (h < 58) c = mixColor(p.grass, p.forest, (h - 16) / 42);
  else if (h < 104) c = mixColor(p.forest, p.rock, (h - 58) / 46);
  else c = mixColor(p.rock, p.snow, clamp((h - 104) / 46, 0, 1));
  if (slope > 0.55 && h > 4) c = mixColor(c, p.rock, clamp((slope - 0.55) * 1.1, 0, 0.75));
  const j = 0.965 + jitter * 0.07;
  return [clamp(c[0] * j, 0, 255) | 0, clamp(c[1] * j, 0, 255) | 0, clamp(c[2] * j, 0, 255) | 0];
}

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && Math.abs(z - RUNWAY.z) <= RUNWAY.halfLength;
}
