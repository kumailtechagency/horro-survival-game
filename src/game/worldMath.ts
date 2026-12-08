import { BiomeId, BiomeWeights, LandmarkDef, SecurityCameraDef, SurfaceType } from './types';

// Massive endless-feeling dark forest wilderness: 1,700m x 1,700m playable area, 2,200m+ terrain & distant horizon
export const WORLD_RADIUS = 850;
export const TERRAIN_SIZE = 2200;
export const WATER_LEVEL = 0.0;

// Central Elevated Forest Tower-House above the treetops
export const TOWER_X = 0;
export const TOWER_Z = -16;
export const TOWER_DECK_OFFSET = 13.5;
export const TOWER_DECK_HALF = 6.0;
export const TOWER_CABIN_HALF = 4.3;
export const TOWER_DOOR_HALF_W = 1.15;

// Heavy Wooden Timber Truss Bridge over the Forest River on the main road
export const BRIDGE_X = -48;
export const BRIDGE_Z = 18;
export const BRIDGE_HALF_LEN = 18.0; // Span x = -66 .. -30
export const BRIDGE_HALF_WIDTH = 4.5;
export const BRIDGE_RAMP_LEN = 7.0;
export const BRIDGE_DECK_Y = 3.35;

// Single cohesive Deep-Green Forest Horror Biome (sub-sectors kept for map/beacon indexing)
export const BIOME_LABELS: Record<BiomeId, string> = {
  redwood: 'Dark Timber Hollow',
  alpine: 'Misty Ridge Canopy',
  autumn: 'Deep Moss Thicket',
  tropical: 'Riverbank Willow Marsh',
};

export const BIOME_ACCENTS: Record<BiomeId, string> = {
  redwood: '#4d9e64',
  alpine: '#5d9276',
  autumn: '#3e8554',
  tropical: '#469c81',
};

/**
 * Winding Mountain-to-Lagoon River Control Points
 * Crosses directly beneath the Wooden Timber Bridge at (-48, 18)!
 */
export const RIVER_WAYPOINTS: readonly [number, number, number, number][] = [
  [-510, -480, 15, 24.5],
  [-355, -430, 16, 17.8],
  [-305, -280, 18, 12.2],
  [-165, -230, 18, 7.8],
  [-122, -108, 19, 4.5],
  [-56, -46, 18, 2.3],
  [-46, 36, 18, 1.0],
  [-12, 98, 20, 0.35],
  [48, 128, 24, 0.08],
  [125, 152, 32, 0.0],
  [205, 195, 44, 0.0],
];

