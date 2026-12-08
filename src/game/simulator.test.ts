import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceNightCycle,
  checkHiddenLocationDiscovery,
  clampMapCoordinate,
  createInitialSimulatorState,
  refuelGenerator,
  stepSimulatorSystems,
  stockCabinFirewood,
} from './simulator';
import { LANDMARKS, WORLD_RADIUS } from './worldMath';

test('simulator: generator drains over time and shuts off cleanly at zero fuel', () => {
  const sim = createInitialSimulatorState();
  sim.generatorFuel = 0.5;
  const res = stepSimulatorSystems(sim, 3.0, 22.0, false, true);
  assert.equal(sim.generatorFuel, 0);
  assert.equal(sim.generatorRunning, false);
  assert.equal(res.fuelDepletedNow, true);
  assert.equal(sim.radioMessages[0].urgent, true);
});

test('simulator: refueling with jerrycan restores generator power and clamps to 100', () => {
  const sim = createInitialSimulatorState();
  sim.generatorFuel = 10;
  sim.generatorRunning = false;
  sim.fuelCansCarried = 1;

  assert.equal(refuelGenerator(sim, 14.2), true);
  assert.equal(sim.fuelCansCarried, 0);
  assert.equal(sim.generatorRunning, true);
  assert.equal(sim.generatorFuel, 55);
  assert.equal(refuelGenerator(sim, 14.3), false);
});

test('simulator: stocking firewood increases tower wood stock and cabin warmth', () => {
  const sim = createInitialSimulatorState();
  sim.woodCarried = 2;
  sim.cabinWarmth = 50;
  assert.equal(stockCabinFirewood(sim, 20.5), true);
  assert.equal(sim.woodCarried, 0);
  assert.equal(sim.towerWoodStock, 4);
  assert.equal(sim.cabinWarmth, 86);
});

test('simulator: discovering hidden cave charts it and emits radio message', () => {
  const sim = createInitialSimulatorState();
  const cave = LANDMARKS.find((l) => l.id === 'hidden-bear-cave');
  assert.ok(cave, 'hidden-bear-cave landmark must exist');
  const discovered = checkHiddenLocationDiscovery(sim, cave.x + 5, cave.z - 4, LANDMARKS, 11.0);
  assert.equal(discovered?.id, 'hidden-bear-cave');
  assert.ok(sim.discoveredLocations.includes('hidden-bear-cave'));
  // Second check does not re-trigger
  assert.equal(checkHiddenLocationDiscovery(sim, cave.x, cave.z, LANDMARKS, 11.1), null);
});

test('simulator: night cycle rotates across all 4 distinct night modes and clamps map coordinates', () => {
  const sim = createInitialSimulatorState();
  const n2 = advanceNightCycle(sim, 18.0);
  const n3 = advanceNightCycle(sim, 18.0);
  const n4 = advanceNightCycle(sim, 18.0);
  assert.notEqual(n2, n3);
  assert.notEqual(n3, n4);
  assert.equal(clampMapCoordinate(999, WORLD_RADIUS), WORLD_RADIUS - 8);
  assert.equal(clampMapCoordinate(-999, WORLD_RADIUS), -WORLD_RADIUS + 8);
});
