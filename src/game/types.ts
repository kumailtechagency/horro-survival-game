export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type BiomeId = 'redwood' | 'alpine' | 'autumn' | 'tropical';

export type SurfaceType = 'grass' | 'snow' | 'autumn' | 'sand' | 'trail' | 'water' | 'mud' | 'wood';

export type WeatherMode = 'clear' | 'mist' | 'snow' | 'rain';

export type TimePreset = 'dawn' | 'noon' | 'sunset' | 'night';

export type NightType = 'clear_moon' | 'dense_fog' | 'storm_gale' | 'predator_blood';

export type QualityMode = 'performance' | 'balanced' | 'ultra';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export type RoverCameraMode = 'chase' | 'cockpit' | 'hood';

export interface GraphicsSettings {
  preset: GraphicsPreset;
  renderScale: number; // 0.5 .. 1.25
  shadows: 'off' | 'low' | 'high';
  grassDensity: 'off' | 'low' | 'medium' | 'high';
  viewDistance: 'short' | 'medium' | 'far';
  cameraMotion: 'subtle' | 'standard' | 'dynamic';
}

export type PropKind = 'crate' | 'barrel' | 'boulder' | 'orb';

export type AnimalSpecies = 'stag' | 'wolf' | 'bear' | 'fox' | 'eagle' | 'stalker' | 'mimic';

export interface BiomeWeights {
  redwood: number;
  alpine: number;
  autumn: number;
  tropical: number;
}

export interface LandmarkDef {
  id: string;
  name: string;
  biome: BiomeId;
  x: number;
  z: number;
  description: string;
  isBeacon?: boolean;
  isHidden?: boolean;
  category?: 'outpost' | 'beacon' | 'cave' | 'building' | 'harbor';
}

export interface SecurityCameraDef {
  id: string;
  code: string;
  name: string;
  biome: BiomeId;
  x: number;
  yOffset: number;
  z: number;
  baseYaw: number;
  pitch: number;
}

export interface RadioMessage {
  id: string;
  sender: string;
  title: string;
  body: string;
  timestamp: string;
  urgent?: boolean;
}

export interface AnimalRecord {
  id: string;
  species: AnimalSpecies;
  label: string;
  biome: BiomeId;
  healthStatus: 'Healthy' | 'Cautious' | 'Nocturnal Alert' | 'ANOMALY';
  inspected: boolean;
  x: number;
  z: number;
}

export interface StaticCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
  baseY: number;
  height: number;
}

export interface DynamicBody {
  id: string;
  kind: PropKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  avx: number;
  avy: number;
  avz: number;
  radius: number;
  mass: number;
  restitution: number;
  buoyancy: number;
  isHeld: boolean;
  hitFlash: number;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  eyeHeight: number;
  grounded: boolean;
  inWater: boolean;
  crouching: boolean;
  sprinting: boolean;
  stamina: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  walkDistance: number;
  landingImpact: number;
  surface: SurfaceType;
  heldBodyId: string | null;
  drivingRover: boolean;
  inTowerCabin?: boolean;
}

export interface RoverState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  steerAngle: number;
  wheelSpin: number;
  grounded: boolean;
  headlightsOn: boolean;
  suspOffset: number;
  suspVel: number;
  bodyPitch: number;
  bodyRoll: number;
}

export interface PhysicsConfig {
  gravityScale: number;
  bounciness: number;
  timeScale: number;
}

export interface AtmosphereConfig {
  timeOfDay: number; // 0..24 hours
  weather: WeatherMode;
  preset: TimePreset;
  autoDayNight: boolean;
  daySpeed: number; // game-hours per real minute
  windStrength: number; // 0..2.2
  nightType: NightType;
}

export interface PlayerInputState {
  forward: number; // -1..1
  right: number; // -1..1
  sprint: boolean;
  crouch: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
}

export interface PhysicsEvent {
  type: 'jump' | 'land' | 'splash' | 'impact' | 'throw' | 'blast' | 'footstep' | 'bump';
  intensity: number;
  x: number;
  y: number;
  z: number;
  nx?: number;
  nz?: number;
  surface?: SurfaceType;
}

export interface BeaconState {
  id: string;
  name: string;
  biome: BiomeId;
  x: number;
  z: number;
  scanned: boolean;
}

export interface SimulatorState {
  dayNumber: number;
  generatorFuel: number; // 0..100
  generatorRunning: boolean;
  fuelCansCarried: number;
  woodCarried: number;
  towerWoodStock: number;
  cabinWarmth: number; // 0..100
  hunger: number; // 0..100
  rawFoodCarried: number;
  freezerStock: number;
  hasRifle: boolean;
  rifleEquipped: boolean;
  rifleAmmo: number;
  binocularsActive: boolean;
  binocularsZoom: number;
  roverCameraMode: RoverCameraMode;
  anomaliesActive: boolean;
  flashlightOn: boolean;
  nightType: NightType;
  discoveredLocations: string[];
  inspectedAnimalIds: string[];
  radioMessages: RadioMessage[];
  activeRadioBanner: RadioMessage | null;
  bannerTimer: number;
  activeCameraId: string | null;
  cameraPanOffset: number;
  cameraNightVision: boolean;
  objectiveText: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  biome: BiomeId;
  biomeLabel: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speedKmh: number;
  stamina: number;
  inWater: boolean;
  drivingRover: boolean;
  inTowerCabin: boolean;
  heldPropLabel: string | null;
  contextPrompt: string | null;
  beacons: BeaconState[];
  scannedCount: number;
  propCount: number;
  distanceTraveled: number;
  elapsedSeconds: number;
  interactionsCount: number;
  roverX: number;
  roverZ: number;
  roverYaw: number;
  waypoint: { x: number; z: number; name: string } | null;
  pointerLocked: boolean;
  laptopOpen: boolean;
  timeOfDay: number;
  windStrength: number;
  nightType: NightType;
  dayNumber: number;
  generatorFuel: number;
  generatorRunning: boolean;
  fuelCansCarried: number;
  woodCarried: number;
  towerWoodStock: number;
  cabinWarmth: number;
  hunger: number;
  rawFoodCarried: number;
  freezerStock: number;
  hasRifle: boolean;
  rifleEquipped: boolean;
  rifleAmmo: number;
  binocularsActive: boolean;
  binocularsZoom: number;
  roverCameraMode: RoverCameraMode;
  anomaliesActive: boolean;
  flashlightOn: boolean;
  discoveredLocations: string[];
  animals: AnimalRecord[];
  inspectedCount: number;
  radioMessages: RadioMessage[];
  activeRadioBanner: RadioMessage | null;
  activeCameraId: string | null;
  cameraNightVision: boolean;
  objectiveText: string;
  qualityMode: QualityMode;
  graphics: GraphicsSettings;
  fps: number;
}