export const LANDMARKS: LandmarkDef[] = [
  {
    id: 'arrival-harbor',
    name: 'Timber River Bridge',
    biome: 'redwood',
    x: BRIDGE_X,
    z: BRIDGE_Z,
    description: 'Heavy timber truss bridge crossing the dark forest river toward the Central Tower-House.',
    category: 'harbor',
  },
  {
    id: 'central-outpost',
    name: 'Forest Tower-House',
    biome: 'redwood',
    x: TOWER_X,
    z: TOWER_Z,
    description: 'Elevated solid timber house above the treetops with bed, fireplace, stove, freezer & wall hunting rifle.',
    category: 'outpost',
  },
  {
    id: 'beacon-redwood',
    name: 'Deep Timber Relay',
    biome: 'redwood',
    x: -360,
    z: 320,
    description: 'Towering ancient conifers, shadowy fern glades, and forest telemetry relay.',
    isBeacon: true,
    category: 'beacon',
  },
  {
    id: 'beacon-alpine',
    name: 'Misty Summit Station',
    biome: 'alpine',
    x: -395,
    z: -365,
    description: 'High fog-shrouded evergreen mountain peak overlooking the endless dark canopy.',
    isBeacon: true,
    category: 'beacon',
  },
  {
    id: 'beacon-autumn',
    name: 'East Hollow Arch',
    biome: 'autumn',
    x: 410,
    z: -340,
    description: 'Moss-draped granite arch hidden inside the ancient dark-green oak highlands.',
    isBeacon: true,
    category: 'beacon',
  },
  {
    id: 'beacon-tropical',
    name: 'Blackwater Delta Relay',
    biome: 'tropical',
    x: 340,
    z: 320,
    description: 'Murky willow marsh shoreline and mist-covered forest telemetry beacon.',
    isBeacon: true,
    category: 'beacon',
  },
  // Hidden & Secret Park Locations — 4 Explorable Caves + 3 Hidden Buildings
  {
    id: 'hidden-bear-cave',
    name: 'Whispering Bear Cave',
    biome: 'alpine',
    x: -145,
    z: -82,
    description: 'Deep rocky mountain cavern with glowing crystals, grizzly tracks, and emergency supplies.',
    isHidden: true,
    category: 'cave',
  },
  {
    id: 'hidden-river-cavern',
    name: 'River Gorge Grotto',
    biome: 'alpine',
    x: -245,
    z: -255,
    description: 'Echoing riverside cliff cavern carved beside the rushing forest rapids.',
    isHidden: true,
    category: 'cave',
  },
  {
    id: 'hidden-amber-cave',
    name: 'Deep Hollow Cavern',
    biome: 'autumn',
    x: 295,
    z: -215,
    description: 'Vast mossy mountain grotto deep within the eastern conifer ridges.',
    isHidden: true,
    category: 'cave',
  },
  {
    id: 'hidden-shadow-cave',
    name: 'Shadow Timber Den',
    biome: 'redwood',
    x: -290,
    z: 225,
    description: 'Dark root-choked cavern concealed beneath towering black-green pines.',
    isHidden: true,
    category: 'cave',
  },
  {
    id: 'hidden-ranger-cabin',
    name: 'Abandoned Forestry Cabin',
    biome: 'redwood',
    x: -255,
    z: 88,
    description: 'Secluded old-growth timber cabin near the mud marsh holding spare diesel fuel cans.',
    isHidden: true,
    category: 'building',
  },
  {
    id: 'hidden-pump-house',
    name: 'Old Hydro Pump Station',
    biome: 'tropical',
    x: 112,
    z: 42,
    description: 'Hidden steel & masonry waterworks outpost with generator fuel reserves.',
    isHidden: true,
    category: 'building',
  },
  {
    id: 'hidden-autumn-ruins',
    name: 'Sunken Stone Watchpost',
    biome: 'autumn',
    x: 245,
    z: -72,
    description: 'Ancient mossy stone watchtower ruins swallowed by dark green vines.',
    isHidden: true,
    category: 'building',
  },
];

export const SECURITY_CAMERAS: SecurityCameraDef[] = [
  {
    id: 'cam-tower',
    code: 'CAM-01',
    name: 'Tower-House Yard',
    biome: 'redwood',
    x: 5.5,
    yOffset: 10.5,
    z: -11.5,
    baseYaw: 2.55,
    pitch: -0.34,
  },
  {
    id: 'cam-harbor',
    code: 'CAM-02',
    name: 'Timber River Bridge',
    biome: 'redwood',
    x: -36,
    yOffset: 7.5,
    z: 10,
    baseYaw: 0.72,
    pitch: -0.24,
  },
  {
    id: 'cam-cave',
    code: 'CAM-03',
    name: 'Bear Cave Entrance',
    biome: 'alpine',
    x: -132,
    yOffset: 6.2,
    z: -70,
    baseYaw: 0.78,
    pitch: -0.22,
  },
  {
    id: 'cam-cabin',
    code: 'CAM-04',
    name: 'Mud Bog & Cabin',
    biome: 'redwood',
    x: -242,
    yOffset: 6.8,
    z: 98,
    baseYaw: 0.72,
    pitch: -0.24,
  },
  {
    id: 'cam-autumn',
    code: 'CAM-05',
    name: 'East Hollow Trail',
    biome: 'autumn',
    x: 396,
    yOffset: 7.2,
    z: -326,
    baseYaw: -0.58,
    pitch: -0.24,
  },
];

