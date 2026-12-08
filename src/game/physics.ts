import {
  DynamicBody,
  PhysicsConfig,
  PhysicsEvent,
  PlayerInputState,
  PlayerState,
  PropKind,
  RoverState,
  StaticCollider,
} from './types';
import {
  BRIDGE_HALF_LEN,
  BRIDGE_HALF_WIDTH,
  BRIDGE_X,
  BRIDGE_Z,
  TOWER_CABIN_HALF,
  TOWER_DECK_HALF,
  TOWER_DECK_OFFSET,
  TOWER_DOOR_HALF_W,
  TOWER_X,
  TOWER_Z,
  WATER_LEVEL,
  WORLD_RADIUS,
  bridgeHeightAt,
  groundHeightAt,
  localWaterLevelAt,
  mudFactorAt,
  riverSampleAt,
  supportHeightAt,
  surfaceTypeAt,
  terrainNormalAt,
  towerSupportHeightAt,
} from './worldMath';

export const BASE_GRAVITY = 24.0;
export const PLAYER_RADIUS = 0.48;
export const PLAYER_EYE_STAND = 1.72;
export const PLAYER_EYE_CROUCH = 1.05;
export const WALK_SPEED = 7.4;
export const SPRINT_SPEED = 13.0;
export const CROUCH_SPEED = 4.2;
export const SWIM_SPEED = 5.4;
export const JUMP_VELOCITY = 9.6;
export const COYOTE_DURATION = 0.11;
export const JUMP_BUFFER_DURATION = 0.12;
export const MAX_WALKABLE_SLOPE_Y = 0.54;

// Oriented Bounding Box dimensions for the solid 4x4 Expedition Ranger Rover
export const ROVER_HALF_WIDTH = 1.24;
export const ROVER_HALF_LENGTH = 2.68;
export const ROVER_ROOF_HEIGHT = 2.48;
export const ROVER_HOOD_HEIGHT = 1.62;

// =========================================================================
// FAST SPATIAL HASH GRID FOR O(1) COLLIDER LOOKUPS ACROSS MASSIVE 1,700m MAP
// =========================================================================
const CELL_SIZE = 16;
interface SpatialGridCache {
  count: number;
  cells: Map<number, StaticCollider[]>;
}
const gridCache = new WeakMap<StaticCollider[], SpatialGridCache>();

function cellKey(cx: number, cz: number): number {
  return (cx + 1024) * 4096 + (cz + 1024);
}

function getSpatialGrid(colliders: StaticCollider[]): SpatialGridCache {
  let cached = gridCache.get(colliders);
  if (cached && cached.count === colliders.length) {
    return cached;
  }
  const cells = new Map<number, StaticCollider[]>();
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const minCx = Math.floor((c.x - c.radius) / CELL_SIZE);
    const maxCx = Math.floor((c.x + c.radius) / CELL_SIZE);
    const minCz = Math.floor((c.z - c.radius) / CELL_SIZE);
    const maxCz = Math.floor((c.z + c.radius) / CELL_SIZE);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = cellKey(cx, cz);
        let bucket = cells.get(key);
        if (!bucket) {
          bucket = [];
          cells.set(key, bucket);
        }
        bucket.push(c);
      }
    }
  }
  cached = { count: colliders.length, cells };
  gridCache.set(colliders, cached);
  return cached;
}

const _querySeen = new Set<string>();
const _queryResult: StaticCollider[] = [];

function queryNearbyColliders(
  colliders: StaticCollider[],
  x: number,
  z: number,
  radius: number,
): StaticCollider[] {
  if (colliders.length <= 24) return colliders;
  const grid = getSpatialGrid(colliders);
  _queryResult.length = 0;
  _querySeen.clear();
  const minCx = Math.floor((x - radius) / CELL_SIZE);
  const maxCx = Math.floor((x + radius) / CELL_SIZE);
  const minCz = Math.floor((z - radius) / CELL_SIZE);
  const maxCz = Math.floor((z + radius) / CELL_SIZE);
  for (let cx = minCx; cx <= maxCx; cx++) {
    for (let cz = minCz; cz <= maxCz; cz++) {
      const bucket = grid.cells.get(cellKey(cx, cz));
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const c = bucket[i];
        if (!_querySeen.has(c.id)) {
          _querySeen.add(c.id);
          _queryResult.push(c);
        }
      }
    }
  }
  return _queryResult;
}

export function createInitialPlayer(): PlayerState {
  const x = -76.2;
  const z = 20.4;
  const y = supportHeightAt(x, z, 20);
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: -Math.PI * 0.47,
    pitch: 0.03,
    eyeHeight: PLAYER_EYE_STAND,
    grounded: true,
    inWater: false,
    crouching: false,
    sprinting: false,
    stamina: 100,
    coyoteTimer: COYOTE_DURATION,
    jumpBufferTimer: 0,
    walkDistance: 0,
    landingImpact: 0,
    surface: surfaceTypeAt(x, z, y),
    heldBodyId: null,
    drivingRover: false,
    inTowerCabin: false,
  };
}

export function createInitialRover(): RoverState {
  const x = -74.5;
  const z = 18.0;
  const y = supportHeightAt(x, z, 20);
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: -Math.PI * 0.5,
    pitch: 0,
    roll: 0,
    speed: 0,
    steerAngle: 0,
    wheelSpin: 0,
    grounded: true,
    headlightsOn: true,
    suspOffset: 0,
    suspVel: 0,
    bodyPitch: 0,
    bodyRoll: 0,
  };
}

