// Deterministic screenshot scenes (?shot=cover|cockpit|dusk|night): the real
// game state placed mid-sortie so each frame is a true render of play.
import { placeAirborne } from './flight.js';
import { snapCamera } from './camera.js';

export function applyShot(state, name) {
  const missionFor = { cover: 0, cockpit: 1, dusk: 3, night: 4, title: 0 };
  state.startMission(missionFor[name] ?? 0, true);
  const plane = state.plane;
  state.mode = 'flying';
  state.banner = '';
  state.bannerT = 0;
  if (name === 'cover') {
    placeAirborne(plane, 176, 104, 132, 1.14, 58);
    plane.roll = -0.34; plane.pitch = 0.02; plane.throttle = 0.86;
    plane.fuel = 82; plane.hull = 96;
    state.score = 2450; state.combo = 4; state.bestCombo = 4;
    state.progress.ringsDone = 7; state.activeRing = 7;
    state.world.rings.forEach((r, i) => { r.taken = i < 7; });
    state.timeLeft = 168; state.time = 42.5;
    state.banner = 'LAST RING — THREAD IT!';
    state.bannerSub = '+600 · combo ×4';
    state.bannerT = 1.6;
  } else if (name === 'cockpit') {
    state.view = 'cockpit';
    placeAirborne(plane, 8, 62, 480, 0.02, 44);
    plane.roll = 0.10; plane.pitch = -0.09; plane.throttle = 0.34;
    plane.gear = true; plane.flaps = true; plane.fuel = 61; plane.hull = 88;
    state.score = 3900; state.combo = 2; state.progress.ringsDone = 6;
    state.progress.towersDone = 5; state.activeRing = -1;
    state.world.rings.forEach((r, i) => { r.taken = i >= 8 && i < 14; });
    state.timeLeft = 96; state.time = 77.25;
    state.banner = 'FINAL APPROACH';
    state.bannerSub = 'Gear down · flaps set · 86 kt';
    state.bannerT = 1.6;
  } else if (name === 'dusk') {
    placeAirborne(plane, 880, 152, -300, -0.68, 66);
    plane.roll = 0.52; plane.pitch = -0.04; plane.throttle = 0.94;
    plane.fuel = 47; plane.hull = 74;
    state.score = 5120; state.combo = 6; state.bestCombo = 6;
    state.progress.ringsDone = 5; state.activeRing = 9;
    state.world.rings.forEach((r, i) => { r.taken = i >= 4 && i < 9; });
    state.timeLeft = 121; state.time = 133.75;
    state.banner = 'STORM POST — GUSTS OFF THE RIDGE';
    state.bannerSub = 'Hull 74% · fuel 47% · ring 6 ahead';
    state.bannerT = 1.6;
  } else if (name === 'night') {
    placeAirborne(plane, 46, 96, 640, -0.07, 52);
    plane.roll = -0.22; plane.pitch = -0.03; plane.throttle = 0.68;
    plane.gear = true; plane.flaps = true;
    plane.fuel = 58; plane.hull = 92;
    state.score = 7340; state.combo = 8; state.bestCombo = 8;
    state.progress.ringsDone = 12; state.activeRing = -1;
    state.world.rings.forEach((r, i) => { r.taken = i >= 12 && i < 24; });
    state.timeLeft = 154; state.time = 201.5;
    state.banner = 'NIGHT MAIL — RUNWAY LIGHTS AHEAD';
    state.bannerSub = 'Gear down · twelve rings threaded · bring her home';
    state.bannerT = 1.6;
  } else if (name === 'title') {
    state.mode = 'title';
    placeAirborne(plane, -160, 128, -260, 0.55, 56);
    plane.roll = -0.34; plane.throttle = 0.8; plane.fuel = 100; plane.hull = 100;
    state.time = 18.5;
  }
  snapCamera(state.cam, plane, state.view);
  state.refreshTarget();
}
