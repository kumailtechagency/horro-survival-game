import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { EnvironmentRig, buildWorldEnvironment } from './environment';
import {
  BeaconVisualRig,
  LaptopViewmodelRig,
  RoverVisualRig,
  buildAlpineStation,
  buildAutumnCanyonArch,
  buildDynamicPropMesh,
  buildFirewoodBundle,
  buildFuelCan,
  buildHiddenForestryCabin,
  buildHydroPumpHouse,
  buildLaptopViewmodel,
  buildRangerRover,
  buildSecurityCameraPole,
  buildSunkenWatchpost,
  buildTelemetryBeacon,
  buildTropicalPier,
  buildWelcomeBoard,
  buildWhisperingBearCave,
} from './models';
import {
  RifleViewmodelRig,
  TowerHouseBuild,
  buildForestTowerHouse,
  buildHuntingRifleViewmodel,
  buildTimberRiverBridge,
} from './towerHouse';
import {
  applyKineticBlast,
  createDynamicBody,
  createInitialPlayer,
  createInitialRover,
  stepDynamicBodies,
  stepPlayerPhysics,
  stepRoverPhysics,
} from './physics';
import {
  NIGHT_TYPE_LABELS,
  SPECIES_LABELS,
  advanceNightCycle,
  checkHiddenLocationDiscovery,
  cookCabinMeal,
  createInitialSimulatorState,
  pickupHouseRifle,
  pushRadioMessage,
  refuelGenerator,
  sleepInCabinBed,
  stepSimulatorSystems,
  stockCabinFirewood,
  takeFreezerFood,
} from './simulator';
import { ProceduralTextures, createProceduralTextures } from './textures';
import {
  AtmosphereConfig,
  BeaconState,
  DynamicBody,
  GamePhase,
  GraphicsPreset,
  GraphicsSettings,
  HudSnapshot,
  PhysicsConfig,
  PlayerInputState,
  PlayerState,
  PropKind,
  QualityMode,
  RoverCameraMode,
  RoverState,
  SimulatorState,
  StaticCollider,
} from './types';
import { WildlifeManager } from './wildlife';
import {
  BIOME_LABELS,
  LANDMARKS,
  SECURITY_CAMERAS,
  TOWER_X,
  TOWER_Z,
  WATER_LEVEL,
  dominantBiomeAt,
  groundHeightAt,
  supportHeightAt,
} from './worldMath';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface PickupItem {
  id: string;
  kind: 'fuel' | 'wood';
  x: number;
  y: number;
  z: number;
  collected: boolean;
  group: THREE.Group;
}

const MAX_BURST_PARTICLES = 110;
const AMBIENT_PARTICLE_COUNT = 80;

export const GRAPHICS_PRESET_CONFIGS: Record<GraphicsPreset, GraphicsSettings> = {
  low: {
    preset: 'low',
    renderScale: 0.7,
    shadows: 'off',
    grassDensity: 'low',
    viewDistance: 'short',
    cameraMotion: 'standard',
  },
  medium: {
    preset: 'medium',
    renderScale: 0.85,
    shadows: 'off',
    grassDensity: 'medium',
    viewDistance: 'medium',
    cameraMotion: 'standard',
  },
  high: {
    preset: 'high',
    renderScale: 1.0,
    shadows: 'low',
    grassDensity: 'high',
    viewDistance: 'far',
    cameraMotion: 'standard',
  },
  ultra: {
    preset: 'ultra',
    renderScale: 1.25,
    shadows: 'high',
    grassDensity: 'high',
    viewDistance: 'far',
    cameraMotion: 'standard',
  },
};

