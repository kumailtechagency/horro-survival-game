import { useEffect, useRef, useState } from 'react';
import { CctvOverlay } from './components/CctvOverlay';
import { FieldLaptopModal, LaptopTab } from './components/FieldLaptopModal';
import { GameHud } from './components/GameHud';
import { GraphicsSettingsModal } from './components/GraphicsSettingsModal';
import { MobileControls } from './components/MobileControls';
import { RotateDeviceOverlay } from './components/RotateDeviceOverlay';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { createInitialSimulatorState } from './game/simulator';
import { AtmosphereConfig, GraphicsSettings, HudSnapshot, PhysicsConfig, PropKind } from './game/types';
import { GRAPHICS_PRESET_CONFIGS, WorldEngine } from './game/worldEngine';
import { BIOME_LABELS, LANDMARKS } from './game/worldMath';

const initialSim = createInitialSimulatorState();

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  biome: 'redwood',
  biomeLabel: BIOME_LABELS.redwood,
  x: -76,
  y: 3,
  z: 20,
  yaw: -1.48,
  speedKmh: 0,
  stamina: 100,
  inWater: false,
  drivingRover: false,
  inTowerCabin: false,
  heldPropLabel: null,
  contextPrompt: null,
  beacons: LANDMARKS.filter((l) => l.isBeacon).map((l) => ({
    id: l.id,
    name: l.name,
    biome: l.biome,
    x: l.x,
    z: l.z,
    scanned: false,
  })),
  scannedCount: 0,
  propCount: 13,
  distanceTraveled: 0,
  elapsedSeconds: 0,
  interactionsCount: 0,
  roverX: -74.5,
  roverZ: 18,
  roverYaw: -1.57,
  waypoint: null,
  pointerLocked: false,
  laptopOpen: false,
  timeOfDay: 20.1,
  windStrength: 1.15,
  nightType: initialSim.nightType,
  dayNumber: initialSim.dayNumber,
  generatorFuel: initialSim.generatorFuel,
  generatorRunning: initialSim.generatorRunning,
  fuelCansCarried: initialSim.fuelCansCarried,
  woodCarried: initialSim.woodCarried,
  towerWoodStock: initialSim.towerWoodStock,
  cabinWarmth: initialSim.cabinWarmth,
  hunger: initialSim.hunger,
  rawFoodCarried: initialSim.rawFoodCarried,
  freezerStock: initialSim.freezerStock,
  hasRifle: initialSim.hasRifle,
  rifleEquipped: initialSim.rifleEquipped,
  rifleAmmo: initialSim.rifleAmmo,
  binocularsActive: initialSim.binocularsActive,
  binocularsZoom: initialSim.binocularsZoom,
  roverCameraMode: initialSim.roverCameraMode,
  anomaliesActive: initialSim.anomaliesActive,
  flashlightOn: initialSim.flashlightOn,
  discoveredLocations: initialSim.discoveredLocations,
  animals: [],
  inspectedCount: 0,
  radioMessages: initialSim.radioMessages,
  activeRadioBanner: initialSim.activeRadioBanner,
  activeCameraId: null,
  cameraNightVision: false,
  objectiveText: initialSim.objectiveText,
  qualityMode: 'balanced',
  graphics: { ...GRAPHICS_PRESET_CONFIGS.medium },
  fps: 60,
};