export function createDynamicBody(
  id: string,
  kind: PropKind,
  x: number,
  z: number,
  dropHeight = 0.6,
): DynamicBody {
  const groundY = groundHeightAt(x, z);
  const spec =
    kind === 'crate'
      ? { radius: 0.56, mass: 18, restitution: 0.25, buoyancy: 1.45 }
      : kind === 'barrel'
      ? { radius: 0.46, mass: 26, restitution: 0.38, buoyancy: 1.3 }
      : kind === 'boulder'
      ? { radius: 0.62, mass: 55, restitution: 0.22, buoyancy: 0.35 }
      : { radius: 0.45, mass: 10, restitution: 0.78, buoyancy: 1.8 };

  return {
    id,
    kind,
    x,
    y: Math.max(groundY, WATER_LEVEL - 0.2) + spec.radius + dropHeight,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    avx: 0,
    avy: 0,
    avz: 0,
    radius: spec.radius,
    mass: spec.mass,
    restitution: spec.restitution,
    buoyancy: spec.buoyancy,
    isHeld: false,
    hitFlash: 0,
  };
}

function resolveAxisAlignedWallSegment(
  player: PlayerState,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  events: PhysicsEvent[],
): void {
  const closestX = Math.max(minX, Math.min(maxX, player.x));
  const closestZ = Math.max(minZ, Math.min(maxZ, player.z));
  const dx = player.x - closestX;
  const dz = player.z - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= PLAYER_RADIUS * PLAYER_RADIUS) return;

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    const overlap = PLAYER_RADIUS - dist;
    player.x += nx * overlap;
    player.z += nz * overlap;
    const vn = player.vx * nx + player.vz * nz;
    if (vn < 0) {
      if (vn < -1.1) {
        events.push({
          type: 'bump',
          intensity: Math.min(1, (-vn - 0.5) / 7),
          x: player.x,
          y: player.y + 1.0,
          z: player.z,
          nx,
          nz,
        });
      }
      player.vx -= nx * vn;
      player.vz -= nz * vn;
    }
  } else {
    // Player center penetrated box interior -> eject out along shallowest face
    const dLeft = Math.abs(player.x - minX);
    const dRight = Math.abs(maxX - player.x);
    const dTop = Math.abs(player.z - minZ);
    const dBot = Math.abs(maxZ - player.z);
    const minPen = Math.min(dLeft, dRight, dTop, dBot);
    if (minPen === dLeft) {
      player.x = minX - PLAYER_RADIUS;
      if (player.vx > 0) player.vx = 0;
    } else if (minPen === dRight) {
      player.x = maxX + PLAYER_RADIUS;
      if (player.vx < 0) player.vx = 0;
    } else if (minPen === dTop) {
      player.z = minZ - PLAYER_RADIUS;
      if (player.vz > 0) player.vz = 0;
    } else {
      player.z = maxZ + PLAYER_RADIUS;
      if (player.vz < 0) player.vz = 0;
    }
  }
}

/**
 * Solid walls, doorway jambs & balcony safety railings for the Elevated Forest Tower-House.
 * Leaves the South doorway (|lx| < TOWER_DOOR_HALF_W) and NE Top Porch landing opening open!
 */
export function resolveTowerHouseWalls(player: PlayerState, events: PhysicsEvent[]): void {
  const towerBaseY = groundHeightAt(TOWER_X, TOWER_Z);
  const deckY = towerBaseY + TOWER_DECK_OFFSET;
  if (player.y < deckY - 1.15 || player.y > deckY + 4.5) return;

  const lx = player.x - TOWER_X;
  const lz = player.z - TOWER_Z;
  if (Math.abs(lx) > 9.6 || Math.abs(lz) > 9.6) return;

  const H = TOWER_CABIN_HALF; // 4.3
  const D = TOWER_DECK_HALF;  // 6.0
  const wt = 0.16;

  // Solid Cabin Walls (N, W, E solid; S wall has wide front doorway at |lx| < TOWER_DOOR_HALF_W)
  resolveAxisAlignedWallSegment(player, TOWER_X - H - wt, TOWER_X + H + wt, TOWER_Z - H - wt, TOWER_Z - H + wt, events);
  resolveAxisAlignedWallSegment(player, TOWER_X - H - wt, TOWER_X - H + wt, TOWER_Z - H - wt, TOWER_Z + H + wt, events);
  resolveAxisAlignedWallSegment(player, TOWER_X + H - wt, TOWER_X + H + wt, TOWER_Z - H - wt, TOWER_Z + H + wt, events);
  // South Front Wall (Left & Right of doorway)
  resolveAxisAlignedWallSegment(
    player,
    TOWER_X - H - wt,
    TOWER_X - TOWER_DOOR_HALF_W + 0.08,
    TOWER_Z + H - wt,
    TOWER_Z + H + wt,
    events,
  );
  resolveAxisAlignedWallSegment(
    player,
    TOWER_X + TOWER_DOOR_HALF_W - 0.08,
    TOWER_X + H + wt,
    TOWER_Z + H - wt,
    TOWER_Z + H + wt,
    events,
  );

  // Outer Balcony Perimeter Safety Railings (prevent falling off deck edges; NE Top Porch lx>5.1, lz<-3.45 stays open!)
  const onMainDeck = Math.abs(lx) <= D + 0.4 && Math.abs(lz) <= D + 0.4;
  if (onMainDeck) {
    resolveAxisAlignedWallSegment(player, TOWER_X - D - 0.1, TOWER_X + D + 0.1, TOWER_Z - D - 0.15, TOWER_Z - D + 0.1, events); // North rail
    resolveAxisAlignedWallSegment(player, TOWER_X - D - 0.15, TOWER_X - D + 0.1, TOWER_Z - D - 0.1, TOWER_Z + D + 0.1, events); // West rail
    resolveAxisAlignedWallSegment(player, TOWER_X - D - 0.1, TOWER_X + D + 0.1, TOWER_Z + D - 0.1, TOWER_Z + D + 0.15, events); // South rail
    resolveAxisAlignedWallSegment(player, TOWER_X + D - 0.1, TOWER_X + D + 0.15, TOWER_Z - 3.45, TOWER_Z + D + 0.1, events); // East rail (South of Top Porch!)
  }

  // Keep NE Top Porch outer North & East guardrails solid
  if (lx >= 4.9 && lx <= 8.8 && lz >= -6.3 && lz <= -3.2) {
    resolveAxisAlignedWallSegment(player, TOWER_X + 5.1, TOWER_X + 8.5, TOWER_Z - 6.1, TOWER_Z - 5.9, events);
    resolveAxisAlignedWallSegment(player, TOWER_X + 8.3, TOWER_X + 8.5, TOWER_Z - 6.1, TOWER_Z - 3.4, events);
  }
}

