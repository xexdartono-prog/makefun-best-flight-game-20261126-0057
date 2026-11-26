// Cockpit instruments and mission readouts: big altitude/speed/heading figures, lit
// analogue gauges along the panel, target guidance, warnings and the overlay screens.

import { RING_COURSE } from './world.js';
import { currentRing, distanceToRing } from './mission.js';

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  function panel(x, y, w, h, radius = 14) {
    ctx.fillStyle = 'rgba(8,26,40,0.78)';
    ctx.strokeStyle = 'rgba(140,210,240,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    ctx.stroke();
  }

  function headingDeg(plane) {
    const deg = Math.round(((plane.heading * 180) / Math.PI) % 360);
    return (deg + 360) % 360;
  }

  function drawTopReadouts(plane) {
    panel(W / 2 - 330, 14, 660, 74);
    const items = [
      ['ALT', `${Math.max(0, Math.round(plane.altitude))} m`],
      ['SPD', `${Math.round(plane.speed * 3.6)} km/h`],
      ['HDG', `${String(headingDeg(plane)).padStart(3, '0')}°`],
    ];
    items.forEach(([label, value], i) => {
      const x = W / 2 - 220 + i * 220;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8fd8f2';
      ctx.font = '700 17px sans-serif';
      ctx.fillText(label, x, 42);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 34px sans-serif';
      ctx.fillText(value, x, 76);
    });
    drawCompassStrip(plane);
  }

  function drawCompassStrip(plane) {
    const y = 100;
    panel(W / 2 - 190, y, 380, 30, 8);
    const hdg = headingDeg(plane);
    ctx.font = '700 15px sans-serif';
    ctx.textAlign = 'center';
    for (let d = -60; d <= 60; d += 15) {
      const mark = (((hdg + d) % 360) + 360) % 360;
      const x = W / 2 + d * 3;
      const label = mark === 0 ? 'N' : mark === 90 ? 'E' : mark === 180 ? 'S' : mark === 270 ? 'W' : String(mark);
      ctx.fillStyle = mark === 0 ? '#ffd76a' : '#cfe8f7';
      ctx.fillText(label, x, y + 21);
    }
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(W / 2 - 6, y + 2);
    ctx.lineTo(W / 2 + 6, y + 2);
    ctx.lineTo(W / 2, y + 10);
    ctx.closePath();
    ctx.fill();
  }

  function drawMissionPanel(plane, mission) {
    panel(W - 252, 14, 238, 196);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd76a';
    ctx.font = '800 20px sans-serif';
    ctx.fillText('LINTAS LANGIT', W - 232, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 19px sans-serif';
    ctx.fillText(`SCORE ${mission.score}`, W - 232, 74);
    const mins = Math.floor(mission.elapsed / 60);
    const secs = Math.floor(mission.elapsed % 60);
    ctx.fillText(`TIME ${mins}:${String(secs).padStart(2, '0')}`, W - 232, 100);
    ctx.fillText(`RINGS ${mission.ringsCleared}/${RING_COURSE.length}`, W - 232, 126);
    const dist = Math.round(distanceToRing(mission, plane));
    ctx.fillStyle = '#8fd8f2';
    ctx.font = '700 16px sans-serif';
    ctx.fillText(currentRing(mission) ? `NEXT RING ${dist} m` : `RUNWAY ${dist} m`, W - 232, 150);
    ctx.fillStyle = '#cfe8f7';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('FUEL', W - 232, 172);
    bar(W - 232, 178, 198, 10, mission.fuel / 100, mission.fuel < 25 ? '#ff6b5e' : '#7ee08a');
  }

  function bar(x, y, w, h, fraction, colour) {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, fraction)), h);
  }

  function gauge(cx, cy, r, label, needle01, readout) {
    ctx.fillStyle = '#0d2233';
    ctx.strokeStyle = '#9fd8ef';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,215,106,0.85)';
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
      ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
      ctx.stroke();
    }
    const needle = Math.PI * 0.75 + Math.max(0, Math.min(1, needle01)) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needle) * (r - 9), cy + Math.sin(needle) * (r - 9));
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fd8f2';
    ctx.font = '700 11px sans-serif';
    ctx.fillText(label, cx, cy + r - 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 14px sans-serif';
    ctx.fillText(readout, cx, cy + 16);
  }

  function artificialHorizon(cx, cy, r, plane) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(-plane.rollVisual);
    const pitchShift = plane.pitchVisual * r * 0.9;
    ctx.fillStyle = '#3f8fd2';
    ctx.fillRect(-r, -r + pitchShift, r * 2, r);
    ctx.fillStyle = '#8a6b45';
    ctx.fillRect(-r, pitchShift, r * 2, r);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-r, pitchShift - 1, r * 2, 2);
    ctx.restore();
    ctx.strokeStyle = '#9fd8ef';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy);
    ctx.lineTo(cx - 5, cy);
    ctx.lineTo(cx, cy + 5);
    ctx.lineTo(cx + 5, cy);
    ctx.lineTo(cx + 16, cy);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fd8f2';
    ctx.font = '700 11px sans-serif';
    ctx.fillText('ATTITUDE', cx, cy + r - 10);
  }

  function drawInstrumentPanel(plane, mission) {
    const y = H - 136;
    panel(W / 2 - 360, y, 720, 104, 18);
    gauge(W / 2 - 268, y + 52, 40, 'SPEED', plane.speed / 100, `${Math.round(plane.speed * 3.6)}`);
    artificialHorizon(W / 2 - 92, y + 52, 40, plane);
    gauge(W / 2 + 84, y + 52, 40, 'ALTITUDE', (plane.altitude % 1000) / 1000, `${Math.max(0, Math.round(plane.altitude))}`);
    gauge(W / 2 + 252, y + 52, 40, 'THROTTLE', plane.throttle, `${Math.round(plane.throttle * 100)}%`);
    ctx.textAlign = 'center';
    ctx.font = '800 15px sans-serif';
    ctx.fillStyle = plane.gearDown ? '#7ee08a' : '#a9c6d4';
    ctx.fillText(plane.gearDown ? 'GEAR DOWN' : 'GEAR UP', W / 2, y + 100);
    if (mission.fuel < 25 && Math.sin(mission.elapsed * 6) > 0) {
      ctx.fillStyle = '#ff6b5e';
      ctx.fillText('LOW FUEL', W / 2 - 170, y + 98);
    }
  }

  function drawTargetGuide(plane, mission, project, cam) {
    const ring = currentRing(mission);
    const target = ring
      ? { x: ring.x, y: ring.altitude, z: ring.z, label: `RING ${mission.nextRing + 1}` }
      : { x: 0, y: 30, z: 2180, label: 'RUNWAY 09' };
    const p = project(cam, target.x, target.y, target.z);
    ctx.textAlign = 'center';
    if (p && p.x > 30 && p.x < W - 30 && p.y > 140 && p.y < H - 140) {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 16);
      ctx.lineTo(p.x + 11, p.y);
      ctx.lineTo(p.x, p.y + 16);
      ctx.lineTo(p.x - 11, p.y);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.font = '800 15px sans-serif';
      ctx.fillText(target.label, p.x, p.y + 34);
      return;
    }
    const bearing = Math.atan2(target.x - plane.x, target.z - plane.z);
    let diff = bearing - plane.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const ax = W / 2 + Math.sin(diff) * 300;
    const ay = 210 + (diff > 2.6 || diff < -2.6 ? 60 : 0);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(diff);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(11, 10);
    ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 15px sans-serif';
    ctx.fillText(target.label, ax, ay + 34);
  }

  function drawBanner(mission, mode) {
    if (mode !== 'flying' && mode !== 'title') return;
    if (mission.elapsed > mission.bannerUntil) return;
    panel(W / 2 - 320, 142, 640, 46, 10);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 23px sans-serif';
    ctx.fillText(mission.banner, W / 2, 173);
  }

  function drawWarnings(plane, mission) {
    ctx.textAlign = 'center';
    ctx.font = '800 24px sans-serif';
    if (plane.stalled && Math.sin(mission.elapsed * 8) > -0.2) {
      ctx.fillStyle = '#ff5040';
      ctx.fillText('STALL — PUSH NOSE DOWN', W / 2, 228);
    }
    if (mission.fuel <= 0) {
      ctx.fillStyle = '#ff5040';
      ctx.fillText('ENGINE OUT — GLIDE TO THE RUNWAY', W / 2, 228);
    }
  }

  function drawControlsFooter() {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(230,245,252,0.92)';
    ctx.font = '600 14px sans-serif';
    ctx.fillText(
      'WASD / Arrows or Mouse: steer   Shift / Hold mouse: throttle   Space: brake   G: gear   P: pause   R: restart   M: mute',
      W / 2,
      H - 8,
    );
  }

  // Overlay panels sit in the upper half so the aircraft, terrain and instruments
  // stay visible behind them.
  function centredPanel(lines, title) {
    const top = 168;
    panel(W / 2 - 360, top, 720, 84 + lines.length * 32, 20);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = '800 42px sans-serif';
    ctx.fillText(title, W / 2, top + 58);
    ctx.fillStyle = '#eaf6fd';
    ctx.font = '600 20px sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, W / 2, top + 104 + i * 32));
  }

  function drawOverlay(mode, plane, mission, crashReason) {
    if (mode === 'title') {
      centredPanel(
        [
          'Thread six rings over the archipelago,',
          'then land on Runway 09 before the fuel runs dry.',
          '',
          'Steer: WASD / Arrow keys / Mouse',
          'Throttle: Shift or hold mouse · Brake: Space · Gear: G',
          '',
          'Press ENTER or click to fly',
        ],
        'LINTAS LANGIT',
      );
    } else if (mode === 'paused') {
      centredPanel(['Press P to resume', 'Press R to restart the sortie'], 'PAUSED');
    } else if (mode === 'crashed') {
      centredPanel(
        [crashReason, '', `Rings cleared: ${mission.ringsCleared}/${RING_COURSE.length}`, `Score: ${mission.score}`, '', 'Press R to fly again'],
        'CRASHED',
      );
    } else if (mode === 'complete') {
      centredPanel(
        [
          mission.landingGrade,
          '',
          `Final score: ${mission.score}`,
          `Time: ${Math.floor(mission.elapsed / 60)}:${String(Math.floor(mission.elapsed % 60)).padStart(2, '0')} · Fuel left: ${Math.round(mission.fuel)}%`,
          '',
          'Press R to fly the sortie again',
        ],
        'MISSION COMPLETE',
      );
    }
  }

  function draw(plane, mission, mode, crashReason, project, cam) {
    drawTopReadouts(plane);
    drawMissionPanel(plane, mission);
    drawInstrumentPanel(plane, mission);
    if (mode === 'flying' || mode === 'title') drawTargetGuide(plane, mission, project, cam);
    drawBanner(mission, mode);
    drawWarnings(plane, mission);
    drawControlsFooter();
    drawOverlay(mode, plane, mission, crashReason);
  }

  return { draw };
}
