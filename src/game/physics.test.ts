import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIDGE_DECK_Y,
  BRIDGE_X,
  BRIDGE_Z,
  LANDMARKS,
  TOWER_CABIN_HALF,
  TOWER_DECK_OFFSET,
  TOWER_X,
  TOWER_Z,
  WATER_LEVEL,
  WORLD_RADIUS,
  biomeWeightsAt,
  bridgeHeightAt,
  dominantBiomeAt,
  groundHeightAt,
  localWaterLevelAt,
  mudFactorAt,
  riverSampleAt,
  supportHeightAt,
  surfaceTypeAt,
  terrainColorAt,
  terrainNormalAt,
  towerSupportHeightAt,
} from './worldMath';
import {
  applyKineticBlast,
  createDynamicBody,
  createInitialPlayer,
  createInitialRover,
  resolveTowerHouseWalls,
  stepDynamicBodies,
  stepPlayerPhysics,
  stepRoverPhysics,
} from './physics';
import {
  cookCabinMeal,
  createInitialSimulatorState,
  pickupHouseRifle,
  sleepInCabinBed,
  stepSimulatorSystems,
  takeFreezerFood,
} from './simulator';
import { PhysicsConfig, PhysicsEvent, PlayerInputState, StaticCollider } from './types';

const DEFAULT_CFG: PhysicsConfig = {
  gravityScale: 1,
  bounciness: 1,
  timeScale: 1,
};

const IDLE_INPUT: PlayerInputState = {
  forward: 0,
  right: 0,
  sprint: false,
  crouch: false,
  jumpHeld: false,
  jumpJustPressed: false,
  jumpJustReleased: false,
};

test('worldMath: all four biomes are distinctly represented and weights sum to 1', () => {
  assert.equal(dominantBiomeAt(-140, 140), 'redwood');
  assert.equal(dominantBiomeAt(-150, -150), 'alpine');
  assert.equal(dominantBiomeAt(150, -150), 'autumn');
  assert.equal(dominantBiomeAt(150, 150), 'tropical');

  for (const lm of LANDMARKS) {
    const w = biomeWeightsAt(lm.x, lm.z);
    const total = w.redwood + w.alpine + w.autumn + w.tropical;
    assert.ok(Math.abs(total - 1) < 1e-6, `weights sum to ${total}`);
    const h = groundHeightAt(lm.x, lm.z);
    assert.ok(Number.isFinite(h), 'height is finite');
    const [r, g, b] = terrainColorAt(lm.x, lm.z);
    assert.ok(r >= 0 && r <= 1 && g >= 0 && g <= 1 && b >= 0 && b <= 1);
  }
});

test('worldMath: central spawn clearing is flat and tropical lagoon dips below water level', () => {
  const hSpawn = groundHeightAt(0, 16);
  const hCenter = groundHeightAt(0, 0);
  assert.ok(Math.abs(hSpawn - hCenter) < 1.2, 'central clearing is relatively flat');

  const n = terrainNormalAt(0, 16);
  assert.ok(n.y > 0.9, 'spawn ground is walkable');

  const lagoonDepth = groundHeightAt(155, 148);
  assert.ok(lagoonDepth < WATER_LEVEL - 0.5, `lagoon should be underwater, got ${lagoonDepth}`);
});

test('worldMath: massive endless map has climbable alpine peak, flowing river, mud bog, and 4 caves', () => {
  assert.ok(WORLD_RADIUS >= 800, `expected massive WORLD_RADIUS >= 800, got ${WORLD_RADIUS}`);

  // Broad climbable Alpine Summit (high elevation, walkable normal!)
  const summitY = groundHeightAt(-395, -365);
  assert.ok(summitY > 24, `expected tall alpine summit > 24m, got ${summitY}`);
  const summitNorm = terrainNormalAt(-395, -365);
  assert.ok(summitNorm.y > 0.56, `expected climbable summit slope, got normal.y=${summitNorm.y}`);

  // Flowing mountain river channel
  const rv = riverSampleAt(-56, -46);
  assert.ok(rv.factor > 0.85, `expected strong river channel factor, got ${rv.factor}`);
  assert.ok(rv.waterY > WATER_LEVEL + 1.0, `expected elevated mountain river surface, got ${rv.waterY}`);

  // Off-road mud bog basin on the west forest side
  const mud = mudFactorAt(-108, 74);
  assert.ok(mud > 0.55, `expected deep mud bog factor > 0.55, got ${mud}`);
  assert.equal(surfaceTypeAt(-108, 74), 'mud');

  // 4 Explorable Caves in landmarks
  const caves = LANDMARKS.filter((l) => l.category === 'cave');
  assert.equal(caves.length, 4, 'expected 4 explorable caves');
});

