// The sortie: thread six rings in order, then put the aircraft down on Runway 09.
// Score rewards clean ring passes, a gentle touchdown and finishing with fuel to spare.

import { RING_COURSE, RUNWAY, isOnRunway } from './world.js';

export const FUEL_START = 100;
export const RING_POINTS = 1000;

export function createMission() {
  return {
    nextRing: 0,
    ringsCleared: 0,
    score: 0,
    fuel: FUEL_START,
    elapsed: 0,
    banner: 'Fly through Ring 1',
    bannerUntil: 6,
    finished: false,
    landingGrade: '',
  };
}

export function currentRing(mission) {
  return mission.nextRing < RING_COURSE.length ? RING_COURSE[mission.nextRing] : null;
}

// A ring counts when the aircraft crosses its plane inside the hoop; the centre bonus
// pays more the closer to the middle the crossing is. Returns points won, else 0.
export function checkRingPass(mission, previous, plane) {
  const ring = currentRing(mission);
  if (!ring) return 0;
  const crossed =
    (previous.z - ring.z) * (plane.z - ring.z) <= 0 && previous.z !== plane.z;
  if (!crossed) return 0;
  const span = plane.z - previous.z;
  const t = span === 0 ? 0 : (ring.z - previous.z) / span;
  const crossX = previous.x + (plane.x - previous.x) * t;
  const crossAlt = previous.altitude + (plane.altitude - previous.altitude) * t;
  const offCentre = Math.hypot(crossX - ring.x, crossAlt - ring.altitude);
  if (offCentre > ring.radius) return 0;
  const centreBonus = Math.round(400 * (1 - offCentre / ring.radius));
  const points = RING_POINTS + centreBonus;
  mission.score += points;
  mission.ringsCleared += 1;
  mission.nextRing += 1;
  mission.banner =
    mission.nextRing < RING_COURSE.length
      ? `Ring ${mission.ringsCleared} clear! Next: Ring ${mission.nextRing + 1}`
      : 'All rings clear — land on Runway 09';
  mission.bannerUntil = mission.elapsed + 4;
  return points;
}

// Judge a touchdown: runway position, gear, speed, sink rate and heading must all be kind.
export function judgeTouchdown(plane) {
  if (!isOnRunway(plane.x, plane.z)) return { ok: false, reason: 'Off the runway' };
  if (!plane.gearDown) return { ok: false, reason: 'Gear was up' };
  const headingError = Math.abs(wrapAngle(plane.heading));
  if (headingError > 0.35) return { ok: false, reason: 'Crossed up on landing' };
  if (plane.speed > 52) return { ok: false, reason: 'Too fast at touchdown' };
  if (plane.verticalSpeed < -7) return { ok: false, reason: 'Hit the runway too hard' };
  const smooth = plane.verticalSpeed > -2.2 && plane.speed < 40;
  return { ok: true, reason: smooth ? 'Greased it on' : 'Firm arrival', smooth };
}

export function finishMission(mission, verdict) {
  const landingBonus = verdict.smooth ? 1500 : 800;
  const fuelBonus = Math.round(mission.fuel * 8);
  const timeBonus = Math.max(0, Math.round(2400 - mission.elapsed * 6));
  mission.score += landingBonus + fuelBonus + timeBonus;
  mission.landingGrade = verdict.reason;
  mission.finished = true;
  mission.banner = 'Mission complete';
  mission.bannerUntil = mission.elapsed + 999;
  return { landingBonus, fuelBonus, timeBonus };
}

export function burnFuel(mission, throttle, dt) {
  mission.fuel = Math.max(0, mission.fuel - dt * (0.55 + throttle * 1.5));
  return mission.fuel > 0;
}

export function distanceToRing(mission, plane) {
  const ring = currentRing(mission);
  if (!ring) {
    return Math.hypot(plane.x - RUNWAY.centreX, plane.z - RUNWAY.thresholdZ);
  }
  return Math.hypot(plane.x - ring.x, plane.z - ring.z, plane.altitude - ring.altitude);
}

function wrapAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