export class WorldEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private isTouchDevice: boolean;
  private qualityMode: QualityMode;
  private graphics: GraphicsSettings;
  private envMapTexture: THREE.Texture | null = null;
  private textures: ProceduralTextures;
  private env: EnvironmentRig;
  private wildlife: WildlifeManager;
  private sound: SoundEngine;

  // Game & Simulator State
  private phase: GamePhase = 'title';
  private laptopOpen = false;
  private pointerLocked = false;
  private player: PlayerState;
  private rover: RoverState;
  private sim: SimulatorState;
  private colliders: StaticCollider[] = [];
  private bodies: DynamicBody[] = [];
  private bodyMeshes = new Map<string, { group: THREE.Group; flashMat: THREE.MeshStandardMaterial; shadow: THREE.Mesh }>();
  private beacons: BeaconState[] = [];
  private beaconRigs = new Map<string, BeaconVisualRig>();
  private pickups: PickupItem[] = [];
  private physicsConfig: PhysicsConfig = { gravityScale: 1, bounciness: 1, timeScale: 1 };
  private atmosphere: AtmosphereConfig = {
    timeOfDay: 20.1, // Mostly dark, eerie twilight/night forest horror atmosphere by default!
    weather: 'mist',
    preset: 'night',
    autoDayNight: true,
    daySpeed: 1.15,
    windStrength: 1.15,
    nightType: 'clear_moon',
  };
  private waypoint: { x: number; z: number; name: string } | null = null;
  private lastTimeOfDay = 20.1;

  // Visual rigs & animated landmarks
  private roverRig: RoverVisualRig;
  private laptopRig: LaptopViewmodelRig;
  private rifleRig: RifleViewmodelRig;
  private towerBuild: TowerHouseBuild | null = null;
  private towerBaseY = 4.8;
  private alpineTurbine: THREE.Group | null = null;
  private tropicalBoat: THREE.Group | null = null;
  private cabinLight: THREE.PointLight | null = null;
  private flashlightSpot: THREE.SpotLight | null = null;
  private flashlightCone: THREE.Mesh;
  private waypointBeam: THREE.Group;
  private towerDeckY = 18.3;
  private laptopRaise = 0;
  private rifleRecoil = 0;
  private muzzleFlashTimer = 0;
  private rifleCooldown = 0;
  private doorKnockTimer = 28;

  // Pooled particles (zero GC in loop)
  private burstMesh: THREE.InstancedMesh;
  private burstPool: ParticleSlot[] = [];
  private burstCursor = 0;
  private ambientMesh: THREE.InstancedMesh;
  private ambientPositions: Float32Array;
  private ambientSpeeds: Float32Array;

  // Juice, timing & FPS metrics
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private atmoThrottleTimer = 0;
  private hitstopTimer = 0;
  private shakeTrauma = 0;
  // First-person & vehicle procedural camera animation springs (walk, jump, land, bump)
  private camJumpKick = 0;
  private camJumpFovBoost = 0;
  private camLandDip = 0;
  private camLandPitch = 0;
  private camLandRoll = 0;
  private camBumpPitch = 0;
  private camBumpRoll = 0;
  private camBumpX = 0;
  private camBumpZ = 0;
  private camStrafeRoll = 0;
  private bumpCooldown = 0;
  private distanceTraveled = 0;
  private elapsedPlaySeconds = 0;
  private interactionsCount = 0;
  private nextPropSeq = 1;
  private hasTriggeredVictory = false;
  private fpsAccumFrames = 0;
  private fpsAccumTime = 0;
  private currentFps = 60;

  // Unified Input Hub (Keyboard + Mouse + Android Touch Controls)
  private heldKeys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private justReleasedKeys = new Set<string>();
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchMoveForward = 0;
  private touchMoveRight = 0;
  private touchSprint = false;
  private touchJumpQueued = false;

  // Scratch objects (zero allocations per frame)
  private readonly _dummy = new THREE.Object3D();
  private readonly _vecA = new THREE.Vector3();
  private readonly _vecB = new THREE.Vector3();
  private readonly _color = new THREE.Color();
  private readonly _euler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void, autostart = false) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.sound = new SoundEngine();

    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 768);

    // Detect Software WebGL from GPU renderer string (never UA)
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const defaultPreset: GraphicsPreset = this.isSoftwareGl || this.isTouchDevice ? 'low' : 'medium';
    this.graphics = { ...GRAPHICS_PRESET_CONFIGS[defaultPreset] };
    this.qualityMode = defaultPreset === 'low' ? 'performance' : 'balanced';

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isTouchDevice,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, this.graphics.renderScale),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.graphics.shadows !== 'off';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Calibrated Studio IBL environment map (only shades PBR props like Rover/Tower — zero cost on Lambert terrain/trees)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMapTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMapTexture;
    this.scene.environmentIntensity = 0.52;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    const startFar =
      this.graphics.viewDistance === 'short' ? 360 : this.graphics.viewDistance === 'medium' ? 720 : 1500;
    this.camera = new THREE.PerspectiveCamera(70, aspect, 0.08, startFar);
    this.scene.add(this.camera);

    // Procedural PBR + photographic tile textures
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Build optimized 4-biome terrain, water, camera-wrapping grass, forests, sky & lighting
    this.env = buildWorldEnvironment(this.scene, this.textures, this.isSoftwareGl);
    this.env.applyGraphics(this.graphics);
    this.colliders = [...this.env.colliders];

    // Build landmarks, hidden cave/buildings, generator, CCTV masts & beacons
    this.buildLandmarksAndStructures();

    // Spawn articulated Park Wildlife (stags, wolves, bears, foxes, soaring eagles)
    this.wildlife = new WildlifeManager(this.scene, this.isSoftwareGl);

    // Build collectible Fuel Cans & Firewood Bundles
    this.buildCollectiblePickups();

    // Initialize player, rover, and simulator state at the Dark Forest Bridge Road Approach!
    this.player = createInitialPlayer();
    this.rover = createInitialRover();
    this.sim = createInitialSimulatorState();
    this.spawnAtBridgeRoad();

    this.roverRig = buildRangerRover(this.textures, this.isSoftwareGl);
    this.scene.add(this.roverRig.group);

    // Attach 3D Rugged Field Laptop viewmodel & First-Person Hunting Rifle viewmodel to camera
    this.laptopRig = buildLaptopViewmodel(this.textures);
    this.laptopRig.group.position.set(0, -0.62, -0.45);
    this.laptopRig.group.visible = false;
    this.camera.add(this.laptopRig.group);

    this.rifleRig = buildHuntingRifleViewmodel();
    this.camera.add(this.rifleRig.group);

    // Attach working 3D Flashlight (SpotLight on hardware GPUs + volumetric beam cone on all GPUs)
    const coneGeo = new THREE.ConeGeometry(2.1, 16, 12, 1, true);
    coneGeo.translate(0, -8, 0);
    coneGeo.rotateX(Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfff3cf,
      transparent: true,
      opacity: 0.085,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.flashlightCone = new THREE.Mesh(coneGeo, coneMat);
    this.flashlightCone.position.set(0.24, -0.18, -0.4);
    this.flashlightCone.visible = false;
    this.camera.add(this.flashlightCone);

    if (!this.isSoftwareGl) {
      const spot = new THREE.SpotLight(0xfff4d6, 0, 62, Math.PI * 0.24, 0.58, 1.35);
      spot.position.set(0.22, -0.14, -0.2);
      const target = new THREE.Object3D();
      target.position.set(0, -0.25, -14);
      this.camera.add(target);
      spot.target = target;
      this.camera.add(spot);
      this.flashlightSpot = spot;
    }

    // Custom GPS Map Pin 3D Sky Beacon
    this.waypointBeam = new THREE.Group();
    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.55, 62, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf5b841,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beamMesh.position.y = 31;
    this.waypointBeam.add(beamMesh);
    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.85, 20),
      new THREE.MeshBasicMaterial({
        color: 0xf5b841,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.2;
    this.waypointBeam.add(ringMesh);
    this.waypointBeam.visible = false;
    this.scene.add(this.waypointBeam);

    // Initial scattered physics props near Harbor, Tower & biomes
    this.spawnInitialProps();

    // Setup lightweight pooled particle systems
    const burstGeo = new THREE.DodecahedronGeometry(0.11, 0);
    const burstMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.burstMesh = new THREE.InstancedMesh(burstGeo, burstMat, MAX_BURST_PARTICLES);
    this.burstMesh.frustumCulled = false;
    this.scene.add(this.burstMesh);
    for (let i = 0; i < MAX_BURST_PARTICLES; i++) {
      this.burstPool.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      this._dummy.position.set(0, -100, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.burstMesh.setMatrixAt(i, this._dummy.matrix);
    }

    const ambGeo = new THREE.OctahedronGeometry(0.065, 0);
    const ambMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
    this.ambientMesh = new THREE.InstancedMesh(ambGeo, ambMat, AMBIENT_PARTICLE_COUNT);
    this.ambientMesh.frustumCulled = false;
    this.ambientPositions = new Float32Array(AMBIENT_PARTICLE_COUNT * 3);
    this.ambientSpeeds = new Float32Array(AMBIENT_PARTICLE_COUNT);
    for (let i = 0; i < AMBIENT_PARTICLE_COUNT; i++) {
      this.ambientPositions[i * 3] = (Math.random() - 0.5) * 40;
      this.ambientPositions[i * 3 + 1] = Math.random() * 14 + 1;
      this.ambientPositions[i * 3 + 2] = (Math.random() - 0.5) * 40;
      this.ambientSpeeds[i] = 0.55 + Math.random() * 1.1;
    }
    this.scene.add(this.ambientMesh);

    this.env.updateAtmosphere(this.atmosphere);
    this.syncRoverVisual(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();

    if (autostart) {
      this.startGame();
    } else {
      this.setBodyState('title');
      this.emitHud();
    }

    // Expose engine hook for deterministic testing & QA camera verification
    (window as unknown as { __VERDANT_ENGINE__?: WorldEngine }).__VERDANT_ENGINE__ = this;

    this.lastTimeMs = performance.now();
    this.tick();
  }

  private spawnAtBridgeRoad(): void {
    // Spawn on the dark green forest road just West of the Wooden Timber Bridge:
    // Directly facing the grounded 4x4 Rover, the lantern-lit Wooden River Bridge, and the Elevated Forest Tower-House rising above the treetops!
    const px = -76.8;
    const pz = 20.6;
    const py = supportHeightAt(px, pz, 20);
    this.player.x = px;
    this.player.y = py;
    this.player.z = pz;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.yaw = -Math.PI * 0.47;
    this.player.pitch = 0.03;
    this.player.drivingRover = false;
    this.player.inTowerCabin = false;
    this.player.heldBodyId = null;

    const rx = -74.5;
    const rz = 18.0;
    const ry = supportHeightAt(rx, rz, 20);
    this.rover.x = rx;
    this.rover.y = ry;
    this.rover.z = rz;
    this.rover.vx = 0;
    this.rover.vy = 0;
    this.rover.vz = 0;
    this.rover.speed = 0;
    this.rover.yaw = -Math.PI * 0.5; // Facing East across the Wooden Timber Bridge!
    this.rover.pitch = 0;
    this.rover.roll = 0;
    this.rover.headlightsOn = true;
    this.rover.suspOffset = 0;
    this.rover.suspVel = 0;
    this.rover.bodyPitch = 0;
    this.rover.bodyRoll = 0;
  }

  private buildLandmarksAndStructures(): void {
    // 1. LARGE SOLID ELEVATED FOREST TOWER-HOUSE in the center of the dark woods (0, -16), deck 13.5m high above treetops!
    const towerY = groundHeightAt(TOWER_X, TOWER_Z);
    this.towerBaseY = towerY;
    const towerBuild = buildForestTowerHouse(this.textures, this.isSoftwareGl);
    this.towerBuild = towerBuild;
    this.towerDeckY = towerY + towerBuild.deckY;
    towerBuild.group.position.set(TOWER_X, towerY, TOWER_Z);
    this.scene.add(towerBuild.group);
    this.cabinLight = towerBuild.cabinLight;

    // Ground-level timber stilt colliders (capped below deck so they never block walking on the elevated house deck!)
    for (let i = 0; i < towerBuild.stiltFootprints.length; i++) {
      const st = towerBuild.stiltFootprints[i];
      this.colliders.push({
        id: `tower-stilt-${i}`,
        x: TOWER_X + st.lx,
        z: TOWER_Z + st.lz,
        radius: st.radius,
        baseY: towerY - 1.0,
        height: 12.2,
      });
    }
    // Ground-level diesel generator collider tucked under SW stilt bay
    this.colliders.push({
      id: 'tower-generator',
      x: TOWER_X + towerBuild.generatorLocal.x,
      z: TOWER_Z + towerBuild.generatorLocal.z,
      radius: 1.15,
      baseY: towerY - 0.5,
      height: 2.0,
    });

    // 1b. HEAVY DRIVEABLE WOODEN TIMBER TRUSS BRIDGE spanning the flowing forest river at (-48, 18)!
    const riverBridge = buildTimberRiverBridge(this.textures);
    this.scene.add(riverBridge);

    // 3. Boat Arrival Harbor Pier, Moored Arrival Boat & Welcome Notice Board on dry beach rim
    const { group: pier, boat } = buildTropicalPier(this.textures);
    const pierY = groundHeightAt(81, 81);
    pier.position.set(81, Math.max(WATER_LEVEL, pierY) - 0.08, 81);
    pier.rotation.y = 0.62;
    this.scene.add(pier);
    this.tropicalBoat = boat;

    const welcomeBoard = buildWelcomeBoard(this.textures);
    const wbY = groundHeightAt(71.5, 67.2);
    welcomeBoard.position.set(71.5, wbY - 0.05, 67.2);
    welcomeBoard.rotation.y = 0.52;
    this.scene.add(welcomeBoard);
    this.colliders.push({
      id: 'welcome-board',
      x: 71.5,
      z: 67.2,
      radius: 1.5,
      baseY: wbY - 0.5,
      height: 3.4,
    });

    // 4. Alpine Weather Station (NW massive climbable summit peak)
    const { group: alpineStation, turbine } = buildAlpineStation(this.textures);
    const alpY = groundHeightAt(-395, -365);
    alpineStation.position.set(-395, alpY - 0.25, -365);
    alpineStation.rotation.y = 0.65;
    this.scene.add(alpineStation);
    this.alpineTurbine = turbine;
    this.colliders.push({
      id: 'alpine-station',
      x: -395,
      z: -365,
      radius: 4.1,
      baseY: alpY - 1,
      height: 7,
    });

    // 5. Autumn Canyon Stone Arch (NE valley highlands)
    const arch = buildAutumnCanyonArch(this.textures);
    const autY = groundHeightAt(410, -340);
    arch.position.set(410, autY - 0.25, -340);
    arch.rotation.y = -0.6;
    this.scene.add(arch);

    // 6. Four Explorable 3D Mountain & Forest Caves with Solid Left/Right/Back Rock-Wall Colliders (open walk-in entrance!)
    const caveSpecs: { id: string; x: number; z: number; yaw: number; scale: number }[] = [
      { id: 'hidden-bear-cave', x: -145, z: -82, yaw: 0.42, scale: 1.15 },
      { id: 'hidden-river-cavern', x: -245, z: -255, yaw: 0.78, scale: 1.25 },
      { id: 'hidden-amber-cave', x: 295, z: -215, yaw: -0.65, scale: 1.2 },
      { id: 'hidden-shadow-cave', x: -290, z: 225, yaw: 2.35, scale: 1.3 },
    ];
    for (const c of caveSpecs) {
      const cave = buildWhisperingBearCave(this.textures);
      const cy = groundHeightAt(c.x, c.z);
      cave.position.set(c.x, cy - 0.35, c.z);
      cave.rotation.y = c.yaw;
      cave.scale.setScalar(c.scale);
      this.scene.add(cave);

      // Solid rock-wall colliders along left, right, and rear walls — front mouth (+Z in local space) stays wide open!
      const cosY = Math.cos(c.yaw);
      const sinY = Math.sin(c.yaw);
      const wallPoints: [number, number, number][] = [
        [-4.9, 1.8, 1.55],
        [-5.1, -1.8, 1.65],
        [-4.2, -5.0, 1.75],
        [4.9, 1.8, 1.55],
        [5.1, -1.8, 1.65],
        [4.2, -5.0, 1.75],
        [0.0, -6.4, 2.2],
        [-2.4, -6.0, 1.8],
        [2.4, -6.0, 1.8],
      ];
      wallPoints.forEach(([lx, lz, r], idx) => {
        const sx = lx * c.scale;
        const sz = lz * c.scale;
        const wx = c.x + sx * cosY + sz * sinY;
        const wz = c.z - sx * sinY + sz * cosY;
        this.colliders.push({
          id: `${c.id}-wall-${idx}`,
          x: wx,
          z: wz,
          radius: r * c.scale,
          baseY: cy - 1.5,
          height: 8.5 * c.scale,
        });
      });
    }

    // 6b. 3 Hidden Wilderness Buildings
    const hiddenCabin = buildHiddenForestryCabin(this.textures);
    const hcY = groundHeightAt(-255, 88);
    hiddenCabin.position.set(-255, hcY - 0.25, 88);
    hiddenCabin.rotation.y = 0.85;
    this.scene.add(hiddenCabin);
    this.colliders.push({ id: 'hidden-cabin-col', x: -255, z: 88, radius: 4.2, baseY: hcY - 1, height: 6 });

    const pumpHouse = buildHydroPumpHouse(this.textures);
    const phY = groundHeightAt(112, 42);
    pumpHouse.position.set(112, phY - 0.2, 42);
    pumpHouse.rotation.y = -0.4;
    this.scene.add(pumpHouse);
    this.colliders.push({ id: 'pump-house-col', x: 112, z: 42, radius: 3.6, baseY: phY - 1, height: 4.5 });

    const ruins = buildSunkenWatchpost(this.textures);
    const ruY = groundHeightAt(245, -72);
    ruins.position.set(245, ruY - 0.25, -72);
    ruins.rotation.y = 0.25;
    this.scene.add(ruins);

    // 7. 5 Mounted Park Security CCTV Camera Masts
    for (const cam of SECURITY_CAMERAS) {
      const pole = buildSecurityCameraPole();
      const cy = groundHeightAt(cam.x, cam.z);
      pole.position.set(cam.x, cy - 0.1, cam.z);
      pole.rotation.y = cam.baseYaw;
      this.scene.add(pole);
    }

    // 8. Four Interactive Biome Telemetry Beacons
    this.beacons = LANDMARKS.filter((l) => l.isBeacon).map((l) => ({
      id: l.id,
      name: l.name,
      biome: l.biome,
      x: l.x,
      z: l.z,
      scanned: false,
    }));

    for (const b of this.beacons) {
      const rig = buildTelemetryBeacon(b.biome);
      const by = groundHeightAt(b.x, b.z);
      rig.group.position.set(b.x, by - 0.05, b.z);
      this.scene.add(rig.group);
      this.beaconRigs.set(b.id, rig);
      this.colliders.push({
        id: `beacon-col-${b.id}`,
        x: b.x,
        z: b.z,
        radius: 1.1,
        baseY: by - 1,
        height: 4,
      });
    }
  }

  private buildCollectiblePickups(): void {
    const fuelCoords: [number, number][] = [
      [72.6, 69.4], // Arrival Harbor welcome beach supply
      [-4.6, -14.0], // Lookout Tower yard reserve
      [-145.5, -83.5], // Inside Whispering Bear Cave!
      [-245.5, -256.5], // Inside Glacier River Grotto!
      [294.5, -216.0], // Inside Amber Crystal Cavern!
      [-250.5, 92.0], // Hidden Forestry Cabin porch
      [115.5, 45.0], // Old Hydro Pump House
      [242.5, -69.0], // Sunken Stone Watchpost
    ];

    fuelCoords.forEach(([x, z], idx) => {
      const group = buildFuelCan();
      const y = Math.max(groundHeightAt(x, z), WATER_LEVEL + 0.15);
      group.position.set(x, y, z);
      group.rotation.y = idx * 1.1;
      this.scene.add(group);
      this.pickups.push({
        id: `fuel-${idx + 1}`,
        kind: 'fuel',
        x,
        y,
        z,
        collected: false,
        group,
      });
    });

    const woodCoords: [number, number][] = [
      [8.2, -12.5],
      [-7.8, -11.5],
      [6.4, -22.0],
      [-12.5, -5.0],
      [16.0, -4.5],
      [64.0, 58.0], // Along trail from Boat Harbor
      [34.0, 38.0], // Mid-trail clearing
      [-68.0, 42.0], // Near West Mud Bog edge
      [-128.0, -68.0], // Near Bear Cave trail
      [196.0, -64.0], // Autumn valley trail
    ];

    woodCoords.forEach(([x, z], idx) => {
      const group = buildFirewoodBundle(this.textures);
      const y = Math.max(groundHeightAt(x, z), WATER_LEVEL + 0.1);
      group.position.set(x, y, z);
      group.rotation.y = idx * 0.85;
      this.scene.add(group);
      this.pickups.push({
        id: `wood-${idx + 1}`,
        kind: 'wood',
        x,
        y,
        z,
        collected: false,
        group,
      });
    });
  }

  private spawnInitialProps(): void {
    for (const [, m] of this.bodyMeshes) {
      this.scene.remove(m.group);
      this.scene.remove(m.shadow);
    }
    this.bodyMeshes.clear();
    this.bodies = [];

    const initialSpecs: [PropKind, number, number, number][] = [
      // Arrival Harbor dry beach dock crates
      ['crate', 76.2, 72.5, 0.05],
      ['barrel', 77.2, 71.2, 0.05],
      // Lookout Tower yard stacked crates
      ['crate', -6.8, -8.5, 0.05],
      ['crate', -5.7, -8.4, 0.05],
      ['crate', -6.2, -8.45, 1.15],
      ['barrel', -4.3, -9.2, 0.05],
      ['orb', -2.5, -6.2, 0.4],
      ['boulder', 6.5, -7.0, 0.1],
      // Buoyant props in Tropical Lagoon
      ['crate', 136, 132, 0.8],
      ['barrel', 140, 136, 0.8],
      // Biome outpost props
      ['crate', -128, -116, 0.2],
      ['boulder', 124, -108, 0.4],
      ['crate', -110, 100, 0.2],
    ];

    for (const [kind, x, z, drop] of initialSpecs) {
      this.addBodyToWorld(kind, x, z, drop);
    }
  }

  private addBodyToWorld(kind: PropKind, x: number, z: number, dropHeight = 0.6): DynamicBody {
    const id = `prop-${this.nextPropSeq++}`;
    const body = createDynamicBody(id, kind, x, z, dropHeight);
    this.bodies.push(body);

    const { group, flashMat } = buildDynamicPropMesh(kind, this.textures);
    group.position.set(body.x, body.y, body.z);
    this.scene.add(group);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(body.radius * 1.45, 12),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadowMap,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    this.scene.add(shadow);

    this.bodyMeshes.set(id, { group, flashMat, shadow });
    return body;
  }

  private setBodyState(phase: GamePhase): void {
    this.phase = phase;
    document.body.dataset.state = phase;
    if (phase !== 'playing') {
      this.heldKeys.clear();
      this.justPressedKeys.clear();
      this.justReleasedKeys.clear();
      this.draggingLook = false;
      this.touchMoveForward = 0;
      this.touchMoveRight = 0;
      this.sound.stopEngine();
      this.sound.stopWind();
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }

  // ---- Public API for React UI, Field Laptop, CCTV & Android Touch Controls ----

  public startGame(): void {
    this.sound.unlock();
    this.laptopOpen = false;
    this.sim.activeCameraId = null;
    this.setBodyState('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.sound.playRadioChime();
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.laptopOpen = false;
    this.sim.activeCameraId = null;
    this.setBodyState('paused');
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused' && this.phase !== 'gameover') return;
    this.sound.unlock();
    this.setBodyState('playing');
    this.emitHud();
  }

  public restartGame(): void {
    this.sound.unlock();
    this.player = createInitialPlayer();
    this.rover = createInitialRover();
    this.sim = createInitialSimulatorState();
    this.spawnAtBridgeRoad();
    if (this.towerBuild) {
      this.towerBuild.wallRifleMesh.visible = true;
    }
    this.beacons.forEach((b) => {
      b.scanned = false;
      const rig = this.beaconRigs.get(b.id);
      if (rig) {
        rig.beamMat.opacity = 0.14;
        rig.crystalMat.emissiveIntensity = 1.6;
      }
    });
    this.pickups.forEach((p) => {
      p.collected = false;
      p.group.visible = true;
    });
    this.wildlife.resetInspections();
    this.spawnInitialProps();
    this.distanceTraveled = 0;
    this.elapsedPlaySeconds = 0;
    this.interactionsCount = 0;
    this.hasTriggeredVictory = false;
    this.setWaypoint(null);
    this.laptopOpen = false;
    this.atmosphere = {
      timeOfDay: 20.1,
      weather: 'mist',
      preset: 'night',
      autoDayNight: true,
      daySpeed: 1.15,
      windStrength: 1.15,
      nightType: 'clear_moon',
    };
    this.lastTimeOfDay = 20.1;
    this.env.updateAtmosphere(this.atmosphere);
    this.setBodyState('playing');
    this.emitHud();
  }

  public returnToTitle(): void {
    this.laptopOpen = false;
    this.sim.activeCameraId = null;
    this.setBodyState('title');
    this.emitHud();
  }

  public setLaptopOpen(open: boolean): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.laptopOpen === open) return;
    this.laptopOpen = open;
    if (open) {
      this.sim.activeCameraId = null;
      this.heldKeys.clear();
      this.draggingLook = false;
      this.touchMoveForward = 0;
      this.touchMoveRight = 0;
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
    this.sound.playLaptopToggle(open);
    this.emitHud();
  }

  public toggleLaptop(): void {
    this.setLaptopOpen(!this.laptopOpen);
  }

  public toggleFlashlight(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.sim.flashlightOn = !this.sim.flashlightOn;
    this.sound.playFlashlightClick();
    this.emitHud();
  }

  public toggleBinoculars(): void {
    if (this.phase !== 'playing' || this.laptopOpen || this.sim.activeCameraId) return;
    this.sound.unlock();
    this.sim.binocularsActive = !this.sim.binocularsActive;
    if (this.sim.binocularsActive) {
      this.sim.rifleEquipped = false;
    }
    this.sound.playBinocularsClick();
    this.emitHud();
  }

  public cycleBinocularsZoom(step = 1): void {
    if (!this.sim.binocularsActive) return;
    const levels = [2, 4, 8];
    const idx = levels.indexOf(this.sim.binocularsZoom);
    const nextIdx = (idx + step + levels.length) % levels.length;
    this.sim.binocularsZoom = levels[nextIdx];
    this.sound.playBinocularsClick();
    this.emitHud();
  }

  public toggleRifle(): void {
    if (this.phase !== 'playing' || this.laptopOpen || this.sim.activeCameraId || this.player.drivingRover) return;
    this.sound.unlock();
    if (!this.sim.hasRifle) {
      pushRadioMessage(
        this.sim,
        'ARMORY',
        'Hunting Rifle Is In Your Tower-House',
        'Climb the exterior stairs to the elevated Forest Tower-House and pick up the rifle from the East wall gun rack.',
        this.atmosphere.timeOfDay,
      );
      this.sound.playRadioChime();
      this.emitHud();
      return;
    }
    this.sim.rifleEquipped = !this.sim.rifleEquipped;
    if (this.sim.rifleEquipped) {
      this.sim.binocularsActive = false;
    }
    this.sound.playFlashlightClick();
    this.emitHud();
  }

  public fireRifle(): void {
    if (
      this.phase !== 'playing' ||
      this.laptopOpen ||
      this.sim.activeCameraId ||
      this.player.drivingRover ||
      !this.sim.hasRifle ||
      !this.sim.rifleEquipped
    ) {
      return;
    }
    if (this.rifleCooldown > 0) return;
    if (this.sim.rifleAmmo <= 0) {
      this.sound.playFlashlightClick();
      pushRadioMessage(
        this.sim,
        'ARMORY',
        'Rifle Magazine Empty',
        'Sleep in your Tower-House bed or restock ammunition at the cabin.',
        this.atmosphere.timeOfDay,
      );
      this.emitHud();
      return;
    }

    this.sim.rifleAmmo = Math.max(0, this.sim.rifleAmmo - 1);
    this.rifleCooldown = 0.65;
    this.rifleRecoil = 1.0;
    this.muzzleFlashTimer = 0.065;
    this.camBumpPitch = Math.min(0.24, this.camBumpPitch + 0.085);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.36);
    this.sound.playRifleShot();

    const dir = this.getLookDirection(this._vecA);
    const eyeY = this.player.y + this.player.eyeHeight;
    this.spawnBurst(
      this.player.x + dir.x * 1.4,
      eyeY - 0.1 + dir.y * 1.4,
      this.player.z + dir.z * 1.4,
      0xffc45a,
      10,
      5.2,
    );

    const res = this.wildlife.handleGunshot(this.player.x, eyeY, this.player.z, dir.x, dir.y, dir.z);
    if (res.hitAnomaly) {
      this.sound.playEntityScreech();
      pushRadioMessage(
        this.sim,
        'THREAT REPELLED',
        `${res.hitName ?? 'Forest Entity'} Driven Back!`,
        'Direct rifle hit forced the shadow entity back into the deep mist!',
        this.atmosphere.timeOfDay,
        true,
      );
    } else if (res.scaredCount > 0) {
      pushRadioMessage(
        this.sim,
        'GUNSHOT',
        `Rifle Fired (${this.sim.rifleAmmo} rounds left)`,
        `The gunshot echoed across the dark forest, scattering ${res.scaredCount} creature(s).`,
        this.atmosphere.timeOfDay,
      );
    }
    this.interactionsCount++;
    this.emitHud();
  }

  public cycleRoverCamera(): void {
    if (!this.player.drivingRover) return;
    const modes: RoverCameraMode[] = ['chase', 'cockpit', 'hood'];
    const idx = modes.indexOf(this.sim.roverCameraMode);
    this.sim.roverCameraMode = modes[(idx + 1) % modes.length];
    this.sound.playBinocularsClick();
    this.emitHud();
  }

  public setRoverCameraMode(mode: RoverCameraMode): void {
    this.sim.roverCameraMode = mode;
    this.emitHud();
  }

  public sleepAndAdvanceDay(): void {
    sleepInCabinBed(this.sim, this.atmosphere.timeOfDay);
    this.sim.rifleAmmo = Math.max(this.sim.rifleAmmo, 12);
    this.atmosphere.timeOfDay = 20.4; // Next eerie night begins!
    this.atmosphere.nightType = this.sim.nightType;
    this.lastTimeOfDay = 20.4;
    this.env.updateAtmosphere(this.atmosphere);
    this.sound.playRadioChime();
    if (this.sim.anomaliesActive) {
      this.sound.playEerieWolfHowl(0.95);
    }
    this.emitHud();
  }

  public teleportInsideTowerHouse(): void {
    this.player.drivingRover = false;
    this.player.x = TOWER_X;
    this.player.z = TOWER_Z + 1.8;
    this.player.y = this.towerDeckY;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.yaw = 0;
    this.player.pitch = -0.05;
    this.player.inTowerCabin = true;
    this.emitHud();
  }

  public setActiveCamera(camId: string | null): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (camId) {
      this.laptopOpen = false;
      this.heldKeys.clear();
      this.touchMoveForward = 0;
      this.touchMoveRight = 0;
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      this.sim.activeCameraId = camId;
      this.sim.cameraPanOffset = 0;
      this.sound.playRadioChime();
    } else {
      this.sim.activeCameraId = null;
      this.sound.playFlashlightClick();
    }
    this.emitHud();
  }

  public panCamera(delta: number): void {
    if (!this.sim.activeCameraId) return;
    this.sim.cameraPanOffset = THREE.MathUtils.clamp(this.sim.cameraPanOffset + delta, -1.25, 1.25);
  }

  public toggleCameraNightVision(): void {
    this.sim.cameraNightVision = !this.sim.cameraNightVision;
    this.sound.playFlashlightClick();
    this.emitHud();
  }

  public setGraphicsSettings(next: GraphicsSettings): void {
    this.graphics = { ...next };
    this.qualityMode =
      next.preset === 'low' ? 'performance' : next.preset === 'ultra' ? 'ultra' : 'balanced';

    const maxDeviceDpr = Math.min(2, window.devicePixelRatio || 1);
    const targetPixelRatio = this.isSoftwareGl
      ? 1
      : Math.max(0.5, Math.min(maxDeviceDpr, next.renderScale));
    this.renderer.setPixelRatio(targetPixelRatio);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.shadows !== 'off';
    this.renderer.shadowMap.needsUpdate = true;

    this.scene.environment = this.envMapTexture;

    const targetFar =
      next.viewDistance === 'short' ? 360 : next.viewDistance === 'medium' ? 720 : 1500;
    if (Math.abs(this.camera.far - targetFar) > 1) {
      this.camera.far = targetFar;
      this.camera.updateProjectionMatrix();
    }

    this.env.applyGraphics(this.graphics);
    this.env.updateAtmosphere(this.atmosphere);
    this.emitHud();
  }

  public setQualityMode(mode: QualityMode): void {
    const mapped: GraphicsPreset =
      mode === 'performance' ? 'low' : mode === 'balanced' ? 'medium' : 'ultra';
    this.setGraphicsSettings({
      ...GRAPHICS_PRESET_CONFIGS[mapped],
      cameraMotion: this.graphics.cameraMotion,
    });
  }

  public dismissRadioBanner(): void {
    this.sim.activeRadioBanner = null;
    this.sim.bannerTimer = 0;
    this.emitHud();
  }

  public requestRadioBroadcast(): void {
    this.sound.unlock();
    const nightLabel = NIGHT_TYPE_LABELS[this.sim.nightType];
    const inspected = this.sim.inspectedAnimalIds.length;
    const fuelPct = Math.round(this.sim.generatorFuel);
    pushRadioMessage(
      this.sim,
      'PARK HQ RADIO',
      `Day ${this.sim.dayNumber} Sitrep — ${nightLabel}`,
      `Generator at ${fuelPct}%, Cabin Firewood: ${this.sim.towerWoodStock} logs, Wildlife Logged: ${inspected}/${this.wildlife.getRecords().length}. Hidden sites charted: ${this.sim.discoveredLocations.filter((id) => id.startsWith('hidden-')).length}/7.`,
      this.atmosphere.timeOfDay,
      fuelPct < 25,
    );
    this.sound.playRadioChime();
    this.emitHud();
  }

  public setTouchMove(forward: number, right: number, sprint: boolean): void {
    if (Math.abs(forward) > 0.05 || Math.abs(right) > 0.05) {
      this.sound.unlock();
    }
    this.touchMoveForward = THREE.MathUtils.clamp(forward, -1, 1);
    this.touchMoveRight = THREE.MathUtils.clamp(right, -1, 1);
    this.touchSprint = sprint;
  }

  public applyTouchLook(dx: number, dy: number): void {
    if (this.phase !== 'playing' || this.laptopOpen) return;
    this.sound.unlock();
    if (this.sim.activeCameraId) {
      this.panCamera(-dx * 0.006);
      return;
    }
    this.applyLookDelta(dx, dy, 0.0052);
  }

  public triggerJump(): void {
    if (this.phase !== 'playing' || this.laptopOpen || this.sim.activeCameraId) return;
    this.sound.unlock();
    this.touchJumpQueued = true;
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing' || this.laptopOpen || this.sim.activeCameraId) return;
    this.sound.unlock();
    this.triggerPrimaryInteract();
  }

  public triggerBlast(): void {
    if (this.phase !== 'playing' || this.laptopOpen || this.sim.activeCameraId) return;
    this.sound.unlock();
    this.triggerKineticAction();
  }

  public toggleRover(): void {
    if (this.phase !== 'playing' || this.laptopOpen || this.sim.activeCameraId) return;
    this.sound.unlock();
    this.toggleRoverDriving();
  }

  public teleportTo(x: number, z: number, facingYaw?: number): void {
    this.sound.unlock();
    this.sim.activeCameraId = null;
    this.player.inTowerCabin = false;
    const gy = Math.max(groundHeightAt(x, z), WATER_LEVEL + 0.25);
    if (this.player.drivingRover) {
      this.rover.x = x;
      this.rover.z = z;
      this.rover.y = gy + 0.15;
      this.rover.vx = 0;
      this.rover.vy = 0;
      this.rover.vz = 0;
      if (facingYaw !== undefined) this.rover.yaw = facingYaw;
    } else {
      this.player.x = x;
      this.player.z = z;
      this.player.y = gy + 0.1;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.vz = 0;
      if (facingYaw !== undefined) this.player.yaw = facingYaw;
    }
    this.spawnBurst(x, gy + 1.2, z, 0x4ca66b, 14, 4.2);
    this.emitHud();
  }

  public recallRover(): void {
    this.player.inTowerCabin = false;
    const fwdX = -Math.sin(this.player.yaw);
    const fwdZ = -Math.cos(this.player.yaw);
    const tx = this.player.x + fwdX * 6.5;
    const tz = this.player.z + fwdZ * 6.5;
    const ty = Math.max(groundHeightAt(tx, tz), WATER_LEVEL + 0.2);
    this.rover.x = tx;
    this.rover.z = tz;
    this.rover.y = ty + 0.8;
    this.rover.vx = 0;
    this.rover.vy = 0;
    this.rover.vz = 0;
    this.rover.yaw = this.player.yaw + Math.PI * 0.25;
    this.interactionsCount++;
    this.spawnBurst(tx, ty + 1.0, tz, 0xe5a93c, 14, 4.5);
    this.emitHud();
  }

  public spawnPropInFront(kind: PropKind): void {
    if (this.bodies.length >= 34) {
      const idx = this.bodies.findIndex((b) => !b.isHeld);
      if (idx >= 0) {
        const old = this.bodies.splice(idx, 1)[0];
        const m = this.bodyMeshes.get(old.id);
        if (m) {
          this.scene.remove(m.group);
          this.scene.remove(m.shadow);
          this.bodyMeshes.delete(old.id);
        }
      }
    }
    const baseX = this.player.drivingRover ? this.rover.x : this.player.x;
    const baseZ = this.player.drivingRover ? this.rover.z : this.player.z;
    const yaw = this.player.drivingRover ? this.rover.yaw : this.player.yaw;
    const tx = baseX - Math.sin(yaw) * 4.2 + (Math.random() - 0.5) * 0.6;
    const tz = baseZ - Math.cos(yaw) * 4.2 + (Math.random() - 0.5) * 0.6;
    const body = this.addBodyToWorld(kind, tx, tz, 2.2);
    this.interactionsCount++;
    this.sound.playImpact(0.45);
    this.spawnBurst(body.x, body.y, body.z, 0xe5a93c, 10, 3.4);
    this.emitHud();
  }

  public setAtmosphere(cfg: AtmosphereConfig): void {
    this.atmosphere = { ...cfg };
    this.sim.nightType = cfg.nightType;
    this.lastTimeOfDay = cfg.timeOfDay;
    this.env.updateAtmosphere(this.atmosphere);
    const isNight = cfg.timeOfDay < 5.6 || cfg.timeOfDay > 19.2;
    this.rover.headlightsOn = isNight;
    this.emitHud();
  }

  public setPhysicsConfig(cfg: PhysicsConfig): void {
    this.physicsConfig = { ...cfg };
  }

  public setWaypoint(wp: { x: number; z: number; name: string } | null): void {
    this.waypoint = wp;
    if (wp) {
      const wy = Math.max(groundHeightAt(wp.x, wp.z), WATER_LEVEL);
      this.waypointBeam.position.set(wp.x, wy, wp.z);
      this.waypointBeam.visible = true;
    } else {
      this.waypointBeam.visible = false;
    }
    this.emitHud();
  }

  public toggleMute(): boolean {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    return next;
  }

  public isMuted(): boolean {
    return this.sound.isMuted();
  }

  public requestPointerLock(): void {
    if (this.phase !== 'playing' || this.laptopOpen || this.sim.activeCameraId) return;
    this.sound.unlock();
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Fallback drag look always works
    }
  }

  // ---- Input & Event Listeners ----

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      e.preventDefault();
      this.startGame();
      return;
    }

    if (this.phase === 'playing' && (code === 'KeyL' || code === 'Tab')) {
      e.preventDefault();
      this.toggleLaptop();
      return;
    }

    if (this.phase === 'playing' && !this.laptopOpen && code === 'KeyT') {
      e.preventDefault();
      this.toggleFlashlight();
      return;
    }

    if (this.phase === 'playing' && !this.laptopOpen && code === 'KeyB') {
      e.preventDefault();
      this.toggleBinoculars();
      return;
    }

    if (this.phase === 'playing' && !this.laptopOpen && code === 'KeyG') {
      e.preventDefault();
      this.toggleRifle();
      return;
    }

    if (this.phase === 'playing' && !this.laptopOpen && code === 'KeyC' && this.player.drivingRover) {
      e.preventDefault();
      this.cycleRoverCamera();
      return;
    }

    if (this.phase === 'playing' && !this.laptopOpen && this.sim.binocularsActive) {
      if (code === 'Equal' || code === 'NumpadAdd' || code === 'KeyZ') {
        e.preventDefault();
        this.cycleBinocularsZoom(1);
        return;
      }
      if (code === 'Minus' || code === 'NumpadSubtract') {
        e.preventDefault();
        this.cycleBinocularsZoom(-1);
        return;
      }
    }

    if (this.phase === 'playing' && !this.laptopOpen && code === 'KeyR') {
      e.preventDefault();
      this.requestRadioBroadcast();
      return;
    }

    // CCTV Pan via A/D or Arrow keys while viewing camera
    if (this.phase === 'playing' && this.sim.activeCameraId) {
      if (code === 'Escape') {
        e.preventDefault();
        this.setActiveCamera(null);
        return;
      }
      if (code === 'KeyA' || code === 'ArrowLeft') this.panCamera(0.16);
      if (code === 'KeyD' || code === 'ArrowRight') this.panCamera(-0.16);
      if (code === 'KeyN') this.toggleCameraNightVision();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.laptopOpen && this.phase === 'playing') {
        e.preventDefault();
        this.setLaptopOpen(false);
        return;
      }
      if (this.phase === 'playing') {
        e.preventDefault();
        this.pauseGame();
        return;
      }
      if (this.phase === 'paused') {
        e.preventDefault();
        this.resumeGame();
        return;
      }
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing' || this.laptopOpen) return;

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    if (!this.heldKeys.has(code)) {
      this.justPressedKeys.add(code);
    }
    this.heldKeys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    if (this.heldKeys.has(code)) {
      this.heldKeys.delete(code);
      this.justReleasedKeys.add(code);
    }
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.laptopOpen || this.sim.activeCameraId) return;
    if (e.target !== this.renderer.domElement) return;
    this.sound.unlock();

    if (e.button === 0) {
      if (this.sim.binocularsActive) {
        this.cycleBinocularsZoom(1);
      } else if (this.pointerLocked) {
        if (this.sim.rifleEquipped && !this.player.drivingRover) {
          this.fireRifle();
        } else {
          this.triggerPrimaryInteract();
        }
      } else {
        this.draggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    } else if (e.button === 2) {
      if (this.sim.rifleEquipped && !this.player.drivingRover) {
        this.fireRifle();
      } else {
        this.triggerKineticAction();
      }
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing' || this.laptopOpen || !this.sim.binocularsActive) return;
    e.preventDefault();
    this.cycleBinocularsZoom(e.deltaY < 0 ? 1 : -1);
  };

  private onDoubleClick = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.laptopOpen || this.sim.activeCameraId) return;
    if (e.target !== this.renderer.domElement) return;
    this.requestPointerLock();
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.laptopOpen || this.sim.activeCameraId) return;
    if (this.pointerLocked) {
      this.applyLookDelta(e.movementX, e.movementY, 0.0022);
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.applyLookDelta(dx, dy, 0.0042);
    }
  };

  private onMouseUp = (): void => {
    this.draggingLook = false;
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (e.target === this.renderer.domElement) {
      e.preventDefault();
    }
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onWindowBlur = (): void => {
    this.heldKeys.clear();
    this.justPressedKeys.clear();
    this.justReleasedKeys.clear();
    this.draggingLook = false;
    this.touchMoveForward = 0;
    this.touchMoveRight = 0;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.onWindowBlur();
    }
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onOrientationChange = (): void => {
    this.onResize();
    window.setTimeout(() => {
      if (!this.disposed) this.onResize();
    }, 180);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('dblclick', this.onDoubleClick);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onOrientationChange);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  private applyLookDelta(dx: number, dy: number, sens: number): void {
    // Finer precision aiming while zoomed in with Binoculars!
    const zoomDiv = this.sim.binocularsActive ? this.sim.binocularsZoom * 0.72 : 1.0;
    const effSens = sens / zoomDiv;
    this.player.yaw -= dx * effSens;
    this.player.pitch = THREE.MathUtils.clamp(
      this.player.pitch - dy * effSens,
      -Math.PI * 0.46,
      Math.PI * 0.46,
    );
  }

  // ---- Gameplay Interactions (Tower, Generator, Pickups, Wildlife, Beacons, Props) ----

  private getLookDirection(out: THREE.Vector3): THREE.Vector3 {
    const cp = Math.cos(this.player.pitch);
    out.set(-Math.sin(this.player.yaw) * cp, Math.sin(this.player.pitch), -Math.cos(this.player.yaw) * cp).normalize();
    return out;
  }

  private findTargetBeacon(): BeaconState | null {
    const px = this.player.drivingRover ? this.rover.x : this.player.x;
    const pz = this.player.drivingRover ? this.rover.z : this.player.z;
    for (const b of this.beacons) {
      if (b.scanned) continue;
      if (Math.hypot(b.x - px, b.z - pz) < 6.4) return b;
    }
    return null;
  }

  private findNearbyPickup(): PickupItem | null {
    if (this.player.drivingRover || this.player.inTowerCabin) return null;
    let best: PickupItem | null = null;
    let bestD = 3.5;
    for (const p of this.pickups) {
      if (p.collected) continue;
      const d = Math.hypot(p.x - this.player.x, p.z - this.player.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private findTargetProp(): DynamicBody | null {
    if (this.player.drivingRover || this.player.inTowerCabin) return null;
    const eyeY = this.player.y + this.player.eyeHeight;
    const dir = this.getLookDirection(this._vecA);
    let best: DynamicBody | null = null;
    let bestScore = Infinity;

    for (const b of this.bodies) {
      const dx = b.x - this.player.x;
      const dy = b.y - eyeY;
      const dz = b.z - this.player.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 6.0 || dist < 0.4) continue;
      const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / dist;
      if (dot > 0.72 && dist < bestScore) {
        bestScore = dist;
        best = b;
      }
    }
    return best;
  }

  private triggerPrimaryInteract(): void {
    // 0. Drop held prop if carrying one
    if (this.player.heldBodyId) {
      const b = this.bodies.find((item) => item.id === this.player.heldBodyId);
      if (b) b.isHeld = false;
      this.player.heldBodyId = null;
      this.sound.playImpact(0.3);
      this.emitHud();
      return;
    }

    // 1. Inside Elevated Forest Tower-House interactions (Gun Rack, Bed, Freezer, Cooking Stove, Fireplace, Radio!)
    if (this.towerBuild && !this.player.drivingRover && this.player.y >= this.towerDeckY - 1.2) {
      const lx = this.player.x - TOWER_X;
      const lz = this.player.z - TOWER_Z;
      const distTo = (v: THREE.Vector3) => Math.hypot(lx - v.x, lz - v.z);

      // A. Wall Gun Rack -> Pick up Bolt-Action Hunting Rifle!
      if (!this.sim.hasRifle && distTo(this.towerBuild.gunRackLocal) < 2.6) {
        pickupHouseRifle(this.sim, this.atmosphere.timeOfDay);
        this.towerBuild.wallRifleMesh.visible = false;
        this.sound.playRadioChime();
        this.spawnBurst(
          TOWER_X + this.towerBuild.gunRackLocal.x,
          this.towerDeckY + 1.5,
          TOWER_Z + this.towerBuild.gunRackLocal.z,
          0xffc966,
          14,
          3.4,
        );
        this.interactionsCount++;
        this.emitHud();
        return;
      }

      // B. Realistic Timber Bed -> Sleep & Advance Day Counter (activates Day 2+ Forest Anomalies!)
      if (distTo(this.towerBuild.bedLocal) < 2.5) {
        this.sleepAndAdvanceDay();
        this.interactionsCount++;
        return;
      }

      // C. Chest Freezer -> Take Chilled Food Rations
      if (distTo(this.towerBuild.freezerLocal) < 2.3) {
        if (takeFreezerFood(this.sim, this.atmosphere.timeOfDay)) {
          this.sound.playWoodPickup();
          this.interactionsCount++;
          this.emitHud();
        }
        return;
      }

      // D. Cast-Iron Cooking Stove & Skillet -> Cook Hot Meal!
      if (distTo(this.towerBuild.stoveLocal) < 2.3) {
        if (cookCabinMeal(this.sim, this.atmosphere.timeOfDay)) {
          this.sound.playCookingSizzle();
          this.spawnBurst(
            TOWER_X + this.towerBuild.stoveLocal.x,
            this.towerDeckY + 1.15,
            TOWER_Z + this.towerBuild.stoveLocal.z,
            0xff9c42,
            12,
            2.6,
          );
          this.interactionsCount++;
          this.emitHud();
        } else {
          pushRadioMessage(
            this.sim,
            'CABIN KITCHEN',
            'Grab Food From Freezer First',
            'Open the white Chest Freezer on the East wall [E] to take rations before cooking on the stove.',
            this.atmosphere.timeOfDay,
          );
          this.emitHud();
        }
        return;
      }

      // E. Stone Fireplace & Chimney -> Feed Firewood
      if (distTo(this.towerBuild.fireplaceLocal) < 2.4 && this.sim.woodCarried > 0) {
        stockCabinFirewood(this.sim, this.atmosphere.timeOfDay);
        this.sound.playWoodPickup();
        this.spawnBurst(
          TOWER_X + this.towerBuild.fireplaceLocal.x,
          this.towerDeckY + 0.9,
          TOWER_Z + this.towerBuild.fireplaceLocal.z,
          0xff7722,
          14,
          3.2,
        );
        this.interactionsCount++;
        this.emitHud();
        return;
      }

      // F. Ranger Radio Transceiver Desk
      if (distTo(this.towerBuild.radioLocal) < 2.4) {
        this.requestRadioBroadcast();
        this.interactionsCount++;
        return;
      }
    }

    // 2. Ground-Level Diesel Generator tucked under the Tower-House stilts
    if (this.towerBuild && !this.player.drivingRover && this.player.y < this.towerDeckY - 4.0) {
      const genX = TOWER_X + this.towerBuild.generatorLocal.x;
      const genZ = TOWER_Z + this.towerBuild.generatorLocal.z;
      if (Math.hypot(this.player.x - genX, this.player.z - genZ) < 4.0) {
        if (this.sim.fuelCansCarried > 0) {
          refuelGenerator(this.sim, this.atmosphere.timeOfDay);
          this.sound.playRefuel();
          this.spawnBurst(genX, groundHeightAt(genX, genZ) + 1.1, genZ, 0x4df288, 14, 3.6);
          this.interactionsCount++;
          this.emitHud();
          return;
        }
      }
    }

    // 3. Collect nearby Fuel Jerrycan or Firewood Bundle
    const pickup = this.findNearbyPickup();
    if (pickup) {
      pickup.collected = true;
      pickup.group.visible = false;
      this.interactionsCount++;
      if (pickup.kind === 'fuel') {
        this.sim.fuelCansCarried += 1;
        this.sound.playRefuel();
        this.spawnBurst(pickup.x, pickup.y + 0.5, pickup.z, 0xe63b32, 10, 3.0);
        pushRadioMessage(
          this.sim,
          'INVENTORY',
          'Diesel Fuel Can Collected',
          `Carrying ${this.sim.fuelCansCarried} fuel can(s). Return to Lookout Tower Generator to refuel.`,
          this.atmosphere.timeOfDay,
        );
      } else {
        this.sim.woodCarried += 1;
        this.sound.playWoodPickup();
        this.spawnBurst(pickup.x, pickup.y + 0.4, pickup.z, 0xd4a459, 10, 2.8);
        pushRadioMessage(
          this.sim,
          'INVENTORY',
          'Firewood Bundle Gathered',
          `Carrying ${this.sim.woodCarried} bundle(s) of dry firewood. Climb Lookout Tower to stock the cabin stove.`,
          this.atmosphere.timeOfDay,
        );
      }
      this.emitHud();
      return;
    }

    // 4. Inspect targeted Wildlife Animal!
    const eyeX = this.player.drivingRover ? this.rover.x : this.player.x;
    const eyeY = this.player.drivingRover ? this.rover.y + 1.8 : this.player.y + this.player.eyeHeight;
    const eyeZ = this.player.drivingRover ? this.rover.z : this.player.z;
    const dir = this.getLookDirection(this._vecA);
    const animal = this.wildlife.findInspectTarget(eyeX, eyeY, eyeZ, dir.x, dir.y, dir.z);
    if (animal && !animal.inspected) {
      this.wildlife.markInspected(animal.id);
      if (!this.sim.inspectedAnimalIds.includes(animal.id)) {
        this.sim.inspectedAnimalIds = [...this.sim.inspectedAnimalIds, animal.id];
      }
      this.interactionsCount++;
      this.sound.playAnimalInspect();
      this.spawnBurst(animal.x, animal.y + 1.2, animal.z, 0x63f59b, 14, 3.8);
      pushRadioMessage(
        this.sim,
        'WILDLIFE INSPECTOR LOG',
        `Inspected: ${SPECIES_LABELS[animal.species]}`,
        `Status: ${animal.healthStatus} · Habitat: ${BIOME_LABELS[animal.biome]}. Logged ${this.sim.inspectedAnimalIds.length} park wildlife specimens.`,
        this.atmosphere.timeOfDay,
      );
      this.emitHud();
      return;
    }

    // 5. Scan nearby unscanned Biome Beacon
    const beacon = this.findTargetBeacon();
    if (beacon) {
      beacon.scanned = true;
      this.interactionsCount++;
      const rig = this.beaconRigs.get(beacon.id);
      if (rig) {
        rig.crystalMat.color.setHex(0x63f59b);
        rig.crystalMat.emissive.setHex(0x3de080);
        rig.crystalMat.emissiveIntensity = 2.4;
        rig.beamMat.color.setHex(0x63f59b);
        rig.beamMat.opacity = 0.05;
      }
      const scannedCount = this.beacons.filter((b) => b.scanned).length;
      const isFinal = scannedCount === this.beacons.length;
      this.sound.playBeaconScan(isFinal);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.32);
      this.spawnBurst(beacon.x, groundHeightAt(beacon.x, beacon.z) + 3.4, beacon.z, 0x63f59b, 22, 5.8);

      if (this.waypoint && Math.hypot(this.waypoint.x - beacon.x, this.waypoint.z - beacon.z) < 6) {
        this.setWaypoint(null);
      }

      if (isFinal && !this.hasTriggeredVictory) {
        this.hasTriggeredVictory = true;
        this.setBodyState('gameover');
      }
      this.emitHud();
      return;
    }

    // 6. Grab targeted physics prop
    const prop = this.findTargetProp();
    if (prop) {
      prop.isHeld = true;
      this.player.heldBodyId = prop.id;
      this.interactionsCount++;
      this.sound.playImpact(0.28);
      this.emitHud();
    }
  }

  private triggerKineticAction(): void {
    // If Hunting Rifle is equipped on foot, [F] / Fire triggers a Rifle Shot!
    if (this.sim.rifleEquipped && !this.player.drivingRover) {
      this.fireRifle();
      return;
    }
    const dir = this.getLookDirection(this._vecA);
    const eyeY = this.player.y + this.player.eyeHeight;

    if (this.player.heldBodyId) {
      const b = this.bodies.find((item) => item.id === this.player.heldBodyId);
      if (b) {
        b.isHeld = false;
        const speed = 22.0;
        b.vx = this.player.vx + dir.x * speed;
        b.vy = Math.max(2.5, dir.y * speed + 4.2);
        b.vz = this.player.vz + dir.z * speed;
        b.avx = (Math.random() - 0.5) * 10;
        b.avz = (Math.random() - 0.5) * 10;
        b.hitFlash = 0.06;
        this.spawnBurst(b.x, b.y, b.z, 0xe5a93c, 10, 4.2);
      }
      this.player.heldBodyId = null;
      this.interactionsCount++;
      this.sound.playKineticBlast();
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.25);
      this.emitHud();
      return;
    }

    const originX = this.player.drivingRover ? this.rover.x : this.player.x;
    const originY = this.player.drivingRover ? this.rover.y + 1.4 : eyeY;
    const originZ = this.player.drivingRover ? this.rover.z : this.player.z;

    const { hitCount, maxImpact } = applyKineticBlast(
      originX,
      originY,
      originZ,
      dir.x,
      dir.y,
      dir.z,
      this.bodies,
    );
    this.sound.playKineticBlast();
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.22 + maxImpact * 0.3);
    if (hitCount > 0) {
      this.hitstopTimer = 0.04;
      this.interactionsCount += hitCount;
    }
    this.spawnBurst(
      originX + dir.x * 3.0,
      originY + dir.y * 2.2,
      originZ + dir.z * 3.0,
      0x7de3c0,
      14,
      6.4,
    );
  }

  private toggleRoverDriving(): void {
    if (this.player.drivingRover) {
      this.player.drivingRover = false;
      const sideX = -Math.cos(this.rover.yaw) * 2.4;
      const sideZ = Math.sin(this.rover.yaw) * 2.4;
      this.player.x = this.rover.x + sideX;
      this.player.z = this.rover.z + sideZ;
      this.player.y = Math.max(supportHeightAt(this.player.x, this.player.z, this.rover.y + 1), WATER_LEVEL);
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.vz = 0;
      this.player.yaw = this.rover.yaw;
      this.sound.stopEngine();
      this.emitHud();
      return;
    }

    const dist = Math.hypot(this.player.x - this.rover.x, this.player.z - this.rover.z);
    if (dist < 6.2 && Math.abs(this.player.y - this.rover.y) < 3.5) {
      if (this.player.heldBodyId) {
        const b = this.bodies.find((item) => item.id === this.player.heldBodyId);
        if (b) b.isHeld = false;
        this.player.heldBodyId = null;
      }
      this.sim.rifleEquipped = false;
      this.sim.binocularsActive = false;
      this.player.drivingRover = true;
      this.player.yaw = this.rover.yaw;
      this.interactionsCount++;
      this.sound.playImpact(0.4);
      this.emitHud();
    }
  }

  // ---- Pooled Particle Spawner ----

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    hexColor: number,
    count: number,
    speed: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.burstPool[this.burstCursor];
      this.burstCursor = (this.burstCursor + 1) % MAX_BURST_PARTICLES;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      const a = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.15) * speed;
      const sp = (0.35 + Math.random() * 0.65) * speed;
      slot.vx = Math.cos(a) * sp;
      slot.vy = Math.abs(elev) + 1.6;
      slot.vz = Math.sin(a) * sp;
      slot.life = 0;
      slot.maxLife = 0.45 + Math.random() * 0.42;
      slot.scale = 0.6 + Math.random() * 0.85;
      slot.color.setHex(hexColor);
    }
  }

  // ---- Main Simulation & Render Loop ----

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 85);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTimeMs) / 1000);
    this.lastTimeMs = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    // Rolling real FPS counter (once per second)
    this.fpsAccumFrames++;
    this.fpsAccumTime += rawDt;
    if (this.fpsAccumTime >= 0.9) {
      this.currentFps = Math.min(120, Math.round(this.fpsAccumFrames / this.fpsAccumTime));
      this.fpsAccumFrames = 0;
      this.fpsAccumTime = 0;
    }

    if (this.phase === 'title') {
      this.updateTitleFlyover(dt);
      this.updateWorldAnimations(dt);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt);
      this.updateWorldAnimations(dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateTitleFlyover(dt: number): void {
    const t = this.elapsed * 0.085 + 0.65;
    const radius = 84 + Math.sin(t * 1.1) * 14;
    const camX = Math.sin(t) * radius;
    const camZ = Math.cos(t) * radius;
    const terrainY = groundHeightAt(camX, camZ);
    const camY = Math.max(terrainY + 22, 34 + Math.sin(t * 0.65) * 6);

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(0, 10.5, -16);
    this.flashlightCone.visible = false;
    if (this.flashlightSpot) this.flashlightSpot.intensity = 0;
    this.ambientMesh.visible = false;

    if (this.atmosphere.autoDayNight) {
      this.atmosphere.timeOfDay = (this.atmosphere.timeOfDay + (0.45 / 60) * dt) % 24;
      this.atmoThrottleTimer += dt;
      if (this.atmoThrottleTimer >= 0.16) {
        this.atmoThrottleTimer = 0;
        this.env.updateAtmosphere(this.atmosphere);
      }
    }
  }

  private updatePlaying(dt: number): void {
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);

    // Live Day-Night cycle + automatic Night Type rotation at Dusk (18:30)
    if (this.atmosphere.autoDayNight) {
      const prevT = this.lastTimeOfDay;
      const nextT = (this.atmosphere.timeOfDay + (this.atmosphere.daySpeed / 60) * dt) % 24;
      this.atmosphere.timeOfDay = nextT;
      this.lastTimeOfDay = nextT;

      if (prevT < 18.5 && nextT >= 18.5) {
        const nextNight = advanceNightCycle(this.sim, nextT);
        this.atmosphere.nightType = nextNight;
        this.sound.playRadioChime();
      }

      this.atmoThrottleTimer += dt;
      if (this.atmoThrottleTimer >= 0.14) {
        this.atmoThrottleTimer = 0;
        this.env.updateAtmosphere(this.atmosphere);
      }
    } else {
      // Keep deep-jungle mist & canopy lighting responsive even when day/night cycle is paused
      this.atmoThrottleTimer += dt;
      if (this.atmoThrottleTimer >= 0.25) {
        this.atmoThrottleTimer = 0;
        this.env.updateAtmosphere(this.atmosphere);
      }
    }

    const isNight = this.atmosphere.timeOfDay < 5.8 || this.atmosphere.timeOfDay > 18.8;
    this.rover.headlightsOn = isNight;
    const activeX = this.player.drivingRover ? this.rover.x : this.player.x;
    const activeZ = this.player.drivingRover ? this.rover.z : this.player.z;
    const distFromHub = Math.hypot(activeX - 18, activeZ - 14);
    const deepJungleFactor = THREE.MathUtils.smoothstep(distFromHub, 60, 195);
    this.sound.updateWind(
      true,
      this.atmosphere.windStrength,
      this.elapsed,
      deepJungleFactor,
      isNight,
      this.sim.nightType,
      dt,
    );

    // Dynamically detect when player has physically climbed the wooden stairs up into the Tower-House!
    this.player.inTowerCabin =
      !this.player.drivingRover &&
      this.player.y >= this.towerDeckY - 1.1 &&
      Math.abs(this.player.x - TOWER_X) < 6.5 &&
      Math.abs(this.player.z - TOWER_Z) < 6.5;

    // Step Simulator Systems (Generator drain, Cabin warmth, Hunger, Radio banner timer)
    const { fuelDepletedNow } = stepSimulatorSystems(
      this.sim,
      dt,
      this.atmosphere.timeOfDay,
      Boolean(this.player.inTowerCabin),
      isNight,
    );
    if (fuelDepletedNow) {
      this.sound.playRadioChime();
      if (this.sim.activeCameraId) {
        this.emitHud();
      }
    }

    // Update Tower-House beacon, generator LED, fireplace glow & Day 2+ creepy lantern flicker!
    if (this.towerBuild) {
      const genLedMat = this.towerBuild.genLedMesh.material as THREE.MeshBasicMaterial;
      genLedMat.color.setHex(
        this.sim.generatorRunning ? 0x3ef08a : Math.sin(this.elapsed * 8) > 0 ? 0xff3b30 : 0x451210,
      );

      // Flickering Stone Fireplace embers
      const firePulse = 0.85 + Math.sin(this.elapsed * 11.3) * 0.12 + Math.cos(this.elapsed * 17.7) * 0.08;
      this.towerBuild.fireLight.intensity = (this.sim.towerWoodStock > 0 ? 5.2 : 1.4) * firePulse;
      this.towerBuild.fireEmberMesh.scale.set(1.4 * firePulse, 0.85 * firePulse, 0.9);

      // Roof aviation beacon pulse
      const bPulse = Math.sin(this.elapsed * 3.1) > 0.25 ? 1 : 0.25;
      this.towerBuild.beaconLight.intensity = 3.8 * bPulse;

      // Day 2+ Abnormal Haunting: cabin light flickers & ghostly knocks rattle the door!
      let flickerMul = 1.0;
      if (this.sim.anomaliesActive && Math.sin(this.elapsed * 23.0) * Math.cos(this.elapsed * 7.3) > 0.82) {
        flickerMul = 0.18;
      }
      this.towerBuild.cabinLight.intensity = this.sim.generatorRunning ? (isNight ? 6.5 : 3.2) * flickerMul : 0;

      if (this.sim.anomaliesActive && this.player.inTowerCabin) {
        this.doorKnockTimer -= dt;
        if (this.doorKnockTimer <= 0) {
          this.doorKnockTimer = 34 + Math.random() * 24;
          this.sound.playDoorKnock();
          pushRadioMessage(
            this.sim,
            'CABIN ALERT',
            'Three Slow Knocks On The Timber Door...',
            'Something walked up the exterior stairs. Ready your Hunting Rifle [G] or check through Binoculars [B]!',
            this.atmosphere.timeOfDay,
            true,
          );
          this.emitHud();
        }
      }
    }

    // Decay Rifle recoil & muzzle flash
    this.rifleCooldown = Math.max(0, this.rifleCooldown - dt);
    this.rifleRecoil *= Math.exp(-11.5 * dt);
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
      this.rifleRig.muzzleFlash.visible = this.muzzleFlashTimer > 0;
      this.rifleRig.muzzleFlash.rotation.z += dt * 42;
    } else {
      this.rifleRig.muzzleFlash.visible = false;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateBurstParticles(dt);
      this.updateCamera(dt);
      return;
    }

    const simDt = dt * this.physicsConfig.timeScale;
    this.elapsedPlaySeconds += dt;

    const controlsActive = !this.laptopOpen && !this.sim.activeCameraId;

    if (controlsActive) {
      const turnRate = 1.95;
      if (this.heldKeys.has('KeyQ')) this.player.yaw += turnRate * dt;
      if (this.heldKeys.has('ArrowLeft') && !this.player.drivingRover) this.player.yaw += turnRate * dt;
      if (this.heldKeys.has('ArrowRight') && !this.player.drivingRover) this.player.yaw -= turnRate * dt;

      if (this.justPressedKeys.has('KeyE')) this.triggerPrimaryInteract();
      if (this.justPressedKeys.has('KeyF')) this.triggerKineticAction();
      if (this.justPressedKeys.has('KeyV')) this.toggleRoverDriving();
    }

    const kbFwd =
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
    const kbRight =
      (this.heldKeys.has('KeyD') || (this.player.drivingRover && this.heldKeys.has('ArrowRight')) ? 1 : 0) -
      (this.heldKeys.has('KeyA') || (this.player.drivingRover && this.heldKeys.has('ArrowLeft')) ? 1 : 0);

    const input: PlayerInputState = !controlsActive
      ? {
          forward: 0,
          right: 0,
          sprint: false,
          crouch: false,
          jumpHeld: false,
          jumpJustPressed: false,
          jumpJustReleased: false,
        }
      : {
          forward: THREE.MathUtils.clamp(kbFwd + this.touchMoveForward, -1, 1),
          right: THREE.MathUtils.clamp(kbRight + this.touchMoveRight, -1, 1),
          sprint: this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.touchSprint,
          crouch: !this.player.drivingRover && (this.heldKeys.has('KeyC') || this.heldKeys.has('ControlLeft')),
          jumpHeld: this.heldKeys.has('Space') || this.touchJumpQueued,
          jumpJustPressed: this.justPressedKeys.has('Space') || this.touchJumpQueued,
          jumpJustReleased: this.justReleasedKeys.has('Space'),
        };

    this.justPressedKeys.clear();
    this.justReleasedKeys.clear();
    this.touchJumpQueued = false;

    const prevX = this.player.drivingRover ? this.rover.x : this.player.x;
    const prevZ = this.player.drivingRover ? this.rover.z : this.player.z;

    // Unified real physics for BOTH walking/climbing stairs into Tower-House AND driving Rover across the Timber Bridge!
    if (this.player.drivingRover) {
      const roverEvents = stepRoverPhysics(
        this.rover,
        input,
        this.colliders,
        this.bodies,
        this.physicsConfig,
        simDt,
      );
      this.player.x = this.rover.x;
      this.player.y = this.rover.y;
      this.player.z = this.rover.z;
      this.player.yaw = this.rover.yaw;
      this.sound.updateEngine(true, Math.abs(this.rover.speed));
      this.handlePhysicsEvents(roverEvents);
    } else {
      const playerEvents = stepPlayerPhysics(
        this.player,
        input,
        this.colliders,
        this.bodies,
        this.physicsConfig,
        simDt,
        this.rover,
      );
      const parkedEvents = stepRoverPhysics(
        this.rover,
        null,
        this.colliders,
        this.bodies,
        this.physicsConfig,
        simDt,
      );
      this.sound.updateEngine(false, 0);
      this.handlePhysicsEvents(playerEvents);
      this.handlePhysicsEvents(parkedEvents);
    }

    const currX = this.player.drivingRover ? this.rover.x : this.player.x;
    const currZ = this.player.drivingRover ? this.rover.z : this.player.z;
    this.distanceTraveled += Math.hypot(currX - prevX, currZ - prevZ);

    // Check Hidden Location discovery (Caves & Secret Buildings!)
    const discovered = checkHiddenLocationDiscovery(
      this.sim,
      currX,
      currZ,
      LANDMARKS,
      this.atmosphere.timeOfDay,
    );
    if (discovered) {
      this.sound.playBeaconScan(false);
      this.emitHud();
    }

    // Update Sculpted Wildlife + Day 2+ Abnormal Horror Entities!
    this.wildlife.update(
      dt,
      this.elapsed,
      currX,
      currZ,
      this.sim.flashlightOn && !this.sim.activeCameraId,
      isNight,
      this.atmosphere.nightType,
      this.sim.anomaliesActive,
    );

    // Held-prop tether
    let holdTarget: { x: number; y: number; z: number } | null = null;
    if (this.player.heldBodyId) {
      const dir = this.getLookDirection(this._vecA);
      holdTarget = {
        x: this.player.x + dir.x * 2.8,
        y: this.player.y + this.player.eyeHeight + dir.y * 2.4,
        z: this.player.z + dir.z * 2.8,
      };
    }

    const bodyEvents = stepDynamicBodies(
      this.bodies,
      this.colliders,
      this.physicsConfig,
      holdTarget,
      simDt,
      this.rover,
    );
    this.handlePhysicsEvents(bodyEvents);

    // Sync visuals
    this.syncBodiesVisual();
    this.syncRoverVisual(dt);
    this.updateCamera(dt);
    this.updateFlashlightVisual();
    this.updateRifleViewmodel();
    this.updateLaptopViewmodel(dt);
    this.updateBurstParticles(dt);

    const viewX = this.camera.position.x;
    const viewZ = this.camera.position.z;
    this.updateAmbientParticles(dt, viewX, this.camera.position.y + 2, viewZ);
    this.env.followShadows(viewX, viewZ);

    // Throttled HUD snapshot push (~8Hz to keep React ultra-light on mobile & laptop!)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.125) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateFlashlightVisual(): void {
    const active = this.sim.flashlightOn && !this.sim.activeCameraId && !this.laptopOpen && !this.player.drivingRover;
    this.flashlightCone.visible = active && !this.sim.binocularsActive;
    if (this.flashlightSpot) {
      this.flashlightSpot.intensity = active ? 155 : 0;
    }
  }

  private updateRifleViewmodel(): void {
    const show =
      this.sim.hasRifle &&
      this.sim.rifleEquipped &&
      !this.player.drivingRover &&
      !this.laptopOpen &&
      !this.sim.activeCameraId &&
      !this.sim.binocularsActive;
    this.rifleRig.group.visible = show;
    if (!show) return;
    const walkSway = this.player.grounded ? Math.sin(this.player.walkDistance * 2.0) * 0.008 : 0;
    const idleSway = Math.sin(this.elapsed * 1.4) * 0.003;
    const kickZ = this.rifleRecoil * 0.095;
    const kickPitch = this.rifleRecoil * 0.14;
    this.rifleRig.group.position.set(0.24 + walkSway * 0.5, -0.22 + idleSway + Math.abs(walkSway) * 0.4, -0.44 + kickZ);
    this.rifleRig.group.rotation.set(0.02 + kickPitch, -0.04, 0);
    this.rifleRig.boltGroup.position.z = 0.04 + this.rifleRecoil * 0.035;
  }

  private handlePhysicsEvents(events: ReturnType<typeof stepPlayerPhysics>): void {
    for (const ev of events) {
      if (ev.type === 'footstep') {
        this.sound.playFootstep(ev.surface ?? 'grass', ev.intensity);
        if (ev.surface === 'water') {
          this.spawnBurst(ev.x, ev.y + 0.12, ev.z, 0x9de6eb, 3, 2.0);
        } else if (ev.surface === 'mud') {
          this.spawnBurst(ev.x, ev.y + 0.12, ev.z, 0x4d3620, 4, 2.2);
        }
      } else if (ev.type === 'jump') {
        this.sound.playJump();
        this.camJumpKick = 1.0;
        this.camJumpFovBoost = 3.6;
        this.spawnBurst(ev.x, ev.y + 0.1, ev.z, 0xc7bba6, 4, 2.2);
      } else if (ev.type === 'land') {
        const k = Math.min(1, ev.intensity);
        this.sound.playLand(k);
        this.camLandDip = Math.max(this.camLandDip, k * 0.34);
        this.camLandPitch = -k * 0.115;
        this.camLandRoll = (Math.random() > 0.5 ? 1 : -1) * k * 0.044;
        this.shakeTrauma = Math.min(1, this.shakeTrauma + k * 0.28);
        this.spawnBurst(ev.x, ev.y + 0.12, ev.z, 0xc2b299, 6, 2.8);
      } else if (ev.type === 'bump') {
        if (this.bumpCooldown <= 0) {
          const k = Math.min(1, Math.max(0.25, ev.intensity));
          const yaw = this.player.drivingRover ? this.rover.yaw : this.player.yaw;
          const fwdX = -Math.sin(yaw);
          const fwdZ = -Math.cos(yaw);
          const rightX = Math.cos(yaw);
          const rightZ = -Math.sin(yaw);
          const nx = ev.nx ?? -fwdX;
          const nz = ev.nz ?? -fwdZ;
          const localFwd = nx * fwdX + nz * fwdZ;
          const localRight = nx * rightX + nz * rightZ;

          // Directional camera collision recoil: pitch jolt + roll kick + lateral knockback
          this.camBumpPitch = THREE.MathUtils.clamp(this.camBumpPitch + (0.085 + Math.abs(localFwd) * 0.045) * k, -0.22, 0.22);
          const rollSign = Math.abs(localRight) > 0.12 ? Math.sign(localRight) : (Math.random() > 0.5 ? 1 : -1);
          this.camBumpRoll = THREE.MathUtils.clamp(
            this.camBumpRoll + rollSign * (0.075 + Math.abs(localRight) * 0.095) * k,
            -0.2,
            0.2,
          );
          this.camBumpX = THREE.MathUtils.clamp(this.camBumpX + localRight * 0.22 * k, -0.26, 0.26);
          this.camBumpZ = THREE.MathUtils.clamp(this.camBumpZ + localFwd * 0.2 * k, -0.24, 0.24);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + k * 0.4);
          this.sound.playImpact(Math.max(0.24, k * 0.65));
          this.bumpCooldown = 0.22;
          this.spawnBurst(ev.x, ev.y + 0.9, ev.z, 0xd8c3a2, 5, 2.5);
        }
      } else if (ev.type === 'splash') {
        const isMud = ev.surface === 'mud';
        this.sound.playSplash(ev.intensity, isMud);
        this.spawnBurst(
          ev.x,
          isMud ? ev.y + 0.2 : Math.max(WATER_LEVEL + 0.15, ev.y + 0.15),
          ev.z,
          isMud ? 0x4d3620 : 0x8be4ea,
          isMud ? 8 : 10,
          isMud ? 3.2 : 4.0,
        );
      } else if (ev.type === 'impact') {
        this.sound.playImpact(ev.intensity);
        if (ev.intensity > 0.55) {
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + ev.intensity * 0.28);
        }
        this.spawnBurst(ev.x, ev.y + 0.2, ev.z, 0xe8c488, 6, 3.2);
      }
    }
  }

  private syncBodiesVisual(): void {
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      const visual = this.bodyMeshes.get(b.id);
      if (!visual) continue;
      visual.group.position.set(b.x, b.y, b.z);
      visual.group.rotation.set(b.rx, b.ry, b.rz);
      if (b.hitFlash > 0) {
        visual.flashMat.emissive.setHex(0xffffff);
        visual.flashMat.emissiveIntensity = 0.55;
      } else if (b.kind === 'orb') {
        visual.flashMat.emissive.setHex(0x8f5912);
        visual.flashMat.emissiveIntensity = 0.4;
      } else {
        visual.flashMat.emissive.setHex(0x000000);
        visual.flashMat.emissiveIntensity = 0;
      }
      const gy = Math.max(groundHeightAt(b.x, b.z), WATER_LEVEL);
      const heightAbove = Math.max(0, b.y - b.radius - gy);
      visual.shadow.position.set(b.x, gy + 0.03, b.z);
      visual.shadow.scale.setScalar(Math.max(0.35, 1 - heightAbove * 0.14));
    }
  }

  private syncRoverVisual(dt: number): void {
    // Grounded chassis with damped coil-spring suspension + dynamic squat/dive/corner-roll!
    const suspY = this.rover.suspOffset ?? 0;
    const dynPitch = this.rover.pitch + (this.rover.bodyPitch ?? 0);
    const dynRoll = this.rover.roll + (this.rover.bodyRoll ?? 0);
    this.roverRig.group.position.set(this.rover.x, this.rover.y + suspY, this.rover.z);
    this._euler.set(dynPitch, this.rover.yaw, dynRoll, 'YXZ');
    this.roverRig.group.quaternion.setFromEuler(this._euler);

    for (const pivot of this.roverRig.frontSteerPivots) {
      pivot.rotation.y = this.rover.steerAngle;
    }
    for (const wheel of this.roverRig.wheels) {
      wheel.rotation.x = -this.rover.wheelSpin;
    }

    const hlIntensity = this.rover.headlightsOn || this.player.drivingRover ? 2.1 : 0.45;
    for (const hl of this.roverRig.headlightMeshes) {
      (hl.material as THREE.MeshStandardMaterial).emissiveIntensity = hlIntensity;
    }
    if (this.roverRig.headlightSpot) {
      const targetSpot = this.rover.headlightsOn ? 110 : 0;
      this.roverRig.headlightSpot.intensity +=
        (targetSpot - this.roverRig.headlightSpot.intensity) * (1 - Math.exp(-6 * Math.max(0.016, dt)));
    }
  }

  private updateCamera(dt: number): void {
    // Decay procedural camera animation springs smoothly every frame
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
    this.camJumpKick *= Math.exp(-8.2 * dt);
    this.camJumpFovBoost *= Math.exp(-5.4 * dt);
    this.camLandDip *= Math.exp(-9.5 * dt);
    this.camLandPitch *= Math.exp(-8.5 * dt);
    this.camLandRoll *= Math.exp(-8.5 * dt);
    this.camBumpPitch *= Math.exp(-10.5 * dt);
    this.camBumpRoll *= Math.exp(-9.5 * dt);
    this.camBumpX *= Math.exp(-11.0 * dt);
    this.camBumpZ *= Math.exp(-11.0 * dt);

    const motionMul =
      this.graphics.cameraMotion === 'subtle'
        ? 0.45
        : this.graphics.cameraMotion === 'dynamic'
        ? 1.45
        : 1.0;

    // 1. Live 3D Park Security CCTV Camera View!
    if (this.sim.activeCameraId) {
      const camDef = SECURITY_CAMERAS.find((c) => c.id === this.sim.activeCameraId);
      if (camDef) {
        const cy = groundHeightAt(camDef.x, camDef.z) + camDef.yOffset;
        this.camera.position.set(camDef.x, cy, camDef.z);
        this._euler.set(camDef.pitch, camDef.baseYaw + this.sim.cameraPanOffset, 0, 'YXZ');
        this.camera.quaternion.setFromEuler(this._euler);
        if (Math.abs(this.camera.fov - 62) > 0.2) {
          this.camera.fov = 62;
          this.camera.updateProjectionMatrix();
        }
        return;
      }
    }

    const shakeSq = this.shakeTrauma * this.shakeTrauma;
    const shakeX = Math.sin(this.elapsed * 22) * 0.028 * shakeSq * motionMul;
    const shakeY = Math.cos(this.elapsed * 27) * 0.028 * shakeSq * motionMul;

    // 2. 4x4 Ranger Rover Multi-Angle Camera ([C] cycles: Chase -> Cockpit -> Hood!)
    if (this.player.drivingRover) {
      const fwdX = -Math.sin(this.rover.yaw);
      const fwdZ = -Math.cos(this.rover.yaw);
      const rightX = Math.cos(this.rover.yaw);
      const rightZ = -Math.sin(this.rover.yaw);
      const speedAbs = Math.abs(this.rover.speed);
      const suspY = this.rover.suspOffset ?? 0;
      const dynPitch = this.rover.pitch + (this.rover.bodyPitch ?? 0);
      const dynRoll = this.rover.roll + (this.rover.bodyRoll ?? 0);
      const camMode = this.sim.roverCameraMode;

      if (camMode === 'cockpit') {
        // First-Person Driver Seat inside the Rover cabin looking cleanly over steering wheel & through windshield!
        const seatFwd = -0.18;
        const seatSide = -0.44; // Driver seat aligned behind steering wheel
        const seatY = 2.04 + suspY;
        this.camera.position.set(
          this.rover.x + fwdX * seatFwd + rightX * seatSide + shakeX * 0.35,
          this.rover.y + seatY + shakeY * 0.35,
          this.rover.z + fwdZ * seatFwd + rightZ * seatSide,
        );
        this._euler.set(dynPitch - 0.06, this.rover.yaw, dynRoll * 0.65, 'YXZ');
        this.camera.quaternion.setFromEuler(this._euler);
      } else if (camMode === 'hood') {
        // Low Off-Road Hood / Front Bumper Tactical Cam hugging the trail & bridge planks!
        const hoodFwd = 1.05;
        const hoodY = 1.84 + suspY;
        this.camera.position.set(
          this.rover.x + fwdX * hoodFwd + shakeX * 0.35,
          this.rover.y + hoodY + shakeY * 0.35,
          this.rover.z + fwdZ * hoodFwd,
        );
        this._euler.set(dynPitch - 0.06, this.rover.yaw, dynRoll * 0.65, 'YXZ');
        this.camera.quaternion.setFromEuler(this._euler);
      } else {
        // Third-Person Dynamic Chase Camera
        const roadBounceY = Math.sin(this.elapsed * (4.5 + speedAbs * 0.45)) * Math.min(0.032, speedAbs * 0.0018) * motionMul;
        const desiredX =
          this.rover.x - fwdX * (7.6 - this.camBumpZ * 2.0 * motionMul) + rightX * this.camBumpX * 2.0 * motionMul;
        const desiredZ =
          this.rover.z - fwdZ * (7.6 - this.camBumpZ * 2.0 * motionMul) + rightZ * this.camBumpX * 2.0 * motionMul;
        const desiredY = Math.max(supportHeightAt(desiredX, desiredZ, this.rover.y + 4) + 1.35, this.rover.y + 3.25 + roadBounceY);

        const alpha = 1 - Math.exp(-9.5 * dt);
        this._vecB.set(desiredX + shakeX, desiredY + shakeY, desiredZ);
        this.camera.position.lerp(this._vecB, alpha);
        this.camera.lookAt(
          this.rover.x + fwdX * 4.5,
          this.rover.y + 1.5 + suspY + this.camBumpPitch * 2.0 * motionMul,
          this.rover.z + fwdZ * 4.5,
        );
      }

      const binoFov = this.sim.binocularsActive
        ? this.sim.binocularsZoom === 8
          ? 9.5
          : this.sim.binocularsZoom === 4
          ? 18
          : 35
        : null;
      const targetFov = binoFov ?? (camMode === 'cockpit' ? 76 : 72) + Math.min(10, speedAbs * 0.4);
      if (Math.abs(this.camera.fov - targetFov) > 0.1) {
        this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-9 * dt));
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    // 3. First-Person Inspector Camera — Smooth, Grounded Walk / Sprint / Jump / Land / Collision Animations
    const speedHoriz = Math.hypot(this.player.vx, this.player.vz);
    const speedFrac = Math.min(1, speedHoriz / (this.player.sprinting ? 10.5 : 6.2));
    const fwdX = -Math.sin(this.player.yaw);
    const fwdZ = -Math.cos(this.player.yaw);
    const rightX = Math.cos(this.player.yaw);
    const rightZ = -Math.sin(this.player.yaw);

    // Gentle idle breathing when standing still
    const idleBreathY = Math.sin(this.elapsed * 1.6) * 0.006 * (1 - speedFrac * 0.85) * motionMul;
    const idleBreathRoll = Math.cos(this.elapsed * 0.85) * 0.0018 * (1 - speedFrac * 0.85) * motionMul;

    // Smooth, steady walking & sprinting stride bob (vibration reduced ~65% for zero jitter!)
    const bobAmp = this.player.grounded
      ? Math.min(this.player.sprinting ? 0.048 : 0.028, speedHoriz * 0.0042) * motionMul
      : 0;
    const bobY = Math.sin(this.player.walkDistance * 2.2) * bobAmp;
    const bobX = Math.cos(this.player.walkDistance * 1.1) * bobAmp * 0.5;
    const walkRoll =
      this.player.grounded
        ? Math.cos(this.player.walkDistance * 1.1) * (this.player.sprinting ? 0.011 : 0.006) * speedFrac * motionMul
        : 0;
    const walkPitch =
      this.player.grounded
        ? Math.sin(this.player.walkDistance * 2.2) * (this.player.sprinting ? 0.007 : 0.0035) * speedFrac * motionMul
        : 0;

    // Strafe tilt (bank subtly into left/right strafing movement)
    const localRightVel = this.player.vx * rightX + this.player.vz * rightZ;
    const targetStrafeRoll = THREE.MathUtils.clamp(-localRightVel * 0.0024, -0.022, 0.022) * motionMul;
    this.camStrafeRoll += (targetStrafeRoll - this.camStrafeRoll) * (1 - Math.exp(-9.5 * dt));

    // Jump Takeoff Lift & Airborne Pitch Feel + Weighted Landing Crouch Dip
    const jumpLiftY = this.camJumpKick * 0.15 * motionMul;
    const airbornePitch = !this.player.grounded
      ? THREE.MathUtils.clamp(this.player.vy * 0.0068, -0.065, 0.068) * motionMul
      : 0;
    const totalLandDip = -(this.camLandDip + this.player.landingImpact * 0.18) * motionMul;

    // Directional Collision Bump Offsets
    const offsetRight = bobX + this.camBumpX * motionMul;
    const offsetFwd = this.camBumpZ * motionMul;

    this.camera.position.set(
      this.player.x + rightX * offsetRight + fwdX * offsetFwd + shakeX,
      this.player.y + this.player.eyeHeight + idleBreathY + bobY + jumpLiftY + totalLandDip + shakeY,
      this.player.z + rightZ * offsetRight + fwdZ * offsetFwd,
    );

    const animPitch =
      walkPitch +
      airbornePitch +
      this.camJumpKick * 0.055 * motionMul +
      this.camLandPitch * motionMul +
      this.camBumpPitch * motionMul +
      shakeY * 0.45;
    const animRoll =
      idleBreathRoll +
      walkRoll +
      this.camStrafeRoll +
      this.camLandRoll * motionMul +
      this.camBumpRoll * motionMul;

    this._euler.set(
      THREE.MathUtils.clamp(this.player.pitch + animPitch, -1.46, 1.46),
      this.player.yaw + shakeX * 0.45,
      THREE.MathUtils.clamp(animRoll, -0.26, 0.26),
      'YXZ',
    );
    this.camera.quaternion.setFromEuler(this._euler);

    // Smooth optical zoom when looking through Binoculars ([B], 2x / 4x / 8x)!
    const baseFov = this.sim.binocularsActive
      ? this.sim.binocularsZoom === 8
        ? 9.5
        : this.sim.binocularsZoom === 4
        ? 18
        : 35
      : this.player.sprinting
      ? 78
      : this.player.inWater
      ? 66
      : 70;
    const targetFov = baseFov + (this.sim.binocularsActive ? 0 : this.camJumpFovBoost * motionMul);
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-10 * dt));
      this.camera.updateProjectionMatrix();
    }
  }

  private updateLaptopViewmodel(dt: number): void {
    if (this.sim.activeCameraId) {
      this.laptopRaise = 0;
      this.laptopRig.group.visible = false;
      return;
    }
    const target = this.laptopOpen && !this.player.drivingRover ? 1 : 0;
    this.laptopRaise += (target - this.laptopRaise) * (1 - Math.exp(-12 * dt));
    if (this.laptopRaise < 0.01) {
      this.laptopRig.group.visible = false;
      return;
    }
    this.laptopRig.group.visible = true;
    const y = THREE.MathUtils.lerp(-0.56, -0.22, this.laptopRaise);
    const z = THREE.MathUtils.lerp(-0.35, -0.44, this.laptopRaise);
    const swayX = Math.sin(this.elapsed * 1.8) * 0.005;
    this.laptopRig.group.position.set(swayX, y, z);
    this.laptopRig.group.rotation.set(0.28 * this.laptopRaise, 0, 0);
    this.laptopRig.lidPivot.rotation.x = THREE.MathUtils.lerp(-1.45, -0.18, this.laptopRaise);
  }

  private updateWorldAnimations(dt: number): void {
    const { lightningTriggered } = this.env.updateDynamic(
      this.elapsed,
      dt,
      this.atmosphere.windStrength,
      this.camera.position.x,
      this.camera.position.z,
      this.atmosphere,
    );
    if (lightningTriggered && this.phase === 'playing') {
      this.sound.playThunder();
    }

    if (this.alpineTurbine) {
      this.alpineTurbine.rotation.z -= dt * (0.65 + this.atmosphere.windStrength * 2.2);
    }

    if (this.tropicalBoat) {
      this.tropicalBoat.position.y = 0.1 + Math.sin(this.elapsed * 1.9) * 0.12;
      this.tropicalBoat.rotation.z = Math.sin(this.elapsed * 1.4) * 0.04;
      this.tropicalBoat.rotation.x = Math.cos(this.elapsed * 1.1) * 0.03;
    }

    for (const [, rig] of this.beaconRigs) {
      rig.ring.rotation.y += dt * 1.3;
      rig.ring.rotation.x = Math.sin(this.elapsed * 1.4) * 0.35;
      rig.crystal.rotation.y -= dt * 1.8;
      rig.crystal.position.y = 3.55 + Math.sin(this.elapsed * 2.4) * 0.16;
    }

    if (this.waypointBeam.visible) {
      this.waypointBeam.rotation.y += dt * 0.9;
    }
  }

  private updateBurstParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < MAX_BURST_PARTICLES; i++) {
      const p = this.burstPool[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this._dummy.position.set(0, -100, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.burstMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const frac = 1 - p.life / p.maxLife;
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(p.life * 6, p.life * 4, 0);
      this._dummy.scale.setScalar(p.scale * frac);
      this._dummy.updateMatrix();
      this.burstMesh.setMatrixAt(i, this._dummy.matrix);
      this.burstMesh.setColorAt(i, p.color);
    }
    if (anyChanged) {
      this.burstMesh.instanceMatrix.needsUpdate = true;
      if (this.burstMesh.instanceColor) this.burstMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateAmbientParticles(dt: number, cx: number, cy: number, cz: number): void {
    const isNight = this.atmosphere.timeOfDay < 5.8 || this.atmosphere.timeOfDay > 18.8;
    const isStormRain = isNight && this.atmosphere.nightType === 'storm_gale';
    const weather = isStormRain ? 'rain' : this.atmosphere.weather;

    if (weather === 'clear' && !isNight) {
      this.ambientMesh.visible = false;
      return;
    }
    this.ambientMesh.visible = true;

    if (weather === 'rain') {
      this._color.setHex(0x88b4c4);
    } else if (weather === 'snow') {
      this._color.setHex(0xdde8f0);
    } else {
      // Eerie glowing green-pale forest spores / fireflies drifting through the dark mist!
      this._color.setHex(0x8fd6a4);
    }

    const fallSpeed = weather === 'rain' ? 14.5 : weather === 'snow' ? 2.4 : 0.25;

    for (let i = 0; i < AMBIENT_PARTICLE_COUNT; i++) {
      let px = this.ambientPositions[i * 3];
      let py = this.ambientPositions[i * 3 + 1];
      let pz = this.ambientPositions[i * 3 + 2];

      const sp = this.ambientSpeeds[i];
      const windPush = this.atmosphere.windStrength;
      py -= fallSpeed * sp * dt;
      px += (windPush * 2.1 + Math.sin(this.elapsed * 0.8 + i) * (weather === 'rain' ? 0.35 : 0.9)) * dt;
      pz += (windPush * 0.9 + Math.cos(this.elapsed * 0.7 + i * 1.3) * (weather === 'rain' ? 0.35 : 0.9)) * dt;

      if (px - cx > 20) px -= 40;
      if (px - cx < -20) px += 40;
      if (pz - cz > 20) pz -= 40;
      if (pz - cz < -20) pz += 40;
      if (py < cy - 5 || py > cy + 14) py = cy + 12;

      this.ambientPositions[i * 3] = px;
      this.ambientPositions[i * 3 + 1] = py;
      this.ambientPositions[i * 3 + 2] = pz;

      this._dummy.position.set(px, py, pz);
      this._dummy.rotation.set(this.elapsed + i, this.elapsed * 0.7, 0);
      if (weather === 'rain') {
        this._dummy.scale.set(0.35, 4.6, 0.35);
      } else {
        this._dummy.scale.setScalar(weather === 'mist' ? 1.15 : 0.9);
      }
      this._dummy.updateMatrix();
      this.ambientMesh.setMatrixAt(i, this._dummy.matrix);
      this.ambientMesh.setColorAt(i, this._color);
    }
    this.ambientMesh.instanceMatrix.needsUpdate = true;
    if (this.ambientMesh.instanceColor) this.ambientMesh.instanceColor.needsUpdate = true;
  }

  private buildContextPrompt(): string | null {
    if (this.laptopOpen || this.sim.activeCameraId) return null;

    // Inside Elevated Forest Tower-House furniture prompts!
    if (this.towerBuild && !this.player.drivingRover && this.player.y >= this.towerDeckY - 1.2) {
      const lx = this.player.x - TOWER_X;
      const lz = this.player.z - TOWER_Z;
      const distTo = (v: THREE.Vector3) => Math.hypot(lx - v.x, lz - v.z);

      if (!this.sim.hasRifle && distTo(this.towerBuild.gunRackLocal) < 2.6) {
        return 'Press E to Take Bolt-Action Hunting Rifle (12 Rounds)';
      }
      if (distTo(this.towerBuild.bedLocal) < 2.5) {
        return `Press E to Sleep in Bed (Advance to Day ${this.sim.dayNumber + 1})`;
      }
      if (distTo(this.towerBuild.freezerLocal) < 2.3) {
        return this.sim.freezerStock > 0
          ? `Press E to Take Food Ration from Freezer (${this.sim.freezerStock} left)`
          : 'Chest Freezer Empty';
      }
      if (distTo(this.towerBuild.stoveLocal) < 2.3) {
        return this.sim.rawFoodCarried > 0
          ? `Press E to Cook Hot Meal on Stove (${this.sim.rawFoodCarried} raw food)`
          : 'Cooking Stove — Grab Food from Freezer First [E]';
      }
      if (distTo(this.towerBuild.fireplaceLocal) < 2.4) {
        return this.sim.woodCarried > 0
          ? `Press E to Feed Stone Fireplace (+${this.sim.woodCarried} Firewood)`
          : `Stone Fireplace · ${this.sim.towerWoodStock} Logs · Warmth ${Math.round(this.sim.cabinWarmth)}%`;
      }
      if (distTo(this.towerBuild.radioLocal) < 2.4) {
        return 'Press E to Broadcast Park HQ Radio Report';
      }
      // Never prompt outdoor wildlife/props through solid interior cabin walls
      if (this.player.inTowerCabin) {
        return null;
      }
    }

    if (this.player.drivingRover) {
      const b = this.findTargetBeacon();
      if (b) return `Press E to Scan ${b.name}`;
      return `Press C to Switch Camera (${this.sim.roverCameraMode.toUpperCase()}) · V to Exit 4x4 Rover`;
    }

    if (this.player.heldBodyId) {
      return 'Press E to Drop · F to Throw';
    }

    // Ground-level Diesel Generator & Staircase hint
    if (this.towerBuild && this.player.y < this.towerDeckY - 4.0) {
      const genX = TOWER_X + this.towerBuild.generatorLocal.x;
      const genZ = TOWER_Z + this.towerBuild.generatorLocal.z;
      if (Math.hypot(this.player.x - genX, this.player.z - genZ) < 4.0) {
        return this.sim.fuelCansCarried > 0
          ? 'Press E to Refuel Diesel Generator (+45% Fuel)'
          : `Diesel Generator (${Math.round(this.sim.generatorFuel)}%) — Find Red Fuel Jerrycans`;
      }
      const stX = TOWER_X + this.towerBuild.stairEntryLocal.x;
      const stZ = TOWER_Z + this.towerBuild.stairEntryLocal.z;
      if (Math.hypot(this.player.x - stX, this.player.z - stZ) < 3.6) {
        return 'Walk Up Exterior Wooden Stairs to Reach Your Elevated Forest House';
      }
    }

    // Collectible Fuel / Firewood prompts
    const pickup = this.findNearbyPickup();
    if (pickup) {
      return pickup.kind === 'fuel'
        ? 'Press E to Collect Red Diesel Fuel Can'
        : 'Press E to Gather Split Firewood Bundle';
    }

    // Wildlife Inspector prompt
    const dir = this.getLookDirection(this._vecA);
    const animal = this.wildlife.findInspectTarget(
      this.player.x,
      this.player.y + this.player.eyeHeight,
      this.player.z,
      dir.x,
      dir.y,
      dir.z,
    );
    if (animal) {
      const name = SPECIES_LABELS[animal.species];
      return animal.inspected
        ? `${name} — Already Logged (${animal.healthStatus})`
        : `Press E to Inspect ${name} (${animal.healthStatus})`;
    }

    const beacon = this.findTargetBeacon();
    if (beacon) return `Press E to Scan ${beacon.name}`;

    if (Math.hypot(this.player.x - this.rover.x, this.player.z - this.rover.z) < 6.0) {
      return 'Press V to Drive Company 4x4 Rover';
    }

    const prop = this.findTargetProp();
    if (prop) {
      const label =
        prop.kind === 'crate'
          ? 'Supply Crate'
          : prop.kind === 'barrel'
          ? 'Steel Barrel'
          : prop.kind === 'boulder'
          ? 'Boulder'
          : 'Survey Orb';
      return `Press E to Grab ${label} · F to Blast`;
    }
    return null;
  }

  private emitHud(): void {
    const px = this.player.drivingRover ? this.rover.x : this.player.x;
    const py = this.player.drivingRover ? this.rover.y : this.player.y;
    const pz = this.player.drivingRover ? this.rover.z : this.player.z;
    const biome = dominantBiomeAt(px, pz);
    const speedMs = this.player.drivingRover
      ? Math.abs(this.rover.speed)
      : Math.hypot(this.player.vx, this.player.vz);

    let heldPropLabel: string | null = null;
    if (this.player.heldBodyId) {
      const b = this.bodies.find((item) => item.id === this.player.heldBodyId);
      if (b) heldPropLabel = b.kind;
    }

    this.onHudUpdate({
      phase: this.phase,
      biome,
      biomeLabel: BIOME_LABELS[biome],
      x: Math.round(px),
      y: Math.round(py),
      z: Math.round(pz),
      yaw: this.player.drivingRover ? this.rover.yaw : this.player.yaw,
      speedKmh: Math.round(speedMs * 3.6),
      stamina: Math.round(this.player.stamina),
      inWater: this.player.inWater,
      drivingRover: this.player.drivingRover,
      inTowerCabin: Boolean(this.player.inTowerCabin),
      heldPropLabel,
      contextPrompt: this.buildContextPrompt(),
      beacons: this.beacons.map((b) => ({ ...b })),
      scannedCount: this.beacons.filter((b) => b.scanned).length,
      propCount: this.bodies.length,
      distanceTraveled: Math.round(this.distanceTraveled),
      elapsedSeconds: Math.round(this.elapsedPlaySeconds),
      interactionsCount: this.interactionsCount,
      roverX: this.rover.x,
      roverZ: this.rover.z,
      roverYaw: this.rover.yaw,
      waypoint: this.waypoint ? { ...this.waypoint } : null,
      pointerLocked: this.pointerLocked,
      laptopOpen: this.laptopOpen,
      timeOfDay: this.atmosphere.timeOfDay,
      windStrength: this.atmosphere.windStrength,
      nightType: this.sim.nightType,
      dayNumber: this.sim.dayNumber,
      generatorFuel: Math.round(this.sim.generatorFuel),
      generatorRunning: this.sim.generatorRunning,
      fuelCansCarried: this.sim.fuelCansCarried,
      woodCarried: this.sim.woodCarried,
      towerWoodStock: this.sim.towerWoodStock,
      cabinWarmth: Math.round(this.sim.cabinWarmth),
      hunger: Math.round(this.sim.hunger),
      rawFoodCarried: this.sim.rawFoodCarried,
      freezerStock: this.sim.freezerStock,
      hasRifle: this.sim.hasRifle,
      rifleEquipped: this.sim.rifleEquipped,
      rifleAmmo: this.sim.rifleAmmo,
      binocularsActive: this.sim.binocularsActive,
      binocularsZoom: this.sim.binocularsZoom,
      roverCameraMode: this.sim.roverCameraMode,
      anomaliesActive: this.sim.anomaliesActive,
      flashlightOn: this.sim.flashlightOn,
      discoveredLocations: [...this.sim.discoveredLocations],
      animals: this.wildlife.getRecords(),
      inspectedCount: this.sim.inspectedAnimalIds.length,
      radioMessages: [...this.sim.radioMessages],
      activeRadioBanner: this.sim.activeRadioBanner ? { ...this.sim.activeRadioBanner } : null,
      activeCameraId: this.sim.activeCameraId,
      cameraNightVision: this.sim.cameraNightVision,
      objectiveText: this.sim.objectiveText,
      qualityMode: this.qualityMode,
      graphics: { ...this.graphics },
      fps: this.currentFps,
    });
  }

  public getDebugState() {
    return {
      phase: this.phase,
      player: { ...this.player },
      rover: { ...this.rover },
      sim: {
        dayNumber: this.sim.dayNumber,
        anomaliesActive: this.sim.anomaliesActive,
        hasRifle: this.sim.hasRifle,
        rifleEquipped: this.sim.rifleEquipped,
        rifleAmmo: this.sim.rifleAmmo,
        binocularsActive: this.sim.binocularsActive,
        binocularsZoom: this.sim.binocularsZoom,
        roverCameraMode: this.sim.roverCameraMode,
      },
    };
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('dblclick', this.onDoubleClick);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onOrientationChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    this.sound.dispose();
    this.wildlife.dispose();
    this.env.dispose();
    this.textures.dispose();
    this.burstMesh.geometry.dispose();
    (this.burstMesh.material as THREE.Material).dispose();
    this.ambientMesh.geometry.dispose();
    (this.ambientMesh.material as THREE.Material).dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