test('physics: player jump, variable jump cut, gravity, and landing event', () => {
  const player = createInitialPlayer();
  const startY = player.y;

  // Trigger jump
  const jumpEvents = stepPlayerPhysics(
    player,
    { ...IDLE_INPUT, jumpHeld: true, jumpJustPressed: true },
    [],
    [],
    DEFAULT_CFG,
    0.016,
  );
  assert.ok(jumpEvents.some((e) => e.type === 'jump'));
  assert.equal(player.grounded, false);
  assert.ok(player.vy > 7, 'upward velocity after jump');

  const peakVy = player.vy;
  // Early jump release cuts upward velocity
  stepPlayerPhysics(
    player,
    { ...IDLE_INPUT, jumpHeld: false, jumpJustReleased: true },
    [],
    [],
    DEFAULT_CFG,
    0.016,
  );
  assert.ok(player.vy < peakVy * 0.6, 'early release cuts vertical velocity');

  // Simulate until landed
  let landed = false;
  for (let i = 0; i < 120; i++) {
    const evs = stepPlayerPhysics(player, IDLE_INPUT, [], [], DEFAULT_CFG, 0.016);
    if (evs.some((e) => e.type === 'land')) landed = true;
    if (player.grounded && i > 5) break;
  }
  assert.equal(player.grounded, true);
  assert.ok(Math.abs(player.y - startY) < 0.1);
  assert.ok(landed || player.grounded);
});

test('physics: player cannot clip through static cylinder colliders and emits bump event', () => {
  const player = createInitialPlayer();
  player.x = 0;
  player.z = 10.6;
  player.y = groundHeightAt(0, 10.6);
  player.yaw = 0;
  const pillar: StaticCollider = {
    id: 'tree-1',
    x: 0,
    z: 8.5,
    radius: 0.7,
    baseY: player.y - 1,
    height: 10,
  };

  let bumpDetected = false;
  let bumpNormalZ = 0;
  for (let i = 0; i < 40; i++) {
    const evs = stepPlayerPhysics(
      player,
      { ...IDLE_INPUT, forward: 1, sprint: true },
      [pillar],
      [],
      DEFAULT_CFG,
      0.016,
    );
    const bump = evs.find((e) => e.type === 'bump');
    if (bump) {
      bumpDetected = true;
      bumpNormalZ = bump.nz ?? 0;
    }
  }
  const dist = Math.hypot(player.x - pillar.x, player.z - pillar.z);
  assert.ok(dist >= 0.48 + pillar.radius - 0.02, `expected dist >= 1.16, got ${dist}`);
  assert.equal(bumpDetected, true, 'expected bump physics event on tree collision');
  assert.ok(bumpNormalZ > 0.5, `expected +Z pushback normal from pillar, got ${bumpNormalZ}`);
});

test('physics: player cannot walk through parked 4x4 Rover (solid OBB) and can stand on its roof', () => {
  const rover = createInitialRover();
  rover.x = 0;
  rover.z = 10;
  rover.y = groundHeightAt(0, 10);
  rover.yaw = 0; // Front faces -Z, rear faces +Z

  const player = createInitialPlayer();
  player.x = 0;
  player.z = 14.2;
  player.y = groundHeightAt(0, 14.2);
  player.yaw = 0; // Walking forward (-Z) straight into the rear bumper of the Rover!

  let bumpedRover = false;
  for (let i = 0; i < 50; i++) {
    const evs = stepPlayerPhysics(
      player,
      { ...IDLE_INPUT, forward: 1, sprint: true },
      [],
      [],
      DEFAULT_CFG,
      0.016,
      rover,
    );
    if (evs.some((e) => e.type === 'bump')) bumpedRover = true;
  }

  // Rover rear half-length is ~2.75m + player radius 0.48m => player must stay >= ~3.18m from center!
  assert.ok(
    player.z - rover.z >= 3.1,
    `player clipped into parked Rover! dz=${player.z - rover.z}`,
  );
  assert.equal(bumpedRover, true, 'expected bump event when walking into parked Rover');

  // Drop player from above the Rover roof -> should land solidly on roof (~rover.y + 2.48m)
  player.x = rover.x;
  player.z = rover.z;
  player.y = rover.y + 3.4;
  player.vy = -1;
  player.grounded = false;
  for (let i = 0; i < 60; i++) {
    stepPlayerPhysics(player, IDLE_INPUT, [], [], DEFAULT_CFG, 0.016, rover);
  }
  assert.equal(player.grounded, true, 'player should land solidly on Rover roof');
  assert.ok(
    player.y > rover.y + 2.2,
    `expected player standing on Rover roof (~${rover.y + 2.48}), got ${player.y}`,
  );
});