function resolvePlayerVsRover(
  player: PlayerState,
  rover: RoverState,
  events: PhysicsEvent[],
): number {
  const dx = player.x - rover.x;
  const dz = player.z - rover.z;
  if (dx * dx + dz * dz > 12.5) return -9999;

  const sinY = Math.sin(rover.yaw);
  const cosY = Math.cos(rover.yaw);
  const rightX = cosY;
  const rightZ = -sinY;
  const fwdX = -sinY;
  const fwdZ = -cosY;

  const localX = dx * rightX + dz * rightZ;
  const localFwd = dx * fwdX + dz * fwdZ;

  const padW = ROVER_HALF_WIDTH + PLAYER_RADIUS;
  const padL = ROVER_HALF_LENGTH + PLAYER_RADIUS;

  if (Math.abs(localX) >= padW || Math.abs(localFwd) >= padL) {
    return -9999;
  }

  const topHeight = localFwd > 0.75 ? ROVER_HOOD_HEIGHT : ROVER_ROOF_HEIGHT;
  const roverTopY = rover.y + topHeight;

  if (player.y >= roverTopY - 0.45 && player.vy <= 0.5) {
    return roverTopY;
  }
  if (player.y >= roverTopY + 0.05 || player.y + 1.8 < rover.y) {
    return -9999;
  }

  const penX = padW - Math.abs(localX);
  const penZ = padL - Math.abs(localFwd);
  let nx = 0;
  let nz = 0;
  let overlap = 0;

  if (penX < penZ) {
    const s = localX >= 0 ? 1 : -1;
    nx = rightX * s;
    nz = rightZ * s;
    overlap = penX;
  } else {
    const s = localFwd >= 0 ? 1 : -1;
    nx = fwdX * s;
    nz = fwdZ * s;
    overlap = penZ;
  }

  player.x += nx * overlap;
  player.z += nz * overlap;

  const vn = player.vx * nx + player.vz * nz;
  if (vn < 0) {
    if (vn < -1.0) {
      events.push({
        type: 'bump',
        intensity: Math.min(1, (-vn - 0.5) / 6.5),
        x: player.x,
        y: player.y + 1.0,
        z: player.z,
        nx,
        nz,
      });
    }
    player.vx -= nx * vn;
    player.vz -= nz * vn;
  }

  return -9999;
}

