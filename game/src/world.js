// The archipelago Lintas Langit flies over: island heightfield, the runway strip,
// the ring course and the cloud field. World axes: x east, z north, heights in metres.

export const SEA_LEVEL = 0;

// Each island is a smooth hill; the volcano uses a sharper cone profile.
const ISLANDS = [
  { x: 0, z: -650, radius: 520, height: 42, cone: false }, // home islet behind the start
  { x: -1450, z: 650, radius: 620, height: 95, cone: false }, // west farmland island
  { x: -950, z: 2150, radius: 720, height: 430, cone: true }, // volcano island
  { x: 1350, z: 1950, radius: 660, height: 118, cone: false }, // east forest island
  { x: 950, z: -250, radius: 380, height: 36, cone: false }, // south-east sand islet
  { x: 650, z: 3300, radius: 430, height: 64, cone: false }, // far north islet
  { x: -250, z: 3400, radius: 500, height: 78, cone: false }, // north-west ridge
  { x: 0, z: 2620, radius: 850, height: 58, cone: false }, // runway island
];

// Runway 09 runs north along +z on the runway island, flattened to strip height.
export const RUNWAY = {
  centreX: 0,
  thresholdZ: 2180,
  farEndZ: 3060,
  halfWidth: 34,
  height: 14,
  headingDeg: 0,
};

// Six gates loop the pilot around the islands and line up the final approach.
export const RING_COURSE = [
  { x: 0, z: 720, altitude: 240, radius: 95 },
  { x: -680, z: 1420, altitude: 305, radius: 90 },
  { x: -330, z: 2240, altitude: 270, radius: 85 },
  { x: 720, z: 2460, altitude: 325, radius: 90 },
  { x: 880, z: 1520, altitude: 245, radius: 85 },
  { x: 0, z: 1180, altitude: 185, radius: 95 },
];

export const START = { x: 0, z: 120, altitude: 235, heading: 0, speed: 56 };

function islandHeight(island, x, z) {
  const dx = x - island.x;
  const dz = z - island.z;
  const d = Math.sqrt(dx * dx + dz * dz) / island.radius;
  if (d >= 1) return 0;
  if (island.cone) {
    const cone = Math.pow(1 - d, 1.35);
    const craterDip = d < 0.09 ? (0.09 - d) * 900 : 0;
    return island.height * cone - craterDip;
  }
  const dome = Math.cos(d * Math.PI * 0.5);
  return island.height * dome * dome;
}

function runwayFlatten(x, z, height) {
  const margin = 150;
  const inX = Math.abs(x - RUNWAY.centreX) < RUNWAY.halfWidth + margin;
  const inZ = z > RUNWAY.thresholdZ - margin && z < RUNWAY.farEndZ + margin;
  if (!inX || !inZ) return height;
  const dx = Math.max(0, Math.abs(x - RUNWAY.centreX) - RUNWAY.halfWidth) / margin;
  const dz = Math.max(0, RUNWAY.thresholdZ - z, z - RUNWAY.farEndZ) / margin;
  const t = Math.min(1, Math.max(dx, dz));
  const smooth = t * t * (3 - 2 * t);
  return RUNWAY.height + (height - RUNWAY.height) * smooth;
}

// Terrain height at a world point; at or below zero means open sea.
export function heightAt(x, z) {
  let h = -14;
  for (const island of ISLANDS) {
    h += islandHeight(island, x, z);
  }
  return runwayFlatten(x, z, h);
}

export function isOnRunway(x, z) {
  return (
    Math.abs(x - RUNWAY.centreX) <= RUNWAY.halfWidth &&
    z >= RUNWAY.thresholdZ &&
    z <= RUNWAY.farEndZ
  );
}

// Farmland patchwork on low ground: a stable hash picks the field tint per parcel.
function fieldTint(x, z) {
  const parcel = Math.floor(x / 150) * 73856093 ^ Math.floor(z / 150) * 19349663;
  const pick = Math.abs(parcel) % 3;
  if (pick === 0) return '#8fbf5a';
  if (pick === 1) return '#a8c95e';
  return '#7cab4c';
}

// Ground colour for a height, before distance fog is mixed in by the renderer.
export function groundColour(x, z, height) {
  if (height <= 1.5) return '#2e7fb8';
  if (height < 7) return '#e3cf8f';
  if (height < 55) return fieldTint(x, z);
  if (height < 140) return '#4e8f4a';
  if (height < 260) return '#5d7a52';
  if (height < 360) return '#8a7a63';
  return '#d9d4c8';
}

// Fixed cloud puffs, projected as billboards by the renderer.
export const CLOUDS = [
  { x: -500, z: 900, altitude: 520, size: 260 },
  { x: 600, z: 1300, altitude: 560, size: 320 },
  { x: -1200, z: 2600, altitude: 610, size: 380 },
  { x: 1100, z: 2800, altitude: 540, size: 300 },
  { x: 150, z: 2100, altitude: 580, size: 240 },
  { x: -300, z: 300, altitude: 500, size: 220 },
  { x: 1500, z: 800, altitude: 590, size: 340 },
  { x: -1600, z: 1400, altitude: 530, size: 280 },
];