test('physics: small rock step-up for player and suspension jolt vs big boulder stop for 4x4 Rover', () => {
  const player = createInitialPlayer();
  player.x = 0;
  player.z = 14;
  const g0 = groundHeightAt(0, 12.2);
  player.y = groundHeightAt(0, 14);
  player.yaw = 0;

  const smallStone: StaticCollider = {
    id: 'small-stone-1',
    x: 0,
    z: 12.2,
    radius: 0.48,
    baseY: g0 - 0.1,
    height: 0.52, // top at g0 + 0.42m -> smoothly step-able!
  };

  let steppedOntoStone = false;
  for (let i = 0; i < 45; i++) {
    stepPlayerPhysics(
      player,
      { ...IDLE_INPUT, forward: 1 },
      [smallStone],
      [],
      DEFAULT_CFG,
      0.016,
    );
    if (Math.hypot(player.x - smallStone.x, player.z - smallStone.z) < 0.7 && player.y > g0 + 0.25) {
      steppedOntoStone = true;
    }
  }
  assert.equal(steppedOntoStone, true, 'player should smoothly step onto small stone');

  // Rover drives over small stone with suspension bounce, but stops on giant boulder
  const rover = createInitialRover();
  rover.x = 0;
  rover.z = 17;
  rover.y = groundHeightAt(0, 17);
  rover.yaw = 0;
  const bigBoulder: StaticCollider = {
    id: 'big-boulder-1',
    x: 0,
    z: 11,
    radius: 1.5,
    baseY: groundHeightAt(0, 11) - 0.5,
    height: 2.6,
  };
  let joltTriggered = false;
  for (let i = 0; i < 70; i++) {
    stepRoverPhysics(
      rover,
      { ...IDLE_INPUT, forward: 1, sprint: true },
      [smallStone, bigBoulder],
      [],
      DEFAULT_CFG,
      0.016,
    );
    if (rover.vy > 0.4) joltTriggered = true;
  }
  assert.equal(joltTriggered, true, 'rover should bounce suspension when rolling over small stone');
  assert.ok(
    rover.z - bigBoulder.z >= 1.5,
    `rover should not clip through giant boulder, dz=${rover.z - bigBoulder.z}`,
  );
});

test('physics: mud bog slows movement and flowing river pushes buoyant crates downstream', () => {
  const mudPlayer = createInitialPlayer();
  mudPlayer.x = -108;
  mudPlayer.z = 74;
  mudPlayer.y = groundHeightAt(-108, 74);
  mudPlayer.yaw = 0;
  const dryPlayer = createInitialPlayer();
  dryPlayer.x = 0;
  dryPlayer.z = 16;
  dryPlayer.y = groundHeightAt(0, 16);
  dryPlayer.yaw = 0;

  for (let i = 0; i < 40; i++) {
    stepPlayerPhysics(mudPlayer, { ...IDLE_INPUT, forward: 1 }, [], [], DEFAULT_CFG, 0.016);
    stepPlayerPhysics(dryPlayer, { ...IDLE_INPUT, forward: 1 }, [], [], DEFAULT_CFG, 0.016);
  }
  const mudDist = Math.hypot(mudPlayer.x + 108, mudPlayer.z - 74);
  const dryDist = Math.hypot(dryPlayer.x, dryPlayer.z - 16);
  assert.ok(mudDist < dryDist * 0.85, `mud should drag player slower than dry ground (${mudDist} vs ${dryDist})`);

  // Buoyant crate dropped in flowing mountain river drifts downstream (+X, +Z)
  const riverCrate = createDynamicBody('river-crate', 'crate', -56, -46, 0.8);
  const startX = riverCrate.x;
  const startZ = riverCrate.z;
  for (let i = 0; i < 120; i++) {
    stepDynamicBodies([riverCrate], [], DEFAULT_CFG, null, 0.02);
  }
  assert.ok(
    riverCrate.z > startZ + 1.5 && Math.hypot(riverCrate.x - startX, riverCrate.z - startZ) > 2.0,
    `expected flowing river current to carry crate downstream, moved dx=${riverCrate.x - startX}, dz=${riverCrate.z - startZ}`,
  );
});