// Deterministic PRNG (Mulberry32)
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;

  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amplitude * (valueNoise2D(x * frequency, z * frequency) * 2 - 1);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.04;
  }
  return value / norm;
}

export interface RiverSample {
  factor: number;
  bankFactor: number;
  waterY: number;
  flowX: number;
  flowZ: number;
  width: number;
}

export function riverSampleAt(x: number, z: number): RiverSample {
  if (x > 280 || x < -590 || z > 270 || z < -570 || Math.abs(x - z) > 225) {
    return { factor: 0, bankFactor: 0, waterY: WATER_LEVEL, flowX: 0.707, flowZ: 0.707, width: 16 };
  }

  let bestDist = 1e9;
  let bestWaterY = WATER_LEVEL;
  let bestWidth = 16;
  let bestFlowX = 0.707;
  let bestFlowZ = 0.707;

  for (let i = 0; i < RIVER_WAYPOINTS.length - 1; i++) {
    const [ax, az, aw, ay] = RIVER_WAYPOINTS[i];
    const [bx, bz, bw, by] = RIVER_WAYPOINTS[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
    const px = ax + dx * t;
    const pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < bestDist) {
      bestDist = d;
      bestWaterY = ay + (by - ay) * t;
      bestWidth = aw + (bw - aw) * t;
      const len = Math.sqrt(lenSq);
      bestFlowX = dx / len;
      bestFlowZ = dz / len;
    }
  }

  const halfW = bestWidth * 0.5;
  const factor = 1 - smoothstep(halfW * 0.45, halfW * 1.15, bestDist);
  const bankFactor =
    (1 - smoothstep(halfW * 0.85, halfW * 2.15, bestDist)) * smoothstep(halfW * 0.35, halfW * 0.95, bestDist);

  return {
    factor,
    bankFactor,
    waterY: bestWaterY,
    flowX: bestFlowX,
    flowZ: bestFlowZ,
    width: bestWidth,
  };
}

export function mudFactorAt(x: number, z: number): number {
  const bog1 = 1 - smoothstep(24, 72, Math.hypot(x + 108, z - 74));
  const bog2 = 1 - smoothstep(20, 62, Math.hypot(x + 178, z - 118));
  const bog3 = 1 - smoothstep(18, 52, Math.hypot(x + 42, z - 122));
  const bogNoise = 0.84 + fbm2D(x * 0.032 + 4.1, z * 0.032 - 8.3, 2) * 0.34;
  const marshMud = Math.max(bog1, bog2, bog3) * Math.max(0.5, Math.min(1, bogNoise));

  const rv = riverSampleAt(x, z);
  const bankMud = rv.bankFactor * 0.85;

  // Keep the bridge approach road clean of mud puddles
  const roadSafe = 1 - smoothstep(5, 11, Math.hypot(x - BRIDGE_X, z - BRIDGE_Z) - 18);
  return Math.max(0, Math.min(1, Math.max(marshMud, bankMud) * (1 - roadSafe * 0.65)));
}

export function biomeWeightsAt(x: number, z: number): BiomeWeights {
  const warpX = fbm2D(x * 0.0028 + 11.3, z * 0.0028 - 4.7, 3) * 85;
  const warpZ = fbm2D(x * 0.0028 - 7.1, z * 0.0028 + 9.2, 3) * 85;
  const wx = x + warpX;
  const wz = z + warpZ;

  const east = smoothstep(-75, 75, wx);
  const south = smoothstep(-75, 75, wz);
  const west = 1 - east;
  const north = 1 - south;

  const centerDist = Math.hypot(x - TOWER_X, z - TOWER_Z);
  const centerValley = 1 - smoothstep(28, 92, centerDist);

  let redwood = west * south + centerValley * 0.95;
  let alpine = west * north * (1 - centerValley * 0.85);
  let autumn = east * north * (1 - centerValley * 0.8);
  let tropical = east * south * (1 - centerValley * 0.9);

  const sum = redwood + alpine + autumn + tropical || 1;
  redwood /= sum;
  alpine /= sum;
  autumn /= sum;
  tropical /= sum;

  return { redwood, alpine, autumn, tropical };
}

