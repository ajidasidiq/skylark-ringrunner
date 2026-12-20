// Everything that populates the coast: the ring course, beacon towers,
// fuel drums, repair crates, clouds, birds and harbour boats. All seeded.
import { mulberry } from './math.js';
import { heightAt } from './terrain.js';

export function buildWorld(seed = 20261220) {
  const rand = mulberry(seed);
  // The grand ring course: a flowing slalom out over the lagoon and home.
  const ringPath = [
    [0, -420, 95], [-260, -700, 130], [-560, -820, 105], [-760, -560, 150],
    [-620, -220, 88], [-300, -60, 120], [60, 160, 140], [420, 60, 96],
    [700, -220, 132], [620, -620, 168], [300, -920, 118], [-40, -1080, 150],
    [-420, -1240, 110], [-820, -1080, 160], [-980, -640, 100], [-700, -160, 74],
    [-260, 300, 92], [180, 520, 126], [620, 420, 104], [880, 80, 146],
    [760, -420, 92], [380, -700, 128], [60, -560, 84], [0, -330, 66],
  ];
  const rings = ringPath.map(([x, z, y], i) => ({
    x, z, y, r: 30, index: i, taken: false,
    heading: Math.atan2((ringPath[(i + 1) % ringPath.length][0] - x), -(ringPath[(i + 1) % ringPath.length][1] - z)),
  }));
  const towerSpots = [[-430, -520], [520, -760], [880, -140], [-920, 60], [180, 640], [-640, 860], [1120, 620], [-120, -1330], [1320, -980], [-1400, -760], [90, 1430], [-260, 240], [330, -300]];
  const towers = towerSpots.map(([x, z], i) => ({
    x, z, base: Math.max(heightAt(x, z), 2), height: 62 + rand() * 46,
    kind: i % 3 === 0 ? 'lighthouse' : i % 3 === 1 ? 'mast' : 'windmill', phase: rand() * 6.28,
  }));
  const pickups = [];
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2, d = 380 + rand() * 1150;
    pickups.push({
      x: Math.sin(a) * d, z: -Math.cos(a) * d - 200, y: 70 + rand() * 130,
      kind: i % 3 === 2 ? 'repair' : 'fuel', taken: false, phase: rand() * 6.28,
    });
  }
  const clouds = [];
  for (let i = 0; i < 90; i++) {
    clouds.push({
      x: (rand() - 0.5) * 4200, z: (rand() - 0.5) * 4200 - 300,
      y: 240 + rand() * 190, s: 70 + rand() * 150, puffs: 4 + (rand() * 4 | 0), seed: rand() * 100,
    });
  }
  const birds = [];
  for (let i = 0; i < 26; i++) {
    birds.push({ x: (rand() - 0.5) * 2400, z: (rand() - 0.5) * 2400 - 300, y: 120 + rand() * 120, phase: rand() * 6.28, speed: 9 + rand() * 7 });
  }
  const boats = [];
  for (let i = 0; i < 16; i++) {
    let x = 0, z = 0, tries = 0;
    do { x = (rand() - 0.5) * 3000; z = (rand() - 0.5) * 3000 - 200; tries++; } while (heightAt(x, z) > -4 && tries < 40);
    boats.push({ x, z, heading: rand() * 6.28, hue: rand() });
  }
  const trees = [];
  for (let i = 0; i < 900; i++) {
    const x = (rand() - 0.5) * 3600, z = (rand() - 0.5) * 3600 - 200;
    const h = heightAt(x, z);
    if (h > 9 && h < 74 && Math.abs(x) > 90) trees.push({ x, z, y: h, s: 0.7 + rand() * 0.9 });
  }
  return { rings, towers, pickups, clouds, birds, boats, trees };
}