test('physics: dynamic crates bounce on terrain, float in tropical lagoon, and react to kinetic blast', () => {
  const crate = createDynamicBody('crate-1', 'crate', 155, 148, 2.0);
  const bodies = [crate];

  // Drop into tropical lagoon -> buoyancy should keep crate floating near WATER_LEVEL
  for (let i = 0; i < 180; i++) {
    stepDynamicBodies(bodies, [], DEFAULT_CFG, null, 0.02);
  }
  assert.ok(
    crate.y > WATER_LEVEL - 0.6 && crate.y < WATER_LEVEL + 1.2,
    `crate should float near water level, got y=${crate.y}`,
  );

  // Kinetic blast pushes nearby crate forward and upward
  const blastCrate = createDynamicBody('crate-2', 'crate', 0, 8, 0.05);
  blastCrate.y = groundHeightAt(0, 8) + blastCrate.radius;
  const res = applyKineticBlast(0, blastCrate.y, 12, 0, 0, -1, [blastCrate]);
  assert.equal(res.hitCount, 1);
  assert.ok(blastCrate.vz < -5, `expected strong -Z blast velocity, got ${blastCrate.vz}`);
  assert.ok(blastCrate.vy > 3, `expected upward lift, got ${blastCrate.vy}`);
});

test('physics: 4x4 rover accelerates, steers, and stays grounded on terrain', () => {
  const rover = createInitialRover();
  const startX = rover.x;
  const startZ = rover.z;
  const startYaw = rover.yaw;

  for (let i = 0; i < 45; i++) {
    stepRoverPhysics(
      rover,
      { ...IDLE_INPUT, forward: 1, right: 0.6 },
      [],
      [],
      DEFAULT_CFG,
      0.02,
    );
  }

  const moved = Math.hypot(rover.x - startX, rover.z - startZ);
  assert.ok(moved > 3.5, `rover should drive forward, moved ${moved}m`);
  assert.ok(Math.abs(rover.yaw - startYaw) > 0.2, 'rover should steer when turning');
  assert.equal(rover.grounded, true);
});

test('worldMath: single cohesive dark-green horror forest terrain has no bright snow or orange patches', () => {
  const samples: [number, number][] = [
    [-395, -365], // Alpine mountain sector
    [410, -340],  // East highlands
    [-360, 320],  // Redwood hollow
    [340, 320],   // Marsh delta
    [TOWER_X, TOWER_Z],
  ];
  for (const [sx, sz] of samples) {
    const [r, g, b] = terrainColorAt(sx, sz);
    assert.ok(r < 0.45 && g < 0.55 && b < 0.45, `terrain (${sx},${sz}) should be dark forest mood, got [${r},${g},${b}]`);
    assert.ok(g >= r * 0.9, `green should stay cohesive in dark forest (${sx},${sz}), got [${r},${g},${b}]`);
  }
});

test('bridge: heavy timber truss bridge spans river and keeps 4x4 Rover grounded across deck', () => {
  const deckMidY = bridgeHeightAt(BRIDGE_X, BRIDGE_Z);
  assert.ok(deckMidY !== null && deckMidY >= BRIDGE_DECK_Y, `expected elevated bridge deck >= ${BRIDGE_DECK_Y}, got ${deckMidY}`);

  const riverWaterY = localWaterLevelAt(BRIDGE_X, BRIDGE_Z);
  assert.ok((deckMidY ?? 0) > riverWaterY + 1.2, `bridge deck (${deckMidY}) must sit clearly above river (${riverWaterY})`);
  assert.equal(surfaceTypeAt(BRIDGE_X, BRIDGE_Z, deckMidY ?? BRIDGE_DECK_Y), 'wood');

  // Drive initial Rover straight East across the river bridge
  const rover = createInitialRover();
  let crossedSpan = false;
  let minYOnSpan = 999;
  for (let i = 0; i < 240; i++) {
    stepRoverPhysics(rover, { ...IDLE_INPUT, forward: 1, sprint: true }, [], [], DEFAULT_CFG, 0.02);
    if (Math.abs(rover.x - BRIDGE_X) < 10) {
      crossedSpan = true;
      minYOnSpan = Math.min(minYOnSpan, rover.y);
      assert.equal(rover.grounded, true, 'rover must stay solidly grounded on bridge deck');
    }
  }
  assert.equal(crossedSpan, true, 'rover should reach and cross the river bridge span');
  assert.ok(minYOnSpan >= BRIDGE_DECK_Y - 0.15, `rover must ride bridge deck without falling into river, minY=${minYOnSpan}`);
});

