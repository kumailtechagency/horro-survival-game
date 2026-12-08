import {
  AnimalSpecies,
  LandmarkDef,
  NightType,
  RadioMessage,
  SimulatorState,
} from './types';

export const NIGHT_TYPE_LABELS: Record<NightType, string> = {
  clear_moon: 'Eerie Moonlit Mist',
  dense_fog: 'Blackout Forest Fog',
  storm_gale: 'Thunderstorm Gale',
  predator_blood: 'Anomaly Blood Night',
};

export const NIGHT_TYPE_ORDER: NightType[] = [
  'clear_moon',
  'dense_fog',
  'storm_gale',
  'predator_blood',
];

export const SPECIES_LABELS: Record<AnimalSpecies, string> = {
  stag: 'Shadow Stag',
  wolf: 'Dire Timber Wolf',
  bear: 'Mossback Grizzly',
  fox: 'Red Forest Fox',
  eagle: 'Blackwood Eagle',
  stalker: 'Antlered Forest Stalker',
  mimic: 'Hollow Forest Mimic',
};

export function formatGameClock(hours: number): string {
  const h = Math.floor(((hours % 24) + 24) % 24);
  const m = Math.floor((((hours % 24) + 24) % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function createInitialSimulatorState(): SimulatorState {
  const arrivalDispatch: RadioMessage = {
    id: 'msg-arrival',
    sender: 'FOREST WATCH HQ',
    title: 'Day 1 — Drive Across the Bridge to Your Tower-House',
    body: 'Night settles over the dark woods. Get in your 4x4 Rover [V], cross the Wooden River Bridge ahead, climb the stairs up to your elevated Tower-House, grab the Hunting Rifle off the wall, and survive.',
    timestamp: '20:06',
  };

  return {
    dayNumber: 1,
    generatorFuel: 68,
    generatorRunning: true,
    fuelCansCarried: 1,
    woodCarried: 0,
    towerWoodStock: 3,
    cabinWarmth: 88,
    hunger: 92,
    rawFoodCarried: 0,
    freezerStock: 6,
    hasRifle: false,
    rifleEquipped: false,
    rifleAmmo: 0,
    binocularsActive: false,
    binocularsZoom: 2,
    roverCameraMode: 'chase',
    anomaliesActive: false, // Day 1 starts eerie without horror monsters; sleeping triggers Day 2+ anomalies!
    flashlightOn: true,
    nightType: 'clear_moon',
    discoveredLocations: ['arrival-harbor', 'central-outpost'],
    inspectedAnimalIds: [],
    radioMessages: [arrivalDispatch],
    activeRadioBanner: arrivalDispatch,
    bannerTimer: 12,
    activeCameraId: null,
    cameraPanOffset: 0,
    cameraNightVision: false,
    objectiveText: 'Drive 4x4 Rover [V] across River Bridge & climb up into Forest Tower-House',
  };
}

export function pushRadioMessage(
  sim: SimulatorState,
  sender: string,
  title: string,
  body: string,
  timeOfDay: number,
  urgent = false,
): RadioMessage {
  const msg: RadioMessage = {
    id: `msg-${Date.now()}-${sim.radioMessages.length}`,
    sender,
    title,
    body,
    timestamp: formatGameClock(timeOfDay),
    urgent,
  };
  sim.radioMessages = [msg, ...sim.radioMessages].slice(0, 18);
  sim.activeRadioBanner = msg;
  sim.bannerTimer = urgent ? 10 : 7.5;
  return msg;
}

export function stepSimulatorSystems(
  sim: SimulatorState,
  dt: number,
  timeOfDay: number,
  inTowerCabin: boolean,
  isNight: boolean,
): { fuelDepletedNow: boolean; nightChanged: boolean } {
  let fuelDepletedNow = false;

  if (sim.bannerTimer > 0) {
    sim.bannerTimer = Math.max(0, sim.bannerTimer - dt);
    if (sim.bannerTimer === 0) {
      sim.activeRadioBanner = null;
    }
  }

  // Gentle realistic survival hunger drain
  sim.hunger = Math.max(0, sim.hunger - dt * 0.24);

  // Generator fuel consumption
  if (sim.generatorRunning && sim.generatorFuel > 0) {
    const baseDrain = isNight ? 0.36 : 0.2;
    const camBonus = sim.activeCameraId ? 0.14 : 0;
    sim.generatorFuel = Math.max(0, sim.generatorFuel - (baseDrain + camBonus) * dt);
    if (sim.generatorFuel <= 0.01) {
      sim.generatorFuel = 0;
      sim.generatorRunning = false;
      fuelDepletedNow = true;
      pushRadioMessage(
        sim,
        'TOWER SYSTEM',
        'Generator Out of Fuel!',
        'Tower lighting and CCTV cameras went dark. Refuel the diesel generator underneath the Tower-House stilts.',
        timeOfDay,
        true,
      );
    }
  }

  // Cabin fireplace warmth
  if (sim.towerWoodStock > 0 && isNight) {
    sim.cabinWarmth = Math.min(100, sim.cabinWarmth + dt * (inTowerCabin ? 1.8 : 0.4));
  } else if (isNight) {
    const coldRate = sim.nightType === 'storm_gale' ? 0.55 : 0.32;
    sim.cabinWarmth = Math.max(15, sim.cabinWarmth - coldRate * dt);
  } else {
    sim.cabinWarmth = Math.min(100, sim.cabinWarmth + dt * 0.5);
  }

  // Day 2+ activates abnormal forest horror entities!
  sim.anomaliesActive = sim.dayNumber >= 2;

  // Dynamic objective guidance
  if (sim.generatorFuel < 22) {
    sim.objectiveText = 'Urgent: Collect Fuel Can & Refuel Tower-House Generator';
  } else if (!sim.hasRifle) {
    sim.objectiveText = 'Cross River Bridge, climb Tower-House stairs & take Hunting Rifle from wall';
  } else if (sim.hunger < 40) {
    sim.objectiveText = 'Hungry: Grab food from Cabin Freezer & cook on the Cast-Iron Stove [E]';
  } else if (!sim.anomaliesActive) {
    sim.objectiveText = `Day ${sim.dayNumber}: Inspect Wildlife, check Binoculars [B], or Sleep in Bed to advance Day`;
  } else {
    sim.objectiveText = `Day ${sim.dayNumber} (Anomalies Active): Patrol with Rifle [G] & Binoculars [B]`;
  }

  return { fuelDepletedNow, nightChanged: false };
}

export function refuelGenerator(sim: SimulatorState, timeOfDay: number): boolean {
  if (sim.fuelCansCarried <= 0) return false;
  sim.fuelCansCarried -= 1;
  sim.generatorFuel = Math.min(100, sim.generatorFuel + 45);
  sim.generatorRunning = true;
  pushRadioMessage(
    sim,
    'TOWER GENERATOR',
    'Generator Refueled',
    `Diesel tank now at ${Math.round(sim.generatorFuel)}%. Cabin lights and park security cameras are powered.`,
    timeOfDay,
  );
  return true;
}

export function stockCabinFirewood(sim: SimulatorState, timeOfDay: number): boolean {
  if (sim.woodCarried <= 0) return false;
  const added = sim.woodCarried;
  sim.towerWoodStock += added;
  sim.woodCarried = 0;
  sim.cabinWarmth = Math.min(100, sim.cabinWarmth + added * 18);
  pushRadioMessage(
    sim,
    'TOWER-HOUSE HEARTH',
    'Firewood Added to Chimney Fireplace',
    `Stoked ${added} bundle${added > 1 ? 's' : ''} of dry timber. Cabin warmth at ${Math.round(sim.cabinWarmth)}%.`,
    timeOfDay,
  );
  return true;
}

export function takeFreezerFood(sim: SimulatorState, timeOfDay: number): boolean {
  if (sim.freezerStock <= 0) {
    pushRadioMessage(
      sim,
      'CABIN FREEZER',
      'Chest Freezer Empty',
      'No frozen rations left inside the chest freezer.',
      timeOfDay,
    );
    return false;
  }
  sim.freezerStock -= 1;
  sim.rawFoodCarried += 1;
  pushRadioMessage(
    sim,
    'CABIN FREEZER',
    'Chilled Rations Taken',
    `Took venison rations from freezer (${sim.freezerStock} remaining). Cook on the Cast-Iron Stove [E].`,
    timeOfDay,
  );
  return true;
}

export function cookCabinMeal(sim: SimulatorState, timeOfDay: number): boolean {
  if (sim.rawFoodCarried <= 0) return false;
  sim.rawFoodCarried -= 1;
  sim.hunger = Math.min(100, sim.hunger + 42);
  sim.cabinWarmth = Math.min(100, sim.cabinWarmth + 8);
  pushRadioMessage(
    sim,
    'CAST-IRON STOVE',
    'Hot Cabin Meal Cooked',
    `Sizzling venison stew restored Hunger to ${Math.round(sim.hunger)}%.`,
    timeOfDay,
  );
  return true;
}

export function pickupHouseRifle(sim: SimulatorState, timeOfDay: number): boolean {
  if (sim.hasRifle) return false;
  sim.hasRifle = true;
  sim.rifleEquipped = true;
  sim.rifleAmmo = 12;
  sim.binocularsActive = false;
  pushRadioMessage(
    sim,
    'CABIN ARMORY',
    'Bolt-Action Hunting Rifle Acquired',
    'Equipped scoped hunting rifle (12 rounds). Press [G] to holster/draw and Left Click / [F] to fire.',
    timeOfDay,
  );
  return true;
}

export function sleepInCabinBed(sim: SimulatorState, timeOfDay: number): NightType {
  sim.dayNumber += 1;
  sim.anomaliesActive = sim.dayNumber >= 2;
  const nextIdx = (sim.dayNumber - 1) % NIGHT_TYPE_ORDER.length;
  sim.nightType = NIGHT_TYPE_ORDER[nextIdx];
  sim.cabinWarmth = Math.max(sim.cabinWarmth, 78);
  if (sim.hasRifle) {
    sim.rifleAmmo = Math.max(sim.rifleAmmo, 12);
  }
  const label = NIGHT_TYPE_LABELS[sim.nightType];
  pushRadioMessage(
    sim,
    'NEW NIGHT',
    sim.anomaliesActive
      ? `Day ${sim.dayNumber}: ${label} — Something Stirred in the Woods`
      : `Day ${sim.dayNumber}: ${label}`,
    sim.anomaliesActive
      ? 'Strange footsteps echo below the Tower-House. Abnormal forest entities now prowl the fog! Keep your Hunting Rifle [G] and Binoculars [B] ready.'
      : 'Rested in your cabin bunk. Generator and forest patrols remain steady.',
    timeOfDay,
    sim.anomaliesActive,
  );
  return sim.nightType;
}

export function checkHiddenLocationDiscovery(
  sim: SimulatorState,
  x: number,
  z: number,
  landmarks: LandmarkDef[],
  timeOfDay: number,
): LandmarkDef | null {
  for (const lm of landmarks) {
    if (!lm.isHidden) continue;
    if (sim.discoveredLocations.includes(lm.id)) continue;
    if (Math.hypot(lm.x - x, lm.z - z) < 28) {
      sim.discoveredLocations = [...sim.discoveredLocations, lm.id];
      pushRadioMessage(
        sim,
        'FIELD GPS',
        `Hidden Site Discovered: ${lm.name}`,
        `${lm.description} Location permanently charted on your Field Laptop map.`,
        timeOfDay,
      );
      return lm;
    }
  }
  return null;
}

export function advanceNightCycle(sim: SimulatorState, timeOfDay: number): NightType {
  sim.dayNumber += 1;
  sim.anomaliesActive = sim.dayNumber >= 2;
  const nextIdx = (sim.dayNumber - 1) % NIGHT_TYPE_ORDER.length;
  sim.nightType = NIGHT_TYPE_ORDER[nextIdx];
  const label = NIGHT_TYPE_LABELS[sim.nightType];
  const advice = sim.anomaliesActive
    ? 'Warning: Abnormal entities are roaming outside in the dark mist tonight. Keep your Rifle [G] loaded and watch the perimeter.'
    : 'Thick fog settling across the dark forest canopy.';

  pushRadioMessage(
    sim,
    'FOREST WATCH RADIO',
    `Day ${sim.dayNumber} Forecast: ${label}`,
    advice,
    timeOfDay,
    sim.anomaliesActive || sim.nightType === 'predator_blood' || sim.nightType === 'storm_gale',
  );
  return sim.nightType;
}

export function clampMapCoordinate(value: number, worldRadius: number): number {
  return Math.max(-worldRadius + 8, Math.min(worldRadius - 8, Math.round(value)));
}