export function dominantBiomeAt(x: number, z: number): BiomeId {
  const w = biomeWeightsAt(x, z);
  let best: BiomeId = 'redwood';
  let bestVal = w.redwood;
  if (w.alpine > bestVal) {
    best = 'alpine';
    bestVal = w.alpine;
  }
  if (w.autumn > bestVal) {
    best = 'autumn';
    bestVal = w.autumn;
  }
  if (w.tropical > bestVal) {
    best = 'tropical';
  }
  return best;
}

/**
 * Winding forest dirt roads linking the Bridge Road Approach (-95, 18) -> Wooden Bridge (-48, 18) ->
 * Central Forest Tower-House (0, -16) and out across the wilderness.
 */
export function trailFactorAt(x: number, z: number): number {
  const distToSegment = (ax: number, az: number, bx: number, bz: number, curveAmp: number): number => {
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
    const px = ax + dx * t;
    const pz = az + dz * t;
    const len = Math.sqrt(lenSq);
    const nx = -dz / len;
    const nz = dx / len;
    const offset = Math.sin(t * Math.PI) * curveAmp + Math.sin(t * Math.PI * 2) * (curveAmp * 0.35);
    return Math.hypot(x - (px + nx * offset), z - (pz + nz * offset));
  };

  // Straight Bridge Crossing Corridor (-96, 18) -> (-22, 18) -> Central Tower-House (0, -16)
  const dBridge = distToSegment(-98, BRIDGE_Z, -20, BRIDGE_Z, 0);
  const dTowerLink = distToSegment(-22, BRIDGE_Z, TOWER_X, TOWER_Z + 12, 4);

  const d1 = distToSegment(0, 16, -360, 320, 42);
  const d2 = distToSegment(0, 16, -395, -365, -48);
  const d3 = distToSegment(0, 16, 410, -340, 46);
  const d4 = distToSegment(0, 16, 74, 75, -14);
  const d5 = distToSegment(74, 75, 340, 320, -28);
  const dCenter = Math.hypot(x - TOWER_X, z - (TOWER_Z + 4));

  const minD = Math.min(dBridge, dTowerLink, d1, d2, d3, d4, d5);
  const roadMask = 1 - smoothstep(3.3, 6.8, minD);
  const hubMask = 1 - smoothstep(6.5, 13.5, dCenter);
  return Math.max(roadMask, hubMask * 0.55);
}

/**
 * Continuous Massive Dark Forest Topography (1,700m+ playable, 2,200m+ endless horizon):
 * - Single cohesive emerald/dark-green forested mountains, valleys, caves & river gorge
 * - Smooth bridge approach embankments at (-66, 18) and (-30, 18)
 * - Clean level pad beneath Central Forest Tower-House at (0, -16)
 */
