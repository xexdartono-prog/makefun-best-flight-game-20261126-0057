// Pseudo-3D chase-view renderer: perspective-projected terrain grid, runway, rings,
// clouds and the player's aircraft, all drawn with plain Canvas 2D shapes.

import { CLOUDS, RUNWAY, RING_COURSE, groundColour, heightAt } from './world.js';

const FOG_COLOUR = [196, 222, 238];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const focal = H * 1.08;

  function cameraOf(plane) {
    const fx = Math.sin(plane.heading);
    const fz = Math.cos(plane.heading);
    return {
      x: plane.x - fx * 44,
      z: plane.z - fz * 44,
      y: plane.altitude + 13,
      fx,
      fz,
      rx: fz,
      rz: -fx,
      horizonY: H * 0.46 + plane.pitchVisual * 150,
      roll: plane.rollVisual,
    };
  }

  // World point to screen point; null when behind the camera.
  function project(cam, x, y, z) {
    const dx = x - cam.x;
    const dz = z - cam.z;
    const depth = dx * cam.fx + dz * cam.fz;
    if (depth < 6) return null;
    const side = dx * cam.rx + dz * cam.rz;
    let sx = W / 2 + (side / depth) * focal;
    let sy = cam.horizonY - ((y - cam.y) / depth) * focal;
    const cosR = Math.cos(-cam.roll * 0.55);
    const sinR = Math.sin(-cam.roll * 0.55);
    const ox = sx - W / 2;
    const oy = sy - H / 2;
    sx = W / 2 + ox * cosR - oy * sinR;
    sy = H / 2 + ox * sinR + oy * cosR;
    return { x: sx, y: sy, depth };
  }

  function rgbOf(hex) {
    return [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
    ];
  }

  // Mix a colour toward the horizon haze as depth grows.
  function fogged(rgb, depth) {
    const t = Math.min(1, Math.max(0, (depth - 1200) / 4200));
    const mix = (c, f) => Math.round(c + (f - c) * t * 0.62);
    return `rgb(${mix(rgb[0], FOG_COLOUR[0])},${mix(rgb[1], FOG_COLOUR[1])},${mix(rgb[2], FOG_COLOUR[2])})`;
  }

  // Slope shading: faces rising toward the camera catch more light.
  function shaded(hex, amount) {
    return rgbOf(hex).map((c) => Math.max(0, Math.min(255, c + amount)));
  }

  function drawSky(cam) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#2f6fb4');
    grad.addColorStop(0.42, '#79b5d9');
    grad.addColorStop(0.62, '#c4deee');
    grad.addColorStop(1, '#dceef7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Sun disc fixed to the north-east so turns read against the sky.
    const sun = project(cam, cam.x + 2600, cam.y + 1500, cam.z + 4200);
    if (sun) {
      const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 130);
      glow.addColorStop(0, 'rgba(255,244,190,0.95)');
      glow.addColorStop(0.25, 'rgba(255,238,170,0.55)');
      glow.addColorStop(1, 'rgba(255,238,170,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, 130, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6cf';
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, 26, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTerrain(cam) {
    const rows = 34;
    const cols = 33;
    const depths = [];
    for (let i = 0; i < rows; i++) depths.push(34 * Math.pow(1.19, i));
    const grid = [];
    for (let r = 0; r < rows; r++) {
      const depth = depths[r];
      const row = [];
      for (let c = 0; c < cols; c++) {
        const side = ((c / (cols - 1)) * 2 - 1) * depth * 1.25;
        const wx = cam.x + cam.fx * depth + cam.rx * side;
        const wz = cam.z + cam.fz * depth + cam.rz * side;
        const h = Math.max(0, heightAt(wx, wz));
        row.push({ wx, wz, h, p: project(cam, wx, h, wz) });
      }
      grid.push(row);
    }
    for (let r = rows - 2; r >= 0; r--) {
      for (let c = 0; c < cols - 1; c++) {
        const a = grid[r][c];
        const b = grid[r][c + 1];
        const d = grid[r + 1][c + 1];
        const e = grid[r + 1][c];
        if (!a.p || !b.p || !d.p || !e.p) continue;
        const midH = (a.h + b.h + d.h + e.h) / 4;
        const base = groundColour(a.wx, a.wz, midH);
        const slope = Math.max(-30, Math.min(30, (e.h - a.h) * 1.1));
        ctx.fillStyle = fogged(shaded(base, midH > 2 ? slope : 0), depths[r]);
        ctx.beginPath();
        ctx.moveTo(a.p.x, a.p.y);
        ctx.lineTo(b.p.x, b.p.y);
        ctx.lineTo(d.p.x, d.p.y);
        ctx.lineTo(e.p.x, e.p.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        if (midH > 2 && slope > 10) {
          ctx.fillStyle = 'rgba(255,255,240,0.10)';
          ctx.fill();
        }
      }
    }
  }

  function quad(cam, points, fill) {
    const projected = points.map((pt) => project(cam, pt[0], pt[1], pt[2]));
    if (projected.some((p) => !p)) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(projected[0].x, projected[0].y);
    for (let i = 1; i < projected.length; i++) ctx.lineTo(projected[i].x, projected[i].y);
    ctx.closePath();
    ctx.fill();
  }

  function drawRunway(cam, time) {
    const y = RUNWAY.height + 0.6;
    const x0 = RUNWAY.centreX - RUNWAY.halfWidth;
    const x1 = RUNWAY.centreX + RUNWAY.halfWidth;
    // The strip is drawn in short segments so the part ahead of the camera still
    // shows when the aircraft is already rolling on it.
    for (let z = RUNWAY.thresholdZ; z < RUNWAY.farEndZ; z += 60) {
      quad(cam, [[x0, y, z], [x1, y, z], [x1, y, z + 60], [x0, y, z + 60]], '#3c434b');
    }
    // Threshold piano keys.
    for (let i = 0; i < 6; i++) {
      const sx = x0 + 4 + i * ((RUNWAY.halfWidth * 2 - 8) / 6);
      quad(cam, [[sx, y + 0.2, RUNWAY.thresholdZ + 8], [sx + 6, y + 0.2, RUNWAY.thresholdZ + 8], [sx + 6, y + 0.2, RUNWAY.thresholdZ + 52], [sx, y + 0.2, RUNWAY.thresholdZ + 52]], '#f4f6f8');
    }
    // Centreline dashes.
    for (let z = RUNWAY.thresholdZ + 90; z < RUNWAY.farEndZ - 40; z += 90) {
      quad(cam, [[-2.2, y + 0.2, z], [2.2, y + 0.2, z], [2.2, y + 0.2, z + 42], [-2.2, y + 0.2, z + 42]], '#eef2f5');
    }
    // Edge lights, glowing so the strip reads from far out.
    const blink = 0.75 + 0.25 * Math.sin(time * 3);
    for (let z = RUNWAY.thresholdZ; z <= RUNWAY.farEndZ; z += 110) {
      for (const lx of [x0 - 3, x1 + 3]) {
        const p = project(cam, lx, y + 1.5, z);
        if (!p) continue;
        const r = Math.max(1.6, 260 / p.depth);
        ctx.fillStyle = `rgba(255,214,120,${blink})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // PAPI glidepath lights left of the threshold: two white, two red.
    for (let i = 0; i < 4; i++) {
      const p = project(cam, x0 - 16 - i * 7, y + 1.5, RUNWAY.thresholdZ + 60);
      if (!p) continue;
      ctx.fillStyle = i < 2 ? '#ffffff' : '#ff5040';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2, 300 / p.depth), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRings(cam, mission, time) {
    const order = RING_COURSE.map((ring, i) => ({ ring, i })).sort((a, b) => {
      const da = Math.hypot(a.ring.x - cam.x, a.ring.z - cam.z);
      const db = Math.hypot(b.ring.x - cam.x, b.ring.z - cam.z);
      return db - da;
    });
    for (const { ring, i } of order) {
      if (i < mission.nextRing) continue; // cleared rings leave the sky to the course ahead
      const p = project(cam, ring.x, ring.altitude, ring.z);
      if (!p) continue;
      const radiusPx = (ring.radius / p.depth) * focal;
      if (radiusPx < 3 || radiusPx > 430) continue;
      const viewDot = Math.abs((ring.z - cam.z) / Math.max(1, p.depth));
      const squash = Math.max(0.22, Math.min(1, viewDot));
      const isNext = i === mission.nextRing;
      const cleared = i < mission.nextRing;
      const pulse = isNext ? 1 + 0.05 * Math.sin(time * 4) : 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(1, squash);
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * pulse, 0, Math.PI * 2);
      if (isNext) {
        ctx.fillStyle = 'rgba(255,196,64,0.13)';
        ctx.fill();
        ctx.lineWidth = Math.max(3, radiusPx * 0.09);
        ctx.strokeStyle = '#ffc440';
        ctx.shadowColor = '#ffdf7a';
        ctx.shadowBlur = 18;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.lineWidth = Math.max(1.5, radiusPx * 0.035);
        ctx.strokeStyle = '#fff3c4';
        ctx.stroke();
      } else {
        ctx.lineWidth = Math.max(1.5, radiusPx * 0.04);
        ctx.strokeStyle = 'rgba(110,220,255,0.45)';
        ctx.stroke();
      }
      ctx.restore();
      if (isNext) {
        ctx.fillStyle = '#ffe9a8';
        ctx.font = `700 ${Math.max(13, Math.min(24, radiusPx * 0.3))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`RING ${i + 1}`, p.x, p.y - radiusPx * squash - 10);
      }
    }
  }

  function drawClouds(cam) {
    const sorted = [...CLOUDS].sort((a, b) => {
      const da = Math.hypot(a.x - cam.x, a.z - cam.z);
      const db = Math.hypot(b.x - cam.x, b.z - cam.z);
      return db - da;
    });
    for (const cloud of sorted) {
      const p = project(cam, cloud.x, cloud.altitude, cloud.z);
      if (!p) continue;
      const w = (cloud.size / p.depth) * focal;
      if (w < 8) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      for (const [ox, oy, s] of [[0, 0, 1], [-0.42, 0.08, 0.62], [0.4, 0.1, 0.7], [0.05, -0.16, 0.55]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, w * 0.5 * s, w * 0.2 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Volcano smoke column.
    const smoke = project(cam, -950, 470, 2150);
    if (smoke) {
      ctx.fillStyle = 'rgba(240,240,240,0.5)';
      for (let i = 0; i < 4; i++) {
        const r = (26 + i * 16) * (600 / Math.max(200, smoke.depth));
        ctx.beginPath();
        ctx.arc(smoke.x + i * r * 0.35, smoke.y - i * r * 0.8, Math.max(3, r), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawShadow(cam, plane) {
    const ground = Math.max(0, heightAt(plane.x, plane.z));
    const p = project(cam, plane.x, ground + 1, plane.z);
    if (!p) return;
    const heightAbove = Math.max(0, plane.altitude - ground);
    const size = Math.max(6, (46 / p.depth) * focal * (1 - Math.min(0.6, heightAbove / 900)));
    ctx.fillStyle = 'rgba(10,30,20,0.22)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, size, size * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawAircraft(plane, time) {
    const cx = W / 2;
    const cy = H * 0.68 + plane.pitchVisual * 26;
    const wing = W * 0.36;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(plane.rollVisual * 0.8);
    // Landing light beam when the gear is down.
    if (plane.gearDown) {
      const beam = ctx.createLinearGradient(0, -30, 0, -190);
      beam.addColorStop(0, 'rgba(255,246,200,0.35)');
      beam.addColorStop(1, 'rgba(255,246,200,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-14, -34);
      ctx.lineTo(14, -34);
      ctx.lineTo(70, -200);
      ctx.lineTo(-70, -200);
      ctx.closePath();
      ctx.fill();
    }
    // Main wing with orange tips.
    ctx.fillStyle = '#1f7a8c';
    ctx.beginPath();
    ctx.moveTo(-wing / 2, 6);
    ctx.lineTo(-wing * 0.18, -16);
    ctx.lineTo(wing * 0.18, -16);
    ctx.lineTo(wing / 2, 6);
    ctx.lineTo(wing / 2 - 10, 20);
    ctx.lineTo(-wing / 2 + 10, 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f08c2e';
    ctx.fillRect(-wing / 2, 2, 34, 14);
    ctx.fillRect(wing / 2 - 34, 2, 34, 14);
    // Tailplane and fin.
    ctx.fillStyle = '#1f7a8c';
    ctx.beginPath();
    ctx.moveTo(-62, 52);
    ctx.lineTo(62, 52);
    ctx.lineTo(48, 66);
    ctx.lineTo(-48, 66);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d64541';
    ctx.beginPath();
    ctx.moveTo(-7, 62);
    ctx.lineTo(7, 62);
    ctx.lineTo(5, 18);
    ctx.lineTo(-5, 18);
    ctx.closePath();
    ctx.fill();
    // Fuselage, seen from behind and above: wide tail tapering to the nose.
    const body = ctx.createLinearGradient(0, -64, 0, 66);
    body.addColorStop(0, '#fdf6e3');
    body.addColorStop(1, '#e8d9b0');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-13, 62);
    ctx.quadraticCurveTo(-26, 6, -15, -34);
    ctx.quadraticCurveTo(-8, -58, 0, -62);
    ctx.quadraticCurveTo(8, -58, 15, -34);
    ctx.quadraticCurveTo(26, 6, 13, 62);
    ctx.quadraticCurveTo(0, 70, -13, 62);
    ctx.closePath();
    ctx.fill();
    // Canopy glass.
    ctx.fillStyle = '#7fd4e8';
    ctx.beginPath();
    ctx.ellipse(0, -18, 11, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(-3, -26, 4, 9, -0.3, 0, Math.PI * 2);
    ctx.fill();
    // Propeller blur at the nose.
    const propAlpha = 0.18 + plane.throttle * 0.3;
    ctx.fillStyle = `rgba(40,44,52,${propAlpha})`;
    ctx.beginPath();
    ctx.ellipse(0, -64, 46, 7, Math.sin(time * 40) * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#39424e';
    ctx.beginPath();
    ctx.arc(0, -64, 5, 0, Math.PI * 2);
    ctx.fill();
    // Gear legs and wheels.
    if (plane.gearDown) {
      ctx.strokeStyle = '#39424e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-30, 16);
      ctx.lineTo(-36, 36);
      ctx.moveTo(30, 16);
      ctx.lineTo(36, 36);
      ctx.stroke();
      ctx.fillStyle = '#20262e';
      ctx.beginPath();
      ctx.arc(-37, 40, 7, 0, Math.PI * 2);
      ctx.arc(37, 40, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Navigation lights: red port, green starboard, white tail strobe.
    ctx.fillStyle = '#ff4b3e';
    ctx.beginPath();
    ctx.arc(-wing / 2 + 4, 8, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3ee06f';
    ctx.beginPath();
    ctx.arc(wing / 2 - 4, 8, 5, 0, Math.PI * 2);
    ctx.fill();
    if (Math.sin(time * 6) > 0.55) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 66, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawScene(plane, mission, time) {
    const cam = cameraOf(plane);
    drawSky(cam);
    drawTerrain(cam);
    drawRunway(cam, time);
    drawClouds(cam);
    drawRings(cam, mission, time);
    drawShadow(cam, plane);
    drawAircraft(plane, time);
    return cam;
  }

  return { drawScene, projectFor: (plane) => cameraOf(plane), project, width: W, height: H };
}