export function stepPlayerPhysics(
  player: PlayerState,
  input: PlayerInputState,
  colliders: StaticCollider[],
  bodies: DynamicBody[],
  config: PhysicsConfig,
  dt: number,
  rover: RoverState | null = null,
): PhysicsEvent[] {
  const events: PhysicsEvent[] = [];
  if (dt <= 0) return events;

  const gravity = BASE_GRAVITY * config.gravityScale;
  const wasInWater = player.inWater;
  const wasGrounded = player.grounded;

  player.crouching = input.crouch && !player.inWater;
  const targetEye = player.crouching ? PLAYER_EYE_CROUCH : PLAYER_EYE_STAND;
  const eyeAlpha = 1 - Math.exp(-12 * dt);
  player.eyeHeight += (targetEye - player.eyeHeight) * eyeAlpha;

  const mud = mudFactorAt(player.x, player.z);
  const river = riverSampleAt(player.x, player.z);
  const localWaterY = localWaterLevelAt(player.x, player.z);

  const wantsMove = Math.abs(input.forward) > 0.01 || Math.abs(input.right) > 0.01;
  const canSprint = input.sprint && wantsMove && !player.crouching && player.stamina > 4;
  player.sprinting = canSprint;
  if (canSprint) {
    player.stamina = Math.max(0, player.stamina - (20 + mud * 12) * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + (wantsMove ? 14 : 24) * dt);
  }

  if (player.grounded) {
    player.coyoteTimer = COYOTE_DURATION;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  if (input.jumpJustPressed) {
    player.jumpBufferTimer = JUMP_BUFFER_DURATION;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  const sinY = Math.sin(player.yaw);
  const cosY = Math.cos(player.yaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  let wishX = fwdX * input.forward + rightX * input.right;
  let wishZ = fwdZ * input.forward + rightZ * input.right;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  const mudSpeedMul = mud > 0.32 && !player.inWater ? 1 - (mud - 0.32) * 0.45 : 1.0;
  const targetSpeed =
    (player.inWater
      ? SWIM_SPEED
      : player.crouching
      ? CROUCH_SPEED
      : player.sprinting
      ? SPRINT_SPEED
      : WALK_SPEED) * mudSpeedMul;

  const accel = player.inWater ? 7.0 : player.grounded ? (mud > 0.35 ? 9.5 : 14.0) : 4.4;
  const moveAlpha = 1 - Math.exp(-accel * dt);
  player.vx += (wishX * targetSpeed - player.vx) * moveAlpha;
  player.vz += (wishZ * targetSpeed - player.vz) * moveAlpha;

  // Player cannot swim inside the Wooden Bridge deck overhead!
  const onElevatedBridge = (bridgeHeightAt(player.x, player.z) ?? -9999) <= player.y + 0.35 &&
    bridgeHeightAt(player.x, player.z) !== null;
  const waterDepth = onElevatedBridge ? -1 : localWaterY - player.y;
  player.inWater = waterDepth > 0.82;
  if (player.inWater && !wasInWater) {
    events.push({
      type: 'splash',
      intensity: Math.min(1, Math.abs(player.vy) / 10 + 0.35),
      x: player.x,
      y: localWaterY,
      z: player.z,
      surface: 'water',
    });
  }

  if (river.factor > 0.25 && waterDepth > 0.2) {
    const currentForce = river.factor * Math.min(1, waterDepth / 0.9) * 5.8;
    player.vx += river.flowX * currentForce * dt;
    player.vz += river.flowZ * currentForce * dt;
  }

  if (player.inWater) {
    const buoyancyForce = (localWaterY - 1.08 - player.y) * 18.0;
    const swimLift = input.jumpHeld ? 12.5 : 0;
    player.vy += (buoyancyForce + swimLift - player.vy * 4.5) * dt;
    player.grounded = false;
  } else {
    if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
      player.vy = JUMP_VELOCITY * Math.sqrt(Math.max(0.3, config.gravityScale)) * (mud > 0.4 ? 0.9 : 1);
      player.grounded = false;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      events.push({
        type: 'jump',
        intensity: 0.7,
        x: player.x,
        y: player.y,
        z: player.z,
        surface: player.surface,
      });
    }

    if (input.jumpJustReleased && player.vy > 2.0) {
      player.vy *= 0.48;
    }

    player.vy -= gravity * dt;
  }

  const prevX = player.x;
  const prevZ = player.z;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.z += player.vz * dt;

  const distFromCenter = Math.hypot(player.x, player.z);
  const maxR = WORLD_RADIUS - 3;
  if (distFromCenter > maxR) {
    const scale = maxR / distFromCenter;
    player.x *= scale;
    player.z *= scale;
    const nx = player.x / maxR;
    const nz = player.z / maxR;
    const dot = player.vx * nx + player.vz * nz;
    if (dot > 0) {
      player.vx -= nx * dot;
      player.vz -= nz * dot;
    }
  }

  // Bridge side guardrail containment when walking across the timber bridge
  const brAtPlayer = bridgeHeightAt(player.x, player.z);
  if (brAtPlayer !== null && Math.abs(player.x - BRIDGE_X) <= BRIDGE_HALF_LEN + 0.5 && player.y >= brAtPlayer - 0.5) {
    const maxOffsetZ = BRIDGE_HALF_WIDTH - 0.35 - PLAYER_RADIUS;
    const lz = player.z - BRIDGE_Z;
    if (Math.abs(lz) > maxOffsetZ) {
      player.z = BRIDGE_Z + Math.sign(lz) * maxOffsetZ;
      player.vz = 0;
    }
  }

  // Solid walls & balcony railings on the Elevated Forest Tower-House
  resolveTowerHouseWalls(player, events);

  let standSurfaceY = -9999;

  if (rover && !player.drivingRover) {
    const roverFloor = resolvePlayerVsRover(player, rover, events);
    if (roverFloor > standSurfaceY) standSurfaceY = roverFloor;
  }

  // Bridge & Tower-House Stairs/Deck standable support surfaces
  const bridgeSurfY = bridgeHeightAt(player.x, player.z);
  if (bridgeSurfY !== null && player.y >= bridgeSurfY - 0.65 && bridgeSurfY > standSurfaceY) {
    standSurfaceY = bridgeSurfY;
  }
  const towerSurfY = towerSupportHeightAt(player.x, player.z, player.y);
  if (towerSurfY !== null && towerSurfY > standSurfaceY) {
    standSurfaceY = towerSurfY;
  }

  // Static colliders (trees, boulders, logs, stilts)
  const nearby = queryNearbyColliders(colliders, player.x, player.z, PLAYER_RADIUS + 4.5);
  for (let i = 0; i < nearby.length; i++) {
    const c = nearby[i];
    const minDist = PLAYER_RADIUS + c.radius;
    const dx = player.x - c.x;
    if (dx > minDist || dx < -minDist) continue;
    const dz = player.z - c.z;
    if (dz > minDist || dz < -minDist) continue;

    const topY = c.baseY + c.height;
    if (player.y > topY + 0.08 || player.y + 1.8 < c.baseY) continue;

    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const stepDelta = topY - player.y;
      if (stepDelta > -0.15 && stepDelta <= 0.66 && player.vy <= 1.2) {
        if (topY > standSurfaceY) standSurfaceY = topY;
        continue;
      }

      const dist = Math.sqrt(distSq) || 0.0001;
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = minDist - dist;
      player.x += nx * overlap;
      player.z += nz * overlap;
      const vn = player.vx * nx + player.vz * nz;
      if (vn < 0) {
        if (vn < -1.1) {
          events.push({
            type: 'bump',
            intensity: Math.min(1, (-vn - 0.6) / 7.2),
            x: player.x,
            y: player.y + 1.0,
            z: player.z,
            nx,
            nz,
          });
        }
        player.vx -= nx * vn;
        player.vz -= nz * vn;
      }
    }
  }

  // Dynamic prop push
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (b.isHeld) continue;
    if (Math.abs(player.y + 0.9 - b.y) > 1.15 + b.radius) continue;
    const dx = b.x - player.x;
    const dz = b.z - player.z;
    const minDist = PLAYER_RADIUS + b.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq) || 0.0001;
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = minDist - dist;
      const massRatio = 75 / (75 + b.mass);
      b.x += nx * overlap * massRatio;
      b.z += nz * overlap * massRatio;
      player.x -= nx * overlap * (1 - massRatio);
      player.z -= nz * overlap * (1 - massRatio);

      const relVx = player.vx - b.vx;
      const relVz = player.vz - b.vz;
      const impact = relVx * nx + relVz * nz;
      if (impact > 0) {
        const impulse = impact * massRatio * 1.15;
        b.vx += nx * impulse;
        b.vz += nz * impulse;
        b.avy += (nx * player.vz - nz * player.vx) * 0.5;
      }
    }
  }

  // Final Grounding against Terrain, Bridge Deck, Tower Stairs/Floor & Climbable Peaks
  const groundY = groundHeightAt(player.x, player.z);
  const normal = terrainNormalAt(player.x, player.z);
  const effectiveFloorY = Math.max(groundY, standSurfaceY);
  const onElevatedObject = standSurfaceY > groundY + 0.02;

  if (player.y <= effectiveFloorY + 0.08) {
    const impactSpeed = -player.vy;
    player.y = effectiveFloorY;
    if (!onElevatedObject && normal.y < MAX_WALKABLE_SLOPE_Y && !player.inWater) {
      player.grounded = false;
      player.vx += normal.x * gravity * 0.65 * dt;
      player.vz += normal.z * gravity * 0.65 * dt;
      if (player.vy < 0) player.vy = 0;
    } else {
      player.grounded = !player.inWater;
      player.vy = 0;
      if (!wasGrounded && impactSpeed > 4.2 && !player.inWater) {
        const weight = Math.min(1, (impactSpeed - 3.5) / 14);
        player.landingImpact = Math.max(player.landingImpact, weight);
        events.push({
          type: 'land',
          intensity: weight,
          x: player.x,
          y: player.y,
          z: player.z,
          surface: surfaceTypeAt(player.x, player.z, player.y),
        });
      }
    }
  } else {
    player.grounded = false;
  }

  player.landingImpact = Math.max(0, player.landingImpact - dt * 3.8);

  player.surface = player.inWater ? 'water' : surfaceTypeAt(player.x, player.z, player.y);
  const horizStep = Math.hypot(player.x - prevX, player.z - prevZ);
  if (player.grounded && horizStep > 0.001) {
    const stride = player.sprinting ? 2.55 : player.crouching ? 1.55 : 2.05;
    const prevCount = Math.floor(player.walkDistance / stride);
    player.walkDistance += horizStep;
    const nextCount = Math.floor(player.walkDistance / stride);
    if (nextCount > prevCount) {
      events.push({
        type: 'footstep',
        intensity: player.sprinting ? 0.85 : player.crouching ? 0.35 : 0.6,
        x: player.x,
        y: player.y,
        z: player.z,
        surface: player.surface,
      });
    }
  }

  return events;
}

