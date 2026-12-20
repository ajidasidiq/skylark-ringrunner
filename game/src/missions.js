// Five sorties over the Amber Coast. Each mixes goals so a run is a set of
// decisions: throttle against the clock, fuel against detours, hull against
// threading a ring low instead of climbing around it.
export const MISSIONS = [
  {
    name: 'Sortie 1 — Dawn Slalom', phase: 'dawn', weather: 'calm',
    brief: 'Thread 8 rings over the lagoon, then land back at Skylark Field.',
    rings: 8, ringStart: 0, time: 240, fuel: 100, land: true, par: 4200,
  },
  {
    name: 'Sortie 2 — Beacon Run', phase: 'noon', weather: 'breeze',
    brief: 'Buzz 5 beacon towers low, grab 6 rings, and bring her home.',
    rings: 6, ringStart: 8, towers: 5, time: 270, fuel: 92, land: true, par: 5600,
  },
  {
    name: 'Sortie 3 — Dusk Freight', phase: 'dusk', weather: 'gusts',
    brief: 'Heavy tanks, fading light: 10 rings, mind the gusts off the ridge.',
    rings: 10, ringStart: 14, time: 300, fuel: 84, land: true, par: 7200,
  },
  {
    name: 'Sortie 4 — Storm Post', phase: 'dusk', weather: 'storm',
    brief: 'Rain squalls over the outer islands. 8 rings, no shortcuts.',
    rings: 8, ringStart: 4, time: 280, fuel: 88, land: true, par: 8400,
  },
  {
    name: 'Sortie 5 — Night Mail', phase: 'night', weather: 'breeze',
    brief: 'Runway lights and a lit ring course. 12 rings, then a night landing.',
    rings: 12, ringStart: 12, time: 330, fuel: 96, land: true, par: 9800,
  },
];
export function objectiveLine(mission, progress) {
  const parts = [];
  if (progress.ringsDone < mission.rings) parts.push(`Rings ${progress.ringsDone}/${mission.rings}`);
  if (mission.towers && progress.towersDone < mission.towers) parts.push(`Beacons ${progress.towersDone}/${mission.towers}`);
  if (!parts.length) parts.push(mission.land ? 'Land at Skylark Field — gear down (G)' : 'Return home');
  return parts.join('   ·   ');
}