function readViewport() {
  if (typeof window === 'undefined') return { w: 1280, h: 720 };
  return { w: window.innerWidth, h: window.innerHeight };
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WorldEngine | null>(null);
  const userToggledTouchRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [graphicsOpen, setGraphicsOpen] = useState(false);
  const [portraitBypassed, setPortraitBypassed] = useState(false);
  const [viewport, setViewport] = useState(readViewport);
  const [laptopInitialTab, setLaptopInitialTab] = useState<LaptopTab>('map');
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.innerWidth < 820 ||
      window.innerHeight <= 520
    );
  });
  const [atmosphere, setAtmosphere] = useState<AtmosphereConfig>({
    timeOfDay: 20.1,
    weather: 'mist',
    preset: 'night',
    autoDayNight: true,
    daySpeed: 1.15,
    windStrength: 1.15,
    nightType: 'clear_moon',
  });
  const [physicsConfig, setPhysicsConfig] = useState<PhysicsConfig>({
    gravityScale: 1,
    bounciness: 1,
    timeScale: 1,
  });

  // Track live smartphone rotation (portrait vs horizontal landscape)
  useEffect(() => {
    const syncViewport = () => {
      const next = readViewport();
      setViewport(next);
      const compactLandscape = next.w > next.h && next.h <= 520;
      const portraitPhone = next.h > next.w && next.w <= 920;
      if (!portraitPhone) {
        setPortraitBypassed(false);
      }
      if (!userToggledTouchRef.current && (compactLandscape || portraitPhone)) {
        setTouchEnabled(true);
      }
    };
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, []);

  const isPortraitPhone = viewport.h > viewport.w && viewport.w <= 920;
  const isCompactLandscape = viewport.w > viewport.h && viewport.h <= 520;

  // Request Fullscreen + native Android Landscape Orientation Lock (graceful fallback on iOS/desktop)
  const requestLandscapeFullscreen = async () => {
    try {
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && rootEl.requestFullscreen) {
        await rootEl.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked inside embedded preview iframes — ignore safely
    }
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
      }
    } catch {
      // Orientation lock requires fullscreen/mobile browser support — ignore safely
    }
  };

  // Mount WebGLRenderer & WorldEngine exactly once in isolated ref container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new WorldEngine(
      mount,
      (snapshot) => {
        setHud(snapshot);
      },
      autostart,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => {
    if (touchEnabled || isCompactLandscape || isPortraitPhone) {
      void requestLandscapeFullscreen();
    }
    engineRef.current?.startGame();
  };
  const handlePause = () => {
    setGraphicsOpen(false);
    engineRef.current?.pauseGame();
  };
  const handleResume = () => engineRef.current?.resumeGame();
  const handleRestart = () => {
    setGraphicsOpen(false);
    engineRef.current?.restartGame();
  };
  const handleReturnTitle = () => {
    setGraphicsOpen(false);
    engineRef.current?.returnToTitle();
  };
  const handleToggleLaptop = () => {
    setGraphicsOpen(false);
    setLaptopInitialTab('map');
    engineRef.current?.toggleLaptop();
  };
  const handleOpenMapTab = () => {
    setGraphicsOpen(false);
    setLaptopInitialTab('map');
    engineRef.current?.setLaptopOpen(true);
  };
  const handleOpenGraphics = () => {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    engineRef.current?.setLaptopOpen(false);
    setGraphicsOpen(true);
  };
  const handleCloseLaptop = () => engineRef.current?.setLaptopOpen(false);
  const handleRequestPointerLock = () => engineRef.current?.requestPointerLock();
  const handleToggleFlashlight = () => engineRef.current?.toggleFlashlight();
  const handleDismissRadio = () => engineRef.current?.dismissRadioBanner();
  const handleRequestRadio = () => engineRef.current?.requestRadioBroadcast();

  const handleToggleMute = () => {
    if (!engineRef.current) return;
    setMuted(engineRef.current.toggleMute());
  };

  const handleToggleTouch = () => {
    userToggledTouchRef.current = true;
    setTouchEnabled((v) => !v);
  };

  const handleTeleport = (x: number, z: number) => engineRef.current?.teleportTo(x, z);
  const handleSetWaypoint = (wp: { x: number; z: number; name: string } | null) =>
    engineRef.current?.setWaypoint(wp);
  const handleSelectCamera = (camId: string) => engineRef.current?.setActiveCamera(camId);
  const handleExitCamera = () => engineRef.current?.setActiveCamera(null);
  const handlePanCamera = (delta: number) => engineRef.current?.panCamera(delta);
  const handleToggleNightVision = () => engineRef.current?.toggleCameraNightVision();
  const handleUpdateGraphics = (next: GraphicsSettings) => engineRef.current?.setGraphicsSettings(next);

  const handleUpdateAtmosphere = (cfg: AtmosphereConfig) => {
    setAtmosphere(cfg);
    engineRef.current?.setAtmosphere(cfg);
  };

  const handleUpdatePhysics = (cfg: PhysicsConfig) => {
    setPhysicsConfig(cfg);
    engineRef.current?.setPhysicsConfig(cfg);
  };

  const handleSpawnProp = (kind: PropKind) => engineRef.current?.spawnPropInFront(kind);
  const handleRecallRover = () => engineRef.current?.recallRover();

  const inCctv = hud.phase === 'playing' && Boolean(hud.activeCameraId);
  const showRotatePrompt = isPortraitPhone && !portraitBypassed;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b110d]">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={canvasMountRef}
        data-testid="world-canvas"
        className="absolute inset-0 w-full h-full"
      />

      {/* Game Shell Overlays */}
      {hud.phase === 'title' && <TitleOverlay onStart={handleStart} />}

      {hud.phase === 'playing' && !inCctv && (
        <GameHud
          hud={hud}
          muted={muted}
          touchEnabled={touchEnabled}
          isCompactLandscape={isCompactLandscape}
          onToggleLaptop={handleToggleLaptop}
          onOpenMapTab={handleOpenMapTab}
          onOpenGraphics={handleOpenGraphics}
          onRequestFullscreen={() => void requestLandscapeFullscreen()}
          onToggleFlashlight={handleToggleFlashlight}
          onToggleBinoculars={() => engineRef.current?.toggleBinoculars()}
          onCycleBinocularsZoom={() => engineRef.current?.cycleBinocularsZoom(1)}
          onToggleRifle={() => engineRef.current?.toggleRifle()}
          onFireRifle={() => engineRef.current?.fireRifle()}
          onCycleRoverCamera={() => engineRef.current?.cycleRoverCamera()}
          onToggleTouch={handleToggleTouch}
          onDismissRadio={handleDismissRadio}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onRequestPointerLock={handleRequestPointerLock}
        />
      )}

      {hud.phase === 'playing' && !inCctv && !hud.laptopOpen && !graphicsOpen && !showRotatePrompt && touchEnabled && (
        <MobileControls
          drivingRover={hud.drivingRover}
          flashlightOn={hud.flashlightOn}
          hasContextPrompt={Boolean(hud.contextPrompt)}
          hasRifle={hud.hasRifle}
          rifleEquipped={hud.rifleEquipped}
          binocularsActive={hud.binocularsActive}
          onMove={(fwd, right, sprint) => engineRef.current?.setTouchMove(fwd, right, sprint)}
          onLook={(dx, dy) => engineRef.current?.applyTouchLook(dx, dy)}
          onJump={() => engineRef.current?.triggerJump()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onFlashlight={handleToggleFlashlight}
          onToggleRover={() => engineRef.current?.toggleRover()}
          onCycleRoverCamera={() => engineRef.current?.cycleRoverCamera()}
          onToggleBinoculars={() => engineRef.current?.toggleBinoculars()}
          onToggleRifle={() => engineRef.current?.toggleRifle()}
          onFireRifle={() => engineRef.current?.fireRifle()}
          onBlast={() => engineRef.current?.triggerBlast()}
        />
      )}

      {inCctv && (
        <CctvOverlay
          hud={hud}
          onSelectCamera={handleSelectCamera}
          onPan={handlePanCamera}
          onToggleNightVision={handleToggleNightVision}
          onExit={handleExitCamera}
        />
      )}

      {hud.phase === 'playing' && hud.laptopOpen && (
        <FieldLaptopModal
          hud={hud}
          initialTab={laptopInitialTab}
          atmosphere={atmosphere}
          physicsConfig={physicsConfig}
          onClose={handleCloseLaptop}
          onTeleport={handleTeleport}
          onSetWaypoint={handleSetWaypoint}
          onSelectCamera={handleSelectCamera}
          onRequestRadio={handleRequestRadio}
          onUpdateGraphics={handleUpdateGraphics}
          onOpenGraphicsModal={handleOpenGraphics}
          onUpdateAtmosphere={handleUpdateAtmosphere}
          onUpdatePhysics={handleUpdatePhysics}
          onSpawnProp={handleSpawnProp}
          onRecallRover={handleRecallRover}
        />
      )}

      {hud.phase === 'playing' && graphicsOpen && (
        <GraphicsSettingsModal
          graphics={hud.graphics}
          fps={hud.fps}
          onUpdate={handleUpdateGraphics}
          onClose={() => setGraphicsOpen(false)}
        />
      )}

      {(hud.phase === 'paused' || hud.phase === 'gameover') && (
        <StatusModal
          hud={hud}
          onResume={handleResume}
          onRestart={handleRestart}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {/* Portrait Smartphone Guard: prompts horizontal landscape play like a racing game */}
      {showRotatePrompt && (
        <RotateDeviceOverlay
          onRequestLandscape={() => void requestLandscapeFullscreen()}
          onContinuePortrait={() => setPortraitBypassed(true)}
        />
      )}
    </main>
  );
}