export function groundHeightAt(x: number, z: number): number {
  const w = biomeWeightsAt(x, z);

  const macro = fbm2D(x * 0.0024, z * 0.0024, 4);
  const mid = fbm2D(x * 0.0075 + 19.4, z * 0.0075 - 11.8, 3);
  const detail = fbm2D(x * 0.026 + 31.4, z * 0.026 - 19.2, 2);
  const smoothSlope = Math.sin(x * 0.0052) * Math.cos(z * 0.0048);

  const hRedwood = 6.5 + macro * 13.5 + mid * 3.8 + detail * 0.65;

  const alpinePeak1 = Math.max(0, 1 - Math.hypot(x + 410, z + 385) / 420);
  const alpinePeak2 = Math.max(0, 1 - Math.hypot(x + 620, z + 210) / 360);
  const smoothAlpineDome =
    alpinePeak1 * alpinePeak1 * (3 - 2 * alpinePeak1) * 38.0 +
    alpinePeak2 * alpinePeak2 * (3 - 2 * alpinePeak2) * 28.0;
  const hAlpine = 10.5 + smoothAlpineDome + macro * 12.0 + smoothSlope * 4.5 + mid * 3.2 + detail * 0.7;

  const autumnDome = Math.max(0, 1 - Math.hypot(x - 440, z + 360) / 410);
  const smoothAutDome = autumnDome * autumnDome * (3 - 2 * autumnDome) * 26.0;
  const hAutumn = 9.0 + smoothAutDome + macro * 12.5 + mid * 2.8 + detail * 0.55;

  const bayDist1 = Math.hypot(x - 155, z - 148);
  const bayDist2 = Math.hypot(x - 420, z - 410);
  const bayBasin =
    (1 - smoothstep(26, 138, bayDist1)) * 7.2 +
    (1 - smoothstep(45, 290, bayDist2)) * 8.5;
  const pierSandbar = (1 - smoothstep(14, 34, Math.hypot(x - 74, z - 75))) * 2.6;
  const beaconSandbar = (1 - smoothstep(14, 42, Math.hypot(x - 340, z - 320))) * 4.2;
  const hTropical = 2.6 + macro * 4.2 + mid * 1.1 + detail * 0.3 - bayBasin + pierSandbar + beaconSandbar;

  let h =
    hRedwood * w.redwood +
    hAlpine * w.alpine +
    hAutumn * w.autumn +
    hTropical * w.tropical;

  // Flat sunken Mud Bog marsh basin
  const bogFlatten = Math.max(
    1 - smoothstep(18, 66, Math.hypot(x + 108, z - 74)),
    1 - smoothstep(16, 56, Math.hypot(x + 178, z - 118)),
  );
  if (bogFlatten > 0.001) {
    const bogY = 1.15 + detail * 0.25;
    h = h * (1 - bogFlatten * 0.85) + bogY * (bogFlatten * 0.85);
  }

  // Smooth flowing Mountain-to-Delta River channel
  const rv = riverSampleAt(x, z);
  if (rv.factor > 0.001 || rv.bankFactor > 0.001) {
    const bankBlend = Math.min(1, rv.bankFactor * 0.65);
    const bankTargetY = rv.waterY + 1.1;
    h = h * (1 - bankBlend) + bankTargetY * bankBlend;

    if (rv.factor > 0.001) {
      const bedTargetY = rv.waterY - 1.65;
      h = h * (1 - rv.factor) + bedTargetY * rv.factor;
    }
  }

  // Central dry forest clearing between the Bridge East road and Forest Tower-House yard
  const yardDist = Math.hypot(x, z - 2);
  const yardMask = (1 - smoothstep(26, 54, yardDist)) * (1 - rv.factor);
  if (yardMask > 0.001) {
    const yardY = 4.6 + detail * 0.2;
    h = h * (1 - yardMask * 0.98) + yardY * (yardMask * 0.98);
  }

  // Level forest pad right under & around Central Tower-House (0, -16) & its exterior stairs
  const towerDist = Math.hypot(x - TOWER_X, z - TOWER_Z);
  const towerPad = 1 - smoothstep(12, 28, towerDist);
  h = h * (1 - towerPad) + 4.8 * towerPad;

  // Smooth earthen Bridge Approach Embankments at West (-88..-65) & East (-31..-14) ends of the Bridge
  if (Math.abs(z - BRIDGE_Z) < 13) {
    const zMask = 1 - smoothstep(4.6, 12.5, Math.abs(z - BRIDGE_Z));
    // West ramp foot around x = -73 (bridge ramp ends at -48 - 18 - 7 = -73)
    const westEmbank = zMask * (1 - smoothstep(8, 22, Math.abs(x - (BRIDGE_X - BRIDGE_HALF_LEN - BRIDGE_RAMP_LEN - 4))));
    if (westEmbank > 0.01 && Math.abs(x - BRIDGE_X) > BRIDGE_HALF_LEN - 1) {
      const targetY = 3.05;
      h = h * (1 - westEmbank * 0.92) + targetY * (westEmbank * 0.92);
    }
    // East ramp foot around x = -23 (bridge ramp ends at -48 + 18 + 7 = -23)
    const eastEmbank = zMask * (1 - smoothstep(8, 20, Math.abs(x - (BRIDGE_X + BRIDGE_HALF_LEN + BRIDGE_RAMP_LEN + 4))));
    if (eastEmbank > 0.01 && Math.abs(x - BRIDGE_X) > BRIDGE_HALF_LEN - 1) {
      const targetY = 3.15;
      h = h * (1 - eastEmbank * 0.92) + targetY * (eastEmbank * 0.92);
    }
  }

  // Keep Harbor pier area dry
  const harborDist = Math.hypot(x - 76, z - 76);
  if (harborDist < 24) {
    const hf = 1 - smoothstep(9, 24, harborDist);
    h = h * (1 - hf * 0.85) + 1.35 * (hf * 0.85);
  }

  // Gentle natural pads around beacons & caves
  for (const lm of LANDMARKS) {
    if (!lm.isBeacon && lm.category !== 'cave') continue;
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < 28) {
      const f = 1 - smoothstep(10, 28, d);
      if (lm.isBeacon && lm.biome === 'tropical') {
        const targetDry = Math.max(h, 1.65);
        h = h * (1 - f) + targetDry * f;
      } else {
        h -= detail * 0.55 * f;
      }
    }
  }

  // Distant dark forested horizon mountains beyond playable perimeter
  const radial = Math.hypot(x, z);
  if (radial > WORLD_RADIUS - 35) {
    const rimT = smoothstep(WORLD_RADIUS - 35, WORLD_RADIUS + 240, radial);
    const oceanSector =
      smoothstep(-0.05, 0.55, x / (radial || 1)) * smoothstep(-0.05, 0.55, z / (radial || 1));
    const mountainRim = (58 + Math.abs(macro) * 44 + mid * 10) * (1 - oceanSector);
    const oceanDrop = -9.5 * oceanSector;
    h += rimT * (mountainRim + oceanDrop);
  }

  return h;
}

