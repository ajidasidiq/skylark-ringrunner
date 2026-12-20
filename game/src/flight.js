// Flight model: throttle, energy and turn discipline. Climbing bleeds speed,
// diving buys it back, banking turns but costs lift, and below stall speed
// the nose drops whether the pilot likes it or not.
import { clamp, wrapAngle } from './math.js';
import { heightAt, onRunway, RUNWAY } from './terrain.js';

export const STALL_SPEED = 26;      // m/s
export const MAX_SPEED = 96;

export function createPlane() {
  return {
    x: 0, y: RUNWAY.height + 2.2, z: 190, vx: 0, vy: 0, vz: 0,
    heading: 0, pitch: 0, roll: 0, speed: 0, throttle: 0,
    fuel: 100, hull: 100, gear: true, flaps: false, onGround: true,
    stalled: false, gForce: 1, propAngle: 0, crashed: false, landed: false,
  };
}
export function placeAirborne(plane, x, y, z, heading, speed) {
  plane.x = x; plane.y = y; plane.z = z; plane.heading = heading;
  plane.speed = speed; plane.throttle = 0.72; plane.pitch = 0; plane.roll = 0;
  plane.onGround = false; plane.gear = false;
}
export function forwardVector(plane) {
  const cp = Math.cos(plane.pitch);
  return { x: Math.sin(plane.heading) * cp, y: Math.sin(plane.pitch), z: -Math.cos(plane.heading) * cp };
}

export function stepFlight(plane, controls, dt, weather, time) {
  const wind = weather === 'storm' ? 7 : weather === 'gusts' ? 4.5 : weather === 'breeze' ? 2 : 0.6;
  const gust = Math.sin(time * 0.9 + plane.x * 0.004) * wind + Math.sin(time * 2.7) * wind * 0.35;

  // Throttle spools; an empty tank means the engine coughs and dies.
  if (controls.throttleUp) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (controls.throttleDown) plane.throttle = clamp(plane.throttle - dt * 0.7, 0, 1);
  const power = plane.fuel > 0 ? plane.throttle : 0;
  plane.fuel = clamp(plane.fuel - dt * (0.10 + power * 0.52), 0, 100);

  // Control authority grows with airspeed: sluggish on the roll, crisp fast.
  const authority = clamp(plane.speed / 46, 0.12, 1.15);
  const targetRoll = controls.roll * 1.05;
  plane.roll += (targetRoll - plane.roll) * clamp(dt * 3.4 * authority + dt * 0.6, 0, 1);
  if (!plane.onGround) {
    plane.pitch = clamp(plane.pitch + controls.pitch * dt * 0.85 * authority, -0.72, 0.62);
    plane.pitch -= plane.pitch * dt * 0.35; // gentle stability
    const turnRate = Math.tan(clamp(plane.roll, -1.1, 1.1)) * 9.81 / Math.max(plane.speed, 18);
    plane.heading = wrapAngle(plane.heading + (turnRate + controls.rudder * 0.22 * authority) * dt);
  } else {
    plane.heading = wrapAngle(plane.heading + controls.rudder * dt * clamp(plane.speed / 22, 0, 1) * 0.5);
    plane.pitch = plane.speed > 34 && controls.pitch > 0 ? clamp(plane.pitch + dt * 0.5, 0, 0.3) : Math.max(0, plane.pitch - dt);
  }

  // Energy: thrust, drag (gear and flaps cost), gravity along the flight path.
  const drag = 0.0016 * plane.speed * plane.speed + (plane.gear ? 1.1 : 0) + (plane.flaps ? 1.6 : 0);
  const thrust = power * 15.5;
  plane.speed += (thrust - drag - Math.sin(plane.pitch) * 9.81) * dt;
  if (controls.brake) plane.speed -= dt * (plane.onGround ? 16 : 6);
  plane.speed = clamp(plane.speed, 0, MAX_SPEED);

  plane.stalled = !plane.onGround && plane.speed < STALL_SPEED;
  if (plane.stalled) plane.pitch = clamp(plane.pitch - dt * 0.9, -0.6, 0.62);

  const f = forwardVector(plane);
  const liftSink = plane.stalled ? -7.5 : clamp((plane.speed - 30) * 0.02, -1.2, 0.4) - Math.abs(Math.sin(plane.roll)) * 1.6 + (plane.flaps ? 0.8 : 0);
  plane.vx = f.x * plane.speed + gust * 0.35;
  plane.vz = f.z * plane.speed + gust * 0.2;
  plane.vy = plane.onGround ? 0 : f.y * plane.speed + liftSink;
  plane.x += plane.vx * dt;
  plane.z += plane.vz * dt;
  plane.y += plane.vy * dt;
  plane.gForce = 1 / Math.max(0.35, Math.cos(plane.roll)) + Math.max(0, controls.pitch) * plane.speed * 0.004;
  plane.propAngle += dt * (4 + power * 46);

  // Ground contact: a landing, a scrape, or a crash, read from the numbers.
  const ground = heightAt(plane.x, plane.z);
  const floorY = ground + 2.2;
  let event = null;
  if (plane.y <= floorY) {
    const descent = -plane.vy;
    const aligned = Math.abs(wrapAngle(plane.heading)) < 0.35 || Math.abs(Math.abs(wrapAngle(plane.heading)) - Math.PI) < 0.35;
    if (!plane.onGround) {
      if (onRunway(plane.x, plane.z) && plane.gear && aligned && descent < 6.5 && plane.speed < 62) {
        event = { type: 'touchdown', quality: descent < 2.2 ? 'greased' : descent < 4.2 ? 'firm' : 'heavy' };
      } else if (ground < 1) {
        event = { type: 'crash', reason: 'You ditched in the lagoon.' };
      } else if (!plane.gear && descent > 3.5) {
        event = { type: 'crash', reason: 'Belly-first into the ground, gear up.' };
      } else if (descent > 11 || Math.abs(plane.roll) > 0.85) {
        event = { type: 'crash', reason: 'The airframe could not take that arrival.' };
      } else {
        plane.hull = clamp(plane.hull - descent * 4, 0, 100);
        event = { type: 'scrape', descent };
        if (plane.hull <= 0) event = { type: 'crash', reason: 'The hull gave up on the hillside.' };
      }
    }
    plane.y = floorY;
    plane.onGround = true;
    if (plane.speed < 1.2 && onRunway(plane.x, plane.z)) plane.landed = true;
    if (!onRunway(plane.x, plane.z)) plane.speed = Math.max(0, plane.speed - dt * 22);
  } else if (plane.y > floorY + 1.5) {
    plane.onGround = false;
    plane.landed = false;
  }
  if (plane.y > 620) { plane.y = 620; plane.pitch = Math.min(plane.pitch, 0); }
  plane.x = clamp(plane.x, -2600, 2600);
  plane.z = clamp(plane.z, -3000, 2600);
  return event;
}
