// Lintas Langit game loop: flight model, sortie state machine and the wiring between
// input, world, mission, renderer, HUD and sound. Also holds the four still scenes the
// entry screenshots are taken from (?shot=1..4), each a real frame of this same code.

import { RUNWAY, START, heightAt, isOnRunway } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  burnFuel,
  checkRingPass,
  createMission,
  finishMission,
  judgeTouchdown,
} from './mission.js';
import { createRenderer } from './render.js';
import { createHud } from './hud.js';

const canvas = document.getElementById('sky');
const stage = document.getElementById('stage');
const input = createInput(canvas);
const audio = createAudio();
const renderer = createRenderer(canvas);
const hud = createHud(canvas);

function freshPlane() {
  return {
    x: START.x,
    z: START.z,
    altitude: START.altitude,
    heading: START.heading,
    speed: START.speed,
    throttle: 0.55,
    verticalSpeed: 0,
    pitchVisual: 0,
    rollVisual: 0,
    gearDown: false,
    stalled: false,
    onGround: false,
  };
}

let plane = freshPlane();
let mission = createMission();
let mode = 'title';
let crashReason = '';
let clock = 0;
let lastStamp = performance.now();

function resetSortie() {
  plane = freshPlane();
  mission = createMission();
  crashReason = '';
  mode = 'flying';
  stage.classList.add('playing');
}

function crash(reason) {
  mode = 'crashed';
  crashReason = reason;
  audio.crash();
  audio.setEngine(0, false);
}

function touchDown() {
  const groundY = Math.max(0, heightAt(plane.x, plane.z));
  plane.altitude = groundY + 1.5;
  if (groundY <= 0.5) {
    crash('Ditched in the sea');
    return;
  }
  if (!isOnRunway(plane.x, plane.z)) {
    crash('Flew into the terrain');
    return;
  }
  const verdict = judgeTouchdown(plane);
  if (!verdict.ok) {
    crash(verdict.reason);
    return;
  }
  plane.onGround = true;
  plane.verticalSpeed = 0;
  audio.landingThud();
  if (mission.nextRing >= 6) {
    mission.banner = `${verdict.reason} — rolling out`;
    mission.bannerUntil = mission.elapsed + 5;
  } else {
    mission.banner = 'Landed early — take off and finish the rings';
    mission.bannerUntil = mission.elapsed + 5;
  }
}

function stepFlight(dt, controls) {
  const previous = { x: plane.x, z: plane.z, altitude: plane.altitude };
  const hasFuel = burnFuel(mission, plane.throttle, dt);
  plane.throttle = Math.max(0, Math.min(1, plane.throttle + controls.throttleDelta));
  if (!hasFuel) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);

  if (plane.onGround) {
    plane.speed = Math.max(0, plane.speed - dt * (plane.throttle > 0.75 ? -14 : 9));
    plane.x += Math.sin(plane.heading) * plane.speed * dt;
    plane.z += Math.cos(plane.heading) * plane.speed * dt;
    plane.altitude = Math.max(0, heightAt(plane.x, plane.z)) + 1.5;
    plane.pitchVisual += (0 - plane.pitchVisual) * Math.min(1, dt * 4);
    plane.rollVisual += (0 - plane.rollVisual) * Math.min(1, dt * 4);
    if (plane.speed > 32 && controls.pitch > 0.35) {
      plane.onGround = false;
      plane.verticalSpeed = 4;
      mission.banner = 'Airborne again — finish the rings';
      mission.bannerUntil = mission.elapsed + 3;
    }
    if (mission.nextRing >= 6 && plane.speed < 2.5) {
      finishMission(mission, { smooth: true, reason: 'Greased it on' });
      mode = 'complete';
      audio.setEngine(0, false);
    }
    audio.setEngine(plane.throttle, hasFuel);
    return;
  }

  const targetSpeed = 16 + plane.throttle * 78;
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.55);
  plane.speed -= plane.verticalSpeed * dt * 0.14;
  plane.speed = Math.max(8, Math.min(105, plane.speed));

  const groundY = Math.max(0, heightAt(plane.x, plane.z));
  plane.stalled = plane.speed < 26 && plane.altitude > groundY + 6;
  let climbTarget = controls.pitch * plane.speed * 0.34;
  if (plane.stalled) climbTarget = -13;
  plane.verticalSpeed += (climbTarget - plane.verticalSpeed) * Math.min(1, dt * 2.2);

  const turnRate = 0.52 * Math.min(1.25, 34 / Math.max(20, plane.speed));
  plane.heading += controls.turn * turnRate * dt;
  plane.rollVisual += (controls.turn * 0.72 - plane.rollVisual) * Math.min(1, dt * 5);
  const pitchTarget = plane.stalled ? -0.42 : controls.pitch * 0.5;
  plane.pitchVisual += (pitchTarget - plane.pitchVisual) * Math.min(1, dt * 4);

  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;
  plane.altitude += plane.verticalSpeed * dt;
  if (plane.altitude > 900) plane.altitude = 900;

  const points = checkRingPass(mission, previous, plane);
  if (points > 0) audio.ringChime();

  if (plane.altitude <= groundY + 1.5) touchDown();
  audio.setEngine(plane.throttle, hasFuel && mode === 'flying');
}