/**
 * Exact Driveable & Walkable Surface Height of the Wooden Timber River Bridge (-48, 18).
 * Returns null outside the bridge deck + approach ramps.
 */
export function bridgeHeightAt(x: number, z: number): number | null {
  const lx = x - BRIDGE_X;
  const lz = z - BRIDGE_Z;
  if (Math.abs(lz) > BRIDGE_HALF_WIDTH + 0.35) return null;
  const totalHalf = BRIDGE_HALF_LEN + BRIDGE_RAMP_LEN;
  if (Math.abs(lx) > totalHalf) return null;

  if (Math.abs(lx) <= BRIDGE_HALF_LEN) {
    // Gentle timber truss camber across main span
    const arch = Math.cos((lx / BRIDGE_HALF_LEN) * (Math.PI * 0.5)) * 0.18;
    return BRIDGE_DECK_Y + arch;
  }

  // Smooth approach ramp joining terrain seamlessly at the ends
  const sign = lx > 0 ? 1 : -1;
  const rampT = (Math.abs(lx) - BRIDGE_HALF_LEN) / BRIDGE_RAMP_LEN; // 0 at span edge -> 1 at earth road
  const endX = BRIDGE_X + sign * totalHalf;
  const earthY = groundHeightAt(endX, z);
  const s = rampT * rampT * (3 - 2 * rampT);
  return BRIDGE_DECK_Y * (1 - s) + earthY * s;
}

/**
 * Exact Walkable Surface Height for the Elevated Forest Tower-House (2-flight exterior stairs,
 * mid-landing, top porch, wrap-around balcony, and cabin interior floor).
 * Matches `buildForestTowerHouse` in `towerHouse.ts` 1:1.
 */