export function stepDynamicBodies(
  bodies: DynamicBody[],
  colliders: StaticCollider[],
  config: PhysicsConfig,
  holdTarget: { x: number; y: number; z: number } | null,
  dt: number,
  rover: RoverState | null = null,
): PhysicsEvent[] {
  const events: PhysicsEvent[] = [];
  if (dt <= 0) return events;

  const gravity = BASE_GRAVITY * config.gravityScale;

  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);

    if (b.isHeld && holdTarget) {
      const stiffness = 26.0;
      const damping = 9.5;
      b.vx += ((holdTarget.x - b.x) * stiffness - b.vx * damping) * dt;
      b.vy += ((holdTarget.y - b.y) * stiffness - b.vy * damping) * dt;
      b.vz += ((holdTarget.z - b.z) * stiffness - b.vz * damping) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.avx *= Math.exp(-6 * dt);
      b.avy *= Math.exp(-6 * dt);
      b.avz *= Math.exp(-6 * dt);
      b.rx += b.avx * dt;
      b.ry += b.avy * dt;
      b.rz += b.avz * dt;
      const minY = groundHeightAt(b.x, b.z) + b.radius + 0.08;
      if (b.y < minY) b.y = minY;
      continue;
    }

    b.vy -= gravity * dt;

    const localWaterY = localWaterLevelAt(b.x, b.z);
    const rv = riverSampleAt(b.x, b.z);
    const submerge = (localWaterY - (b.y - b.radius)) / (2 * b.radius);
    if (submerge > 0) {
      const clampedSub = Math.min(1, submerge);
      const buoyAccel = gravity * b.buoyancy * clampedSub;
      b.vy += buoyAccel * dt;
      if (rv.factor > 0.2) {
        b.vx += rv.flowX * rv.factor * 6.5 * clampedSub * dt;
        b.vz += rv.flowZ * rv.factor * 6.5 * clampedSub * dt;
      }
      const waterDrag = Math.exp(-3.2 * clampedSub * dt);
      b.vx *= waterDrag;
      b.vy *= waterDrag;
      b.vz *= waterDrag;
      b.avx *= waterDrag;
      b.avy *= waterDrag;
      b.avz *= waterDrag;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.rx += b.avx * dt;
    b.ry += b.avy * dt;
    b.rz += b.avz * dt;

    const rDist = Math.hypot(b.x, b.z);
    if (rDist > WORLD_RADIUS - 4) {
      const s = (WORLD_RADIUS - 4) / rDist;
      b.x *= s;
      b.z *= s;
      b.vx *= -0.5;
      b.vz *= -0.5;
    }

    const gy = Math.max(groundHeightAt(b.x, b.z), bridgeHeightAt(b.x, b.z) ?? -9999);
    if (b.y - b.radius < gy) {
      const normal = terrainNormalAt(b.x, b.z);
      b.y = gy + b.radius;

      const vn = b.vx * normal.x + b.vy * normal.y + b.vz * normal.z;
      if (vn < 0) {
        const bounce = Math.min(0.92, b.restitution * config.bounciness);
        const impactMag = -vn;
        if (impactMag > 3.2) {
          b.hitFlash = Math.min(0.08, impactMag * 0.008);
          events.push({
            type: 'impact',
            intensity: Math.min(1, impactMag / 14),
            x: b.x,
            y: b.y - b.radius,
            z: b.z,
          });
        }
        const j = -(1 + (impactMag > 1.4 ? bounce : 0)) * vn;
        b.vx += j * normal.x;
        b.vy += j * normal.y;
        b.vz += j * normal.z;

        const mud = mudFactorAt(b.x, b.z);
        const friction = mud > 0.35 ? 0.78 : b.kind === 'boulder' || b.kind === 'orb' ? 0.965 : 0.88;
        b.vx *= Math.pow(friction, dt * 60);
        b.vz *= Math.pow(friction, dt * 60);
        b.avx = b.vz / b.radius;
        b.avz = -b.vx / b.radius;
      }

      if (normal.y < 0.96) {
        b.vx += normal.x * gravity * 0.45 * dt;
        b.vz += normal.z * gravity * 0.45 * dt;
      }
    } else {
      const airDrag = Math.exp(-0.18 * dt);
      b.vx *= airDrag;
      b.vz *= airDrag;
    }

    const nearby = queryNearbyColliders(colliders, b.x, b.z, b.radius + 4.5);
    for (let cIdx = 0; cIdx < nearby.length; cIdx++) {
      const c = nearby[cIdx];
      if (b.y - b.radius > c.baseY + c.height || b.y + b.radius < c.baseY) continue;
      const dx = b.x - c.x;
      const dz = b.z - c.z;
      const minD = b.radius + c.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq) || 0.0001;
        const nx = dx / d;
        const nz = dz / d;
        b.x += nx * (minD - d);
        b.z += nz * (minD - d);
        const vn = b.vx * nx + b.vz * nz;
        if (vn < 0) {
          const bounce = Math.min(0.85, b.restitution * config.bounciness);
          b.vx -= (1 + bounce) * vn * nx;
          b.vz -= (1 + bounce) * vn * nz;
        }
      }
    }

    if (rover) {
      const dx = b.x - rover.x;
      const dz = b.z - rover.z;
      const minD = 1.85 + b.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && b.y < rover.y + ROVER_ROOF_HEIGHT + b.radius) {
        const d = Math.sqrt(dSq) || 0.0001;
        const nx = dx / d;
        const nz = dz / d;
        b.x += nx * (minD - d);
        b.z += nz * (minD - d);
        const vn = b.vx * nx + b.vz * nz;
        if (vn < 0) {
          b.vx -= 1.45 * vn * nx;
          b.vz -= 1.45 * vn * nz;
        }
      }
    }
  }

  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i];
    if (a.isHeld) continue;
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j];
      if (b.isHeld) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const minDist = a.radius + b.radius;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.0001;
        const nx = dx / dist;
        const ny = dy / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        const totalMass = a.mass + b.mass;
        const aShare = b.mass / totalMass;
        const bShare = a.mass / totalMass;

        a.x -= nx * overlap * aShare;
        a.y -= ny * overlap * aShare;
        a.z -= nz * overlap * aShare;
        b.x += nx * overlap * bShare;
        b.y += ny * overlap * bShare;
        b.z += nz * overlap * bShare;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const rvz = b.vz - a.vz;
        const velAlongNormal = rvx * nx + rvy * ny + rvz * nz;
        if (velAlongNormal < 0) {
          const e = Math.min(0.9, Math.max(a.restitution, b.restitution) * config.bounciness);
          const jImp = (-(1 + e) * velAlongNormal) / (1 / a.mass + 1 / b.mass);
          a.vx -= (jImp / a.mass) * nx;
          a.vy -= (jImp / a.mass) * ny;
          a.vz -= (jImp / a.mass) * nz;
          b.vx += (jImp / b.mass) * nx;
          b.vy += (jImp / b.mass) * ny;
          b.vz += (jImp / b.mass) * nz;

          if (-velAlongNormal > 3.5) {
            a.hitFlash = 0.06;
            b.hitFlash = 0.06;
            events.push({
              type: 'impact',
              intensity: Math.min(1, -velAlongNormal / 14),
              x: (a.x + b.x) * 0.5,
              y: (a.y + b.y) * 0.5,
              z: (a.z + b.z) * 0.5,
            });
          }
        }
      }
    }
  }

  return events;
}