function handlePresses(pressed) {
  if (pressed.has('KeyM')) audio.toggleMute();
  if (mode === 'title' && (pressed.has('Enter') || pressed.has('MouseDown'))) {
    audio.unlock();
    resetSortie();
    return;
  }
  if ((mode === 'crashed' || mode === 'complete') && pressed.has('KeyR')) {
    audio.unlock();
    resetSortie();
    return;
  }
  if (pressed.has('KeyP')) {
    if (mode === 'flying') mode = 'paused';
    else if (mode === 'paused') mode = 'flying';
  }
  if (mode === 'flying') {
    if (pressed.has('KeyR')) resetSortie();
    if (pressed.has('KeyG')) plane.gearDown = !plane.gearDown;
  }
}

// Still scenes for the entry screenshots: real frames of this code with the aircraft
// placed at four moments of the sortie. Physics pauses; instruments stay live.
function applyShotScene(shot) {
  stage.classList.add('playing');
  if (shot === 1) {
    plane = freshPlane();
    mission = createMission();
    mission.bannerUntil = 999;
    mode = 'flying';
  } else if (shot === 2) {
    plane = { ...freshPlane(), x: -180, z: 1920, altitude: 318, heading: -0.28, speed: 63, throttle: 0.62, rollVisual: -0.34, pitchVisual: 0.08 };
    mission = createMission();
    mission.nextRing = 2;
    mission.ringsCleared = 2;
    mission.score = 2650;
    mission.elapsed = 96;
    mission.banner = 'Ring 2 clear! Next: Ring 3';
    mission.bannerUntil = 999;
    mode = 'flying';
  } else if (shot === 3) {
    plane = { ...freshPlane(), x: 0, z: 1705, altitude: 96, heading: 0, speed: 41, throttle: 0.3, gearDown: true, pitchVisual: -0.1 };
    mission = createMission();
    mission.nextRing = 6;
    mission.ringsCleared = 6;
    mission.score = 7200;
    mission.elapsed = 188;
    mission.fuel = 38;
    mission.banner = 'All rings clear — land on Runway 09';
    mission.bannerUntil = 999;
    mode = 'flying';
  } else if (shot === 4) {
    plane = { ...freshPlane(), x: 0, z: 2380, altitude: RUNWAY.height + 1.5, heading: 0, speed: 0, throttle: 0, gearDown: true, onGround: true };
    mission = createMission();
    mission.nextRing = 6;
    mission.ringsCleared = 6;
    mission.elapsed = 214;
    mission.fuel = 41;
    finishMission(mission, { smooth: true, reason: 'Greased it on' });
    mission.score = 8450;
    mode = 'complete';
  }
}

const shotParam = Number(new URLSearchParams(window.location.search).get('shot') || 0);
if (shotParam >= 1 && shotParam <= 4) applyShotScene(shotParam);

function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  clock += dt;
  const controls = input.poll();
  if (!shotParam) handlePresses(controls.pressed);
  if (mode === 'flying' && !shotParam) {
    mission.elapsed += dt;
    stepFlight(dt, controls);
  } else if (mode === 'title') {
    plane.pitchVisual = Math.sin(clock * 0.7) * 0.05;
    plane.rollVisual = Math.sin(clock * 0.4) * 0.08;
  }
  const cam = renderer.drawScene(plane, mission, clock);
  hud.draw(plane, mission, mode, crashReason, renderer.project, cam);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