export function towerSupportHeightAt(x: number, z: number, currentY: number): number | null {
  const lx = x - TOWER_X;
  const lz = z - TOWER_Z;
  if (Math.abs(lx) > 9.4 || Math.abs(lz) > 9.4) return null;

  const baseY = groundHeightAt(TOWER_X, TOWER_Z);
  const midY = baseY + TOWER_DECK_OFFSET * 0.5; // +6.75m
  const deckY = baseY + TOWER_DECK_OFFSET;      // +13.5m

  let best: number | null = null;
  const consider = (surfY: number, minUnder: number, maxOver = 2.6) => {
    if (currentY >= surfY - minUnder && currentY <= surfY + maxOver) {
      if (best === null || surfY > best) {
        best = surfY;
      }
    }
  };

  // 1. Main Wrap-Around Balcony & Cabin Interior Floor (12m x 12m)
  if (Math.abs(lx) <= TOWER_DECK_HALF + 0.15 && Math.abs(lz) <= TOWER_DECK_HALF + 0.15) {
    consider(deckY, 1.35, 6.0);
  }

  // 2. Top Porch Landing (NE corner joining Flight 2 stairs to East balcony)
  if (lx >= 5.0 && lx <= 8.55 && lz >= -6.15 && lz <= -3.35) {
    consider(deckY, 1.35, 4.0);
  }

  // 3. Flight 2: East exterior stairs climbing North (-Z) from lz=+5.4 (midY) to lz=-3.6 (deckY)
  if (lx >= 5.55 && lx <= 8.45 && lz >= -3.65 && lz <= 5.55) {
    const t = Math.max(0, Math.min(1, (5.4 - lz) / (5.4 - -3.6)));
    const stairY = midY + t * (deckY - midY);
    consider(stairY, 1.25, 2.2);
  }

  // 4. Mid-Landing Platform (SE corner: lx +5.05..+8.55, lz +5.25..+8.55)
  if (lx >= 5.05 && lx <= 8.55 && lz >= 5.25 && lz <= 8.55) {
    consider(midY, 1.25, 2.2);
  }

  // 5. Flight 1: South exterior stairs climbing East (+X) from lx=-5.6 (baseY) to lx=+5.2 (midY)
  if (lz >= 5.55 && lz <= 8.45 && lx >= -5.9 && lx <= 5.35) {
    const t = Math.max(0, Math.min(1, (lx - -5.6) / (5.2 - -5.6)));
    const stairY = baseY + t * (midY - baseY);
    consider(stairY, 1.15, 2.2);
  }

  return best;
}

/**
 * Combined walkable/driveable support height at (x, z, currentY): terrain, bridge deck, and tower stairs/floor.
 */
export function supportHeightAt(x: number, z: number, currentY = 0): number {
  let h = groundHeightAt(x, z);
  const br = bridgeHeightAt(x, z);
  if (br !== null && br > h) h = br;
  const tw = towerSupportHeightAt(x, z, currentY);
  if (tw !== null && tw > h) h = tw;
  return h;
}