export function applyKineticBlast(
  originX: number,
  originY: number,
  originZ: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  bodies: DynamicBody[],
): { hitCount: number; maxImpact: number } {
  let hitCount = 0;
  let maxImpact = 0;
  const maxRange = 14.5;

  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (b.isHeld) continue;
    const dx = b.x - originX;
    const dy = b.y - originY;
    const dz = b.z - originZ;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > maxRange || dist < 0.01) continue;

    const dot = (dx * dirX + dy * dirY + dz * dirZ) / dist;
    if (dot < 0.45 && dist > 3.5) continue;

    const falloff = 1 - dist / maxRange;
    const force = (340 * falloff) / Math.sqrt(b.mass);
    const nx = dx / dist;
    const nz = dz / dist;
    b.vx += (nx * 0.7 + dirX * 0.3) * force;
    b.vy += Math.max(4.5, (dy / dist + 0.45) * force * 0.55);
    b.vz += (nz * 0.7 + dirZ * 0.3) * force;
    b.avx += (Math.random() - 0.5) * 10;
    b.avy += (Math.random() - 0.5) * 10;
    b.avz += (Math.random() - 0.5) * 10;
    b.hitFlash = 0.07;
    hitCount++;
    maxImpact = Math.max(maxImpact, falloff);
  }

  return { hitCount, maxImpact };
}

function roverSupportAt(wx: number, wz: number, roverY: number): number {
  const g = groundHeightAt(wx, wz);
  const br = bridgeHeightAt(wx, wz);
  if (br !== null && roverY >= br - 1.4 && br > g) {
    return br;
  }
  return g;
}