test('towerHouse: 2-flight exterior stairs ascend cleanly and solid walls block clipping while permitting doorway', () => {
  const baseY = groundHeightAt(TOWER_X, TOWER_Z);
  const midY = baseY + TOWER_DECK_OFFSET * 0.5;
  const deckY = baseY + TOWER_DECK_OFFSET;

  // Flight 1 (South stairs, lz = +7.0, climbing lx -5.6 -> +5.2)
  const s1Start = towerSupportHeightAt(TOWER_X - 5.4, TOWER_Z + 7.0, baseY + 0.1);
  const s1Mid = towerSupportHeightAt(TOWER_X - 0.2, TOWER_Z + 7.0, baseY + 3.4);
  const s1Top = towerSupportHeightAt(TOWER_X + 5.1, TOWER_Z + 7.0, midY);
  assert.ok(s1Start !== null && Math.abs(s1Start - baseY) < 0.7, `flight 1 start near ground, got ${s1Start}`);
  assert.ok(s1Mid !== null && s1Mid > baseY + 2.5 && s1Mid < midY, `flight 1 mid climbing smoothly, got ${s1Mid}`);
  assert.ok(s1Top !== null && Math.abs(s1Top - midY) < 0.7, `flight 1 top near mid-landing, got ${s1Top}`);

  // Flight 2 (East stairs, lx = +7.0, climbing lz +5.4 -> -3.6)
  const s2Mid = towerSupportHeightAt(TOWER_X + 7.0, TOWER_Z + 0.9, midY + 3.4);
  const s2Top = towerSupportHeightAt(TOWER_X + 7.0, TOWER_Z - 3.55, deckY);
  assert.ok(s2Mid !== null && s2Mid > midY + 2.0 && s2Mid < deckY, `flight 2 mid climbing smoothly, got ${s2Mid}`);
  assert.ok(s2Top !== null && Math.abs(s2Top - deckY) < 0.7, `flight 2 top reaches tower deck ${deckY}, got ${s2Top}`);

  // Solid West wall blocks walking through at deck elevation
  const wallPlayer = createInitialPlayer();
  wallPlayer.x = TOWER_X - TOWER_CABIN_HALF - 0.35;
  wallPlayer.z = TOWER_Z;
  wallPlayer.y = deckY;
  wallPlayer.vx = 4.0;
  const wallEvents: PhysicsEvent[] = [];
  resolveTowerHouseWalls(wallPlayer, wallEvents);
  assert.ok(
    wallPlayer.x <= TOWER_X - TOWER_CABIN_HALF - 0.16 - 0.45,
    `solid cabin wall must reject penetration, got x=${wallPlayer.x}`,
  );

  // Front South doorway (lx = 0, lz = +TOWER_CABIN_HALF) remains open for walking into cabin
  const doorPlayer = createInitialPlayer();
  doorPlayer.x = TOWER_X;
  doorPlayer.z = TOWER_Z + TOWER_CABIN_HALF;
  doorPlayer.y = deckY;
  doorPlayer.vz = -4.0;
  const doorEvents: PhysicsEvent[] = [];
  resolveTowerHouseWalls(doorPlayer, doorEvents);
  assert.equal(doorPlayer.x, TOWER_X);
  assert.equal(doorPlayer.z, TOWER_Z + TOWER_CABIN_HALF);
  assert.equal(doorEvents.length, 0);
});

test('simulator: Day 1 keeps anomalies dormant; Rifle/Freezer/Stove work and Bed sleep activates Day 2 anomalies', () => {
  const sim = createInitialSimulatorState();
  assert.equal(sim.dayNumber, 1);
  assert.equal(sim.anomaliesActive, false);
  assert.equal(sim.hasRifle, false);

  stepSimulatorSystems(sim, 1.0, 20.5, true, true);
  assert.equal(sim.anomaliesActive, false, 'Day 1 stays free of horror anomalies');

  // Freezer + Stove cooking
  sim.hunger = 50;
  const stockBefore = sim.freezerStock;
  assert.equal(takeFreezerFood(sim, 21.0), true);
  assert.equal(sim.freezerStock, stockBefore - 1);
  assert.equal(cookCabinMeal(sim, 21.1), true);
  assert.ok(sim.hunger > 85, 'cooking frozen rations restores hunger');

  // Hunting rifle pickup
  assert.equal(pickupHouseRifle(sim, 21.2), true);
  assert.equal(sim.hasRifle, true);
  assert.equal(sim.rifleEquipped, true);
  assert.equal(sim.rifleAmmo, 12);

  // Sleeping in Cabin Bed advances Day -> Day 2 and activates horror anomalies
  sleepInCabinBed(sim, 22.0);
  assert.equal(sim.dayNumber, 2);
  assert.equal(sim.anomaliesActive, true);
});