export function terrainNormalAt(x: number, z: number): { x: number; y: number; z: number } {
  const eps = 0.75;
  const hL = groundHeightAt(x - eps, z);
  const hR = groundHeightAt(x + eps, z);
  const hD = groundHeightAt(x, z - eps);
  const hU = groundHeightAt(x, z + eps);

  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

export function localWaterLevelAt(x: number, z: number): number {
  const rv = riverSampleAt(x, z);
  if (rv.factor > 0.12) {
    return Math.max(WATER_LEVEL, rv.waterY);
  }
  return WATER_LEVEL;
}

export function surfaceTypeAt(x: number, z: number, currentY?: number): SurfaceType {
  if (currentY !== undefined) {
    const br = bridgeHeightAt(x, z);
    if (br !== null && currentY >= br - 0.45) return 'wood';
    const tw = towerSupportHeightAt(x, z, currentY);
    if (tw !== null && currentY >= tw - 0.45 && tw > groundHeightAt(x, z) + 0.35) return 'wood';
  }
  const y = groundHeightAt(x, z);
  const wLevel = localWaterLevelAt(x, z);
  if (y < wLevel - 0.12) return 'water';
  if (mudFactorAt(x, z) > 0.36) return 'mud';
  if (trailFactorAt(x, z) > 0.48 && y > WATER_LEVEL + 0.35) return 'trail';
  return 'grass';
}

/**
 * Single Cohesive Dark-Green Horror Forest Terrain Albedo (sRGB 0..1)
 * NO bright white snow, NO orange autumn patches, NO white tropical sand —
 * deep nocturnal moss/pine greens, dark wet mud, slate rock, and damp woodland roads.
 */
export function terrainColorAt(x: number, z: number): [number, number, number] {
  const y = groundHeightAt(x, z);
  const normal = terrainNormalAt(x, z);
  const trail = trailFactorAt(x, z);
  const mud = mudFactorAt(x, z);
  const rv = riverSampleAt(x, z);
  const micro = fbm2D(x * 0.08 + 5, z * 0.08 - 3, 2) * 0.045;
  const canopyShade = fbm2D(x * 0.014 - 4.2, z * 0.014 + 6.7, 3) * 0.055;

  // Deep shadowy emerald forest moss & pine needles everywhere
  let r = 0.095 + micro * 0.45 + canopyShade * 0.35;
  let g = 0.215 + micro * 0.75 + canopyShade * 0.55;
  let b = 0.085 + micro * 0.38 + canopyShade * 0.32;

  // Dark mossy slate on high mountain ridges
  const highTint = smoothstep(22.0, 44.0, y);
  if (highTint > 0.01) {
    r = r * (1 - highTint * 0.4) + (0.14 + micro * 0.3) * (highTint * 0.4);
    g = g * (1 - highTint * 0.4) + (0.21 + micro * 0.35) * (highTint * 0.4);
    b = b * (1 - highTint * 0.4) + (0.15 + micro * 0.3) * (highTint * 0.4);
  }

  // Damp earthy riverbank / marsh edge
  const bankFactor = 1 - smoothstep(0.05, 1.9, y);
  if (bankFactor > 0) {
    const sr = 0.14 + micro * 0.35;
    const sg = 0.18 + micro * 0.35;
    const sb = 0.11 + micro * 0.25;
    r = r * (1 - bankFactor * 0.7) + sr * (bankFactor * 0.7);
    g = g * (1 - bankFactor * 0.7) + sg * (bankFactor * 0.7);
    b = b * (1 - bankFactor * 0.7) + sb * (bankFactor * 0.7);
  }

  // Dark wet Mud Bog soil
  if (mud > 0.02) {
    const mr = 0.11 + micro * 0.25;
    const mg = 0.09 + micro * 0.2;
    const mb = 0.06 + micro * 0.15;
    const mBlend = Math.min(0.92, mud * 0.92);
    r = r * (1 - mBlend) + mr * mBlend;
    g = g * (1 - mBlend) + mg * mBlend;
    b = b * (1 - mBlend) + mb * mBlend;
  }

  // Dark murky river water tint on minimap
  if (rv.factor > 0.18) {
    const rBlend = smoothstep(0.18, 0.62, rv.factor) * 0.85;
    r = r * (1 - rBlend) + 0.08 * rBlend;
    g = g * (1 - rBlend) + 0.28 * rBlend;
    b = b * (1 - rBlend) + 0.26 * rBlend;
  }

  // Damp forest dirt track / Bridge road corridor
  if (trail > 0.01 && y > WATER_LEVEL + 0.25) {
    const tr = 0.24 + micro * 0.45;
    const tg = 0.20 + micro * 0.4;
    const tb = 0.14 + micro * 0.3;
    const tBlend = trail * 0.8;
    r = r * (1 - tBlend) + tr * tBlend;
    g = g * (1 - tBlend) + tg * tBlend;
    b = b * (1 - tBlend) + tb * tBlend;
  }

  // Steep mossy cliff granite
  const rockFactor = smoothstep(0.84, 0.58, normal.y);
  if (rockFactor > 0.01) {
    const rockR = 0.20 + micro * 0.35;
    const rockG = 0.22 + micro * 0.35;
    const rockB = 0.20 + micro * 0.35;
    r = r * (1 - rockFactor) + rockR * rockFactor;
    g = g * (1 - rockFactor) + rockG * rockFactor;
    b = b * (1 - rockFactor) + rockB * rockFactor;
  }

  return [
    Math.max(0.03, Math.min(0.92, r)),
    Math.max(0.04, Math.min(0.92, g)),
    Math.max(0.03, Math.min(0.92, b)),
  ];
}