export function stepRoverPhysics(
  rover: RoverState,
  input: PlayerInputState | null,
  colliders: StaticCollider[],
  bodies: DynamicBody[],
  config: PhysicsConfig,
  dt: number,
): PhysicsEvent[] {
  const events: PhysicsEvent[] = [];
  if (dt <= 0) return events;

  const gravity = BASE_GRAVITY * config.gravityScale;
  const fwdX = -Math.sin(rover.yaw);
  const fwdZ = -Math.cos(rover.yaw);
  const rightX = Math.cos(rover.yaw);
  const rightZ = -Math.sin(rover.yaw);

  let fwdSpeed = rover.vx * fwdX + rover.vz * fwdZ;
  let latSpeed = rover.vx * rightX + rover.vz * rightZ;
  const prevFwdSpeed = fwdSpeed;

  const mud = mudFactorAt(rover.x, rover.z);
  const river = riverSampleAt(rover.x, rover.z);
  const localWaterY = localWaterLevelAt(rover.x, rover.z);
  const onBridge =
    bridgeHeightAt(rover.x, rover.z) !== null && rover.y >= (bridgeHeightAt(rover.x, rover.z) ?? 0) - 0.6;
  const inDeepMud = !onBridge && mud > 0.34;

  if (input) {
    const accelForce = (input.sprint ? 29.0 : 21.0) * (inDeepMud ? 0.72 : 1.0);
    const brakeForce = 28.0;
    const maxSpeed = (input.sprint ? 32.0 : 24.0) * (inDeepMud ? 0.62 : 1.0);

    if (input.forward > 0.01) {
      fwdSpeed += accelForce * input.forward * dt;
    } else if (input.forward < -0.01) {
      if (fwdSpeed > 0.8) {
        fwdSpeed = Math.max(0, fwdSpeed - brakeForce * dt);
      } else {
        fwdSpeed += 13.5 * input.forward * dt;
      }
    } else {
      fwdSpeed *= Math.exp((inDeepMud ? -4.8 : -2.2) * dt);
    }

    if (input.jumpHeld) {
      fwdSpeed *= Math.exp(-5.5 * dt);
      latSpeed *= Math.exp(-2.2 * dt);
    } else {
      latSpeed *= Math.exp((inDeepMud ? -3.6 : -9.0) * dt);
    }

    fwdSpeed = Math.max(-11, Math.min(maxSpeed, fwdSpeed));

    const targetSteer = -input.right * 0.55;
    rover.steerAngle += (targetSteer - rover.steerAngle) * (1 - Math.exp(-10 * dt));
    const speedSteerFactor = Math.min(1, Math.abs(fwdSpeed) / 3.0) * (fwdSpeed >= 0 ? 1 : -1);
    rover.yaw += rover.steerAngle * speedSteerFactor * (inDeepMud ? 1.85 : 2.35) * dt;
  } else {
    fwdSpeed *= Math.exp(-4.2 * dt);
    latSpeed *= Math.exp(-9.5 * dt);
    rover.steerAngle *= Math.exp(-8 * dt);
  }

  const nFwdX = -Math.sin(rover.yaw);
  const nFwdZ = -Math.cos(rover.yaw);
  const nRightX = Math.cos(rover.yaw);
  const nRightZ = -Math.sin(rover.yaw);

  const roverInWater = !onBridge && rover.y < localWaterY - 0.12;
  if (roverInWater) {
    fwdSpeed *= Math.exp(-3.0 * dt);
  }

  rover.vx = nFwdX * fwdSpeed + nRightX * latSpeed;
  rover.vz = nFwdZ * fwdSpeed + nRightZ * latSpeed;

  if (river.factor > 0.22 && roverInWater) {
    rover.vx += river.flowX * river.factor * 3.8 * dt;
    rover.vz += river.flowZ * river.factor * 3.8 * dt;
  }

  const slopeNormal = terrainNormalAt(rover.x, rover.z);
  if (!onBridge && slopeNormal.y < 0.96 && rover.grounded) {
    rover.vx += slopeNormal.x * gravity * 0.14 * dt;
    rover.vz += slopeNormal.z * gravity * 0.14 * dt;
  }

  rover.speed = fwdSpeed;
  rover.wheelSpin += ((fwdSpeed * (inDeepMud ? 1.55 : 1.0)) / 0.49) * dt;

  if (inDeepMud && Math.abs(fwdSpeed) > 3.2 && Math.random() < dt * 7.5) {
    events.push({
      type: 'splash',
      intensity: Math.min(0.85, Math.abs(fwdSpeed) / 14),
      x: rover.x - nFwdX * 1.4,
      y: rover.y + 0.15,
      z: rover.z - nFwdZ * 1.4,
      surface: 'mud',
    });
  }

  const prevVy = rover.vy;
  rover.vy -= gravity * dt;
  rover.x += rover.vx * dt;
  rover.y += rover.vy * dt;
  rover.z += rover.vz * dt;

  // Massive world boundary
  const radial = Math.hypot(rover.x, rover.z);
  if (radial > WORLD_RADIUS - 5) {
    const s = (WORLD_RADIUS - 5) / radial;
    rover.x *= s;
    rover.z *= s;
    rover.vx *= -0.3;
    rover.vz *= -0.3;
  }

  // Timber Bridge Side Guardrail Containment so the 4x4 stays safely on deck
  const brCenter = bridgeHeightAt(rover.x, rover.z);
  if (brCenter !== null && Math.abs(rover.x - BRIDGE_X) <= BRIDGE_HALF_LEN + 1.0 && rover.y >= brCenter - 0.5) {
    const maxOffsetZ = BRIDGE_HALF_WIDTH - 1.38;
    const lz = rover.z - BRIDGE_Z;
    if (Math.abs(lz) > maxOffsetZ) {
      rover.z = BRIDGE_Z + Math.sign(lz) * maxOffsetZ;
      rover.vz *= -0.25;
      rover.vx *= 0.92;
    }
  }

  // =========================================================================
  // 4-WHEEL CONTACT-PLANE GROUNDING & DAMPED COIL-SPRING SUSPENSION (ZERO FLOATING!)
  // =========================================================================
  const halfTrack = 0.96; // Exact match with roverModel.ts wheel X
  const halfBase = 1.56;  // Exact match with roverModel.ts wheel Z

  const flX = rover.x + nFwdX * halfBase - nRightX * halfTrack;
  const flZ = rover.z + nFwdZ * halfBase - nRightZ * halfTrack;
  const frX = rover.x + nFwdX * halfBase + nRightX * halfTrack;
  const frZ = rover.z + nFwdZ * halfBase + nRightZ * halfTrack;
  const rlX = rover.x - nFwdX * halfBase - nRightX * halfTrack;
  const rlZ = rover.z - nFwdZ * halfBase - nRightZ * halfTrack;
  const rrX = rover.x - nFwdX * halfBase + nRightX * halfTrack;
  const rrZ = rover.z - nFwdZ * halfBase + nRightZ * halfTrack;

  const hFL = roverSupportAt(flX, flZ, rover.y);
  const hFR = roverSupportAt(frX, frZ, rover.y);
  const hRL = roverSupportAt(rlX, rlZ, rover.y);
  const hRR = roverSupportAt(rrX, rrZ, rover.y);
  const hC = roverSupportAt(rover.x, rover.z, rover.y);

  // Average front & rear contact heights + center crest support -> all 4 wheels plant onto ground/bridge!
  const planeAvgY = (hFL + hFR + hRL + hRR) * 0.25;
  const mudSink = inDeepMud ? (mud - 0.34) * 0.16 : 0;
  const rawContactY = Math.max(planeAvgY, hC - 0.04) - mudSink;
  const minFloor = Math.max(rawContactY, localWaterY - 0.75);

  if (rover.y <= minFloor + 0.09) {
    if (!rover.grounded && prevVy < -3.0) {
      // Landing compression jolt on the coil springs!
      rover.suspVel -= Math.min(2.2, -prevVy * 0.22);
    }
    rover.y = minFloor;
    rover.vy = Math.max(0, rover.vy);
    rover.grounded = true;
  } else {
    rover.grounded = false;
  }

  const hFront = (hFL + hFR) * 0.5;
  const hBack = (hRL + hRR) * 0.5;
  const hLeft = (hFL + hRL) * 0.5;
  const hRight = (hFR + hRR) * 0.5;

  const targetPitch = Math.atan2(hFront - hBack, halfBase * 2);
  const targetRoll = Math.atan2(hLeft - hRight, halfTrack * 2);
  const orientAlpha = 1 - Math.exp(-16 * dt);
  rover.pitch += (targetPitch - rover.pitch) * orientAlpha;
  rover.roll += (targetRoll - rover.roll) * orientAlpha;

  // Dynamic coil-spring suspension + throttle squat / brake dive / cornering roll
  const springK = 78.0;
  const damperC = 11.5;
  const roadJitter =
    rover.grounded && Math.abs(fwdSpeed) > 1.2
      ? Math.sin(rover.wheelSpin * 2.1) * Math.min(0.014, Math.abs(fwdSpeed) * 0.0007)
      : 0;
  rover.suspVel += (-springK * (rover.suspOffset - roadJitter) - damperC * rover.suspVel) * dt;
  rover.suspOffset = Math.max(-0.14, Math.min(0.10, rover.suspOffset + rover.suspVel * dt));

  const longAccel = (fwdSpeed - prevFwdSpeed) / Math.max(0.005, dt);
  const targetDynPitch = Math.max(-0.045, Math.min(0.045, longAccel * 0.0022));
  const targetDynRoll = Math.max(-0.055, Math.min(0.055, rover.steerAngle * fwdSpeed * 0.0038));
  const bodyAlpha = 1 - Math.exp(-10 * dt);
  rover.bodyPitch += (targetDynPitch - rover.bodyPitch) * bodyAlpha;
  rover.bodyRoll += (targetDynRoll - rover.bodyRoll) * bodyAlpha;

  // Static collider physics for Rover via O(1) Spatial Hash (trees, boulders, small rocks, stilts!)
  const roverRadius = 1.68;
  const nearby = queryNearbyColliders(colliders, rover.x, rover.z, roverRadius + 4.5);
  for (let i = 0; i < nearby.length; i++) {
    const c = nearby[i];
    const minD = roverRadius + c.radius;
    const dx = rover.x - c.x;
    if (dx > minD || dx < -minD) continue;
    const dz = rover.z - c.z;
    if (dz > minD || dz < -minD) continue;
    const topY = c.baseY + c.height;
    if (rover.y > topY) continue;

    const dSq = dx * dx + dz * dz;
    if (dSq < minD * minD) {
      const d = Math.sqrt(dSq) || 0.0001;
      const nx = dx / d;
      const nz = dz / d;

      // Small rocks & stones: coil-spring suspension compresses & climbs cleanly over them
      if (topY - rover.y < 0.68 && c.radius < 0.85) {
        rover.y = Math.max(rover.y, topY - 0.14);
        const speedMag = Math.abs(fwdSpeed);
        if (speedMag > 1.8) {
          rover.vy = Math.max(rover.vy, Math.min(2.8, speedMag * 0.14));
          rover.suspVel += Math.min(1.6, speedMag * 0.08);
          rover.bodyRoll += (nx * nRightX + nz * nRightZ) * 0.08;
          rover.vx *= 0.94;
          rover.vz *= 0.94;
          events.push({
            type: 'bump',
            intensity: Math.min(0.45, speedMag / 22),
            x: c.x,
            y: topY,
            z: c.z,
            nx,
            nz,
          });
        }
        continue;
      }

      // Solid trees, big boulders, Tower-House stilts & buildings: hard deflection
      rover.x += nx * (minD - d);
      rover.z += nz * (minD - d);
      const vn = rover.vx * nx + rover.vz * nz;
      if (vn < 0) {
        rover.vx -= 1.35 * vn * nx;
        rover.vz -= 1.35 * vn * nz;
        if (-vn > 2.2) {
          rover.suspVel -= Math.min(1.8, -vn * 0.14);
          events.push({
            type: 'bump',
            intensity: Math.min(1, -vn / 13),
            x: rover.x - nx * roverRadius,
            y: rover.y + 0.7,
            z: rover.z - nz * roverRadius,
            nx,
            nz,
          });
        }
      }
    }
  }

  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (b.isHeld) continue;
    const dx = b.x - rover.x;
    const dz = b.z - rover.z;
    const minD = roverRadius + b.radius;
    const dSq = dx * dx + dz * dz;
    if (dSq < minD * minD && Math.abs(b.y - (rover.y + 0.8)) < 1.8) {
      const d = Math.sqrt(dSq) || 0.0001;
      const nx = dx / d;
      const nz = dz / d;
      b.x += nx * (minD - d);
      b.z += nz * (minD - d);
      const impact = Math.max(3.5, Math.abs(rover.speed) * 1.15);
      b.vx += nx * impact + rover.vx * 0.55;
      b.vy += Math.min(8.5, impact * 0.45);
      b.vz += nz * impact + rover.vz * 0.55;
      b.avx += (Math.random() - 0.5) * 12;
      b.avz += (Math.random() - 0.5) * 12;
      b.hitFlash = 0.06;
      events.push({
        type: 'impact',
        intensity: Math.min(1, impact / 15),
        x: b.x,
        y: b.y,
        z: b.z,
      });
    }
  }

  return events;
}
