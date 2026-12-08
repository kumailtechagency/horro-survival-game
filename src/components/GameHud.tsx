import { NIGHT_TYPE_LABELS, formatGameClock } from '../game/simulator';
import { HudSnapshot } from '../game/types';
import { BIOME_ACCENTS } from '../game/worldMath';
import { MinimapCanvas } from './MinimapCanvas';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  touchEnabled: boolean;
  isCompactLandscape: boolean;
  onToggleLaptop: () => void;
  onOpenMapTab: () => void;
  onOpenGraphics: () => void;
  onRequestFullscreen: () => void;
  onToggleFlashlight: () => void;
  onToggleBinoculars: () => void;
  onCycleBinocularsZoom: () => void;
  onToggleRifle: () => void;
  onFireRifle: () => void;
  onCycleRoverCamera: () => void;
  onToggleTouch: () => void;
  onDismissRadio: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRequestPointerLock: () => void;
}

function getCardinalHeading(yawRad: number): string {
  const deg = (((-yawRad * 180) / Math.PI) % 360 + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return `${dirs[Math.round(deg / 45) % 8]} ${String(Math.round(deg)).padStart(3, '0')}°`;
}

export function GameHud({
  hud,
  muted,
  touchEnabled,
  isCompactLandscape,
  onToggleLaptop,
  onOpenMapTab,
  onOpenGraphics,
  onRequestFullscreen,
  onToggleFlashlight,
  onToggleBinoculars,
  onCycleBinocularsZoom,
  onToggleRifle,
  onFireRifle,
  onCycleRoverCamera,
  onToggleTouch,
  onDismissRadio,
  onToggleMute,
  onPause,
  onRequestPointerLock,
}: GameHudProps) {
  const accent = BIOME_ACCENTS[hud.biome];
  const waypointDist = hud.waypoint
    ? Math.round(Math.hypot(hud.waypoint.x - hud.x, hud.waypoint.z - hud.z))
    : null;
  const isNight = hud.timeOfDay < 5.8 || hud.timeOfDay > 18.8;
  const landscapeTouch = touchEnabled && isCompactLandscape;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Optical Dual-Lens Binoculars Rangefinder Overlay (rendered behind HUD telemetry bars) */}
      {!hud.laptopOpen && hud.binocularsActive && (
        <div
          data-testid="binoculars-overlay"
          className="fixed inset-0 z-0 pointer-events-none flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at 38% 50%, transparent 19%, rgba(4, 9, 6, 0.90) 35%), radial-gradient(circle at 62% 50%, transparent 19%, rgba(4, 9, 6, 0.90) 35%)',
          }}
        >
          <div className="relative w-56 h-36 flex items-center justify-center">
            <div className="absolute inset-x-0 top-1/2 h-[1px] bg-[#6ef2b4]/45" />
            <div className="absolute inset-y-0 left-1/2 w-[1px] bg-[#6ef2b4]/45" />
            <div className="w-8 h-8 rounded-full border border-[#6ef2b4]/75" />
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleBinocularsZoom();
            }}
            className="pointer-events-auto fixed bottom-20 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-sm font-mono text-xs font-bold tracking-widest text-[#8ff7c8] cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(8, 16, 12, 0.9)', border: '1px solid rgba(110, 242, 180, 0.5)' }}
          >
            ZOOM {hud.binocularsZoom}X · [Z / CLICK] · [B] EXIT
          </button>
        </div>
      )}

      {/* Top-Left Side Minimap for Horizontal Smartphone Landscape (like GTA/Racing Games) */}
      {landscapeTouch && (
        <div
          data-testid="side-minimap"
          className="fixed top-2.5 left-3 flex flex-col gap-1 pointer-events-auto"
          style={{ paddingLeft: 'env(safe-area-inset-left)' }}
        >
          <div
            className="p-1 rounded-sm"
            style={{ backgroundColor: 'rgba(10, 16, 12, 0.88)', border: '1px solid rgba(102, 132, 112, 0.45)' }}
          >
            <div className="flex items-center justify-between px-0.5 pb-0.5 text-[9px] font-mono">
              <span className="text-[#eef2ec] font-semibold">MAP</span>
              <span className="text-[#63f59b] tabular-nums">{hud.fps} FPS</span>
            </div>
            <div onClick={onOpenMapTab} title="Tap map to open full park map & drop pins">
              <MinimapCanvas
                size={84}
                playerX={hud.x}
                playerZ={hud.z}
                playerYaw={hud.yaw}
                roverX={hud.roverX}
                roverZ={hud.roverZ}
                beacons={hud.beacons}
                discoveredLocations={hud.discoveredLocations}
                waypoint={hud.waypoint}
              />
            </div>
            <div className="mt-0.5 flex items-center justify-between text-[9px] font-mono text-[#b8cbbd] px-0.5">
              <span>{hud.drivingRover ? '4x4' : getCardinalHeading(hud.yaw).split(' ')[0]}</span>
              <span className="tabular-nums text-[#f0c76b]">{hud.speedKmh} km/h</span>
            </div>
          </div>
        </div>
      )}

      {/* Top-Left Compact Inspector Survival Status & Radio Dispatch Toast */}
      <div
        className={`fixed flex flex-col gap-1 ${
          landscapeTouch
            ? 'top-2.5 left-[110px] max-w-[270px]'
            : touchEnabled
            ? 'top-14 left-3 max-w-[calc(100vw-138px)] sm:top-4 sm:left-4 sm:max-w-[330px]'
            : 'top-14 left-3 right-3 sm:right-auto sm:top-4 sm:left-4 sm:max-w-[330px] sm:gap-2'
        }`}
      >
        <div
          className={`rounded-sm flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[#dce6df] ${
            landscapeTouch ? 'px-2 py-1 text-[10px]' : 'px-2.5 sm:px-3 py-1.5 text-[11px] sm:gap-x-3'
          }`}
          style={{ backgroundColor: 'rgba(11, 17, 13, 0.84)', border: '1px solid rgba(102, 132, 112, 0.34)' }}
        >
          <span className={hud.generatorFuel < 25 ? 'text-[#ff6a5e] font-bold' : 'text-[#66e596]'}>
            GEN {hud.generatorFuel}%
          </span>
          <span className={hud.cabinWarmth < 35 ? 'text-[#72b5ff]' : 'text-[#f0c76b]'}>
            WARM {hud.cabinWarmth}%
          </span>
          <span className={hud.hunger < 35 ? 'text-[#ff8a65] font-bold' : 'text-[#9de0b5]'}>
            FOOD {hud.hunger}%{hud.rawFoodCarried > 0 ? ` (+${hud.rawFoodCarried})` : ''}
          </span>
          <span className="text-[#d9b382]">WOOD {hud.woodCarried}/{hud.towerWoodStock}</span>
          {hud.anomaliesActive && (
            <span className="text-[#ff6b6b] font-bold tracking-wider">ANOMALIES ACTIVE</span>
          )}
        </div>

        <div
          className={`rounded-sm text-[#d9e5dc] leading-snug ${
            landscapeTouch ? 'px-2 py-0.5 text-[10px] truncate' : 'px-2.5 py-1 text-[11px]'
          }`}
          style={{ backgroundColor: 'rgba(11, 17, 13, 0.76)' }}
        >
          <span className="font-mono text-[#e5a93c] mr-1.5">DAY {hud.dayNumber}</span>
          {hud.objectiveText}
        </div>

        {/* Live Park HQ Radio Dispatch Banner */}
        {hud.activeRadioBanner && (
          <div
            className={`rounded-sm pointer-events-auto ${landscapeTouch ? 'p-1.5' : 'p-2.5'}`}
            style={{
              backgroundColor: 'rgba(12, 20, 15, 0.92)',
              border: hud.activeRadioBanner.urgent
                ? '1px solid rgba(255, 92, 82, 0.7)'
                : '1px solid rgba(229, 169, 60, 0.55)',
            }}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
              <span className={hud.activeRadioBanner.urgent ? 'text-[#ff7066] font-bold' : 'text-[#e5a93c] font-bold'}>
                {hud.activeRadioBanner.sender} · {hud.activeRadioBanner.timestamp}
              </span>
              <button
                type="button"
                tabIndex={-1}
                onClick={onDismissRadio}
                className="text-[#9cb3a4] hover:text-[#ffffff] cursor-pointer px-1"
                aria-label="Dismiss radio message"
              >
                ×
              </button>
            </div>
            <div className={`font-semibold text-[#eef2ec] mt-0.5 ${landscapeTouch ? 'text-[11px] truncate' : 'text-xs'}`}>
              {hud.activeRadioBanner.title}
            </div>
            {!landscapeTouch && (
              <p className="text-[11px] text-[#bfd0c4] mt-0.5 leading-snug">
                {hud.activeRadioBanner.body}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Top-Center Compass, Biome, Live Clock & Active GPS Pin (Desktop) */}
      {!landscapeTouch && (
        <div className="hidden lg:flex fixed top-[62px] left-1/2 -translate-x-1/2 flex-col items-center">
          <div
            className="px-3.5 py-1.5 rounded-sm flex items-center gap-2.5 text-xs font-mono tracking-wider whitespace-nowrap"
            style={{ backgroundColor: 'rgba(11, 17, 13, 0.78)', border: '1px solid rgba(102, 132, 112, 0.22)' }}
          >
            <span className="font-semibold text-[#eef2ec] tabular-nums">
              {getCardinalHeading(hud.yaw)}
            </span>
            <span className="text-[#62786a]" aria-hidden="true">/</span>
            <span className="font-sans font-semibold tracking-normal" style={{ color: accent }}>
              {hud.biomeLabel}
            </span>
            <span className="text-[#62786a]" aria-hidden="true">/</span>
            <span className="text-[#f0c76b] tabular-nums">
              Day {hud.dayNumber} · {formatClock24(hud.timeOfDay)}
            </span>
            {isNight && (
              <>
                <span className="text-[#62786a]" aria-hidden="true">/</span>
                <span className="text-[#c5a8ff]">{NIGHT_TYPE_LABELS[hud.nightType]}</span>
              </>
            )}
          </div>

          {hud.waypoint && waypointDist !== null && (
            <div className="mt-1.5 text-xs font-mono text-[#f5be4f] hud-shadow tabular-nums">
              PIN · {hud.waypoint.name} · {waypointDist}m
            </div>
          )}
        </div>
      )}

      {/* Top-Right Compact Utility Buttons (including 1-Tap Graphics Settings & Fullscreen) */}
      <div
        className={`fixed flex items-center pointer-events-auto ${
          landscapeTouch ? 'top-2.5 right-3 gap-1.5' : 'top-3 right-3 sm:top-4 sm:right-4 gap-1.5 sm:gap-2'
        }`}
        style={{ paddingRight: 'env(safe-area-inset-right)' }}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-label="Graphics Settings"
          title="Graphics & Camera Settings"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenGraphics();
          }}
          className={`${
            landscapeTouch ? 'h-8 px-2 text-[11px]' : 'h-9 sm:h-10 px-2.5 sm:px-3 text-xs'
          } flex items-center gap-1.5 rounded-sm font-semibold text-[#eef2ec] hover:bg-[#233328] transition-colors cursor-pointer whitespace-nowrap`}
          style={{ backgroundColor: 'rgba(13, 20, 16, 0.84)', border: '1px solid rgba(102, 168, 126, 0.45)' }}
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#66e596]" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
          </svg>
          <span>Graphics</span>
        </button>

        {hud.drivingRover && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Switch Rover Camera"
            title="Switch Rover Camera [C]"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleRoverCamera();
            }}
            className={`${
              landscapeTouch ? 'h-8 px-2 text-[11px]' : 'h-9 sm:h-10 px-2.5 sm:px-3 text-xs'
            } flex items-center gap-1.5 rounded-sm font-semibold text-[#eef2ec] hover:bg-[#233328] transition-colors cursor-pointer whitespace-nowrap`}
            style={{ backgroundColor: 'rgba(13, 20, 16, 0.86)', border: '1px solid rgba(102, 210, 142, 0.5)' }}
          >
            <span className="uppercase">{hud.roverCameraMode}</span>
            {!landscapeTouch && <span className="hidden sm:inline font-mono text-[10px] text-[#66e596]">[C]</span>}
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle Binoculars"
          title="Binoculars [B]"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleBinoculars();
          }}
          className={`${
            landscapeTouch ? 'h-8 px-2 text-[11px]' : 'h-9 sm:h-10 px-2.5 sm:px-3 text-xs'
          } flex items-center gap-1.5 rounded-sm font-semibold transition-colors cursor-pointer whitespace-nowrap`}
          style={{
            backgroundColor: hud.binocularsActive ? '#56c2ff' : 'rgba(13, 20, 16, 0.82)',
            color: hud.binocularsActive ? '#0a141a' : '#eef2ec',
            border: '1px solid rgba(86, 194, 255, 0.45)',
          }}
        >
          <span>{hud.binocularsActive ? `${hud.binocularsZoom}x` : 'Binocs'}</span>
          {!landscapeTouch && <span className="hidden sm:inline font-mono text-[10px]">[B]</span>}
        </button>

        {hud.hasRifle && !hud.drivingRover && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle Hunting Rifle"
            title="Hunting Rifle [G]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleRifle();
            }}
            className={`${
              landscapeTouch ? 'h-8 px-2 text-[11px]' : 'h-9 sm:h-10 px-2.5 sm:px-3 text-xs'
            } flex items-center gap-1.5 rounded-sm font-semibold transition-colors cursor-pointer whitespace-nowrap`}
            style={{
              backgroundColor: hud.rifleEquipped ? '#d97834' : 'rgba(13, 20, 16, 0.82)',
              color: hud.rifleEquipped ? '#111612' : '#eef2ec',
              border: '1px solid rgba(217, 120, 52, 0.5)',
            }}
          >
            <span>Rifle ({hud.rifleAmmo})</span>
            {!landscapeTouch && <span className="hidden sm:inline font-mono text-[10px]">[G]</span>}
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle Flashlight"
          title="Flashlight [T]"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleFlashlight();
          }}
          className={`${
            landscapeTouch ? 'h-8 px-2 text-[11px]' : 'h-9 sm:h-10 px-2.5 sm:px-3 text-xs'
          } flex items-center gap-1.5 rounded-sm font-semibold transition-colors cursor-pointer whitespace-nowrap`}
          style={{
            backgroundColor: hud.flashlightOn ? '#e5a93c' : 'rgba(13, 20, 16, 0.82)',
            color: hud.flashlightOn ? '#111813' : '#eef2ec',
            border: '1px solid rgba(229, 169, 60, 0.45)',
          }}
        >
          <span>Torch</span>
          {!landscapeTouch && <span className="hidden sm:inline font-mono text-[10px]">[T]</span>}
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle Mobile Touch Controls"
          title="Touch Controls (Android / Tablet)"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleTouch();
          }}
          className={`${
            landscapeTouch ? 'h-8 px-2 text-[11px]' : 'h-9 sm:h-10 px-2.5 text-xs'
          } flex items-center justify-center rounded-sm font-semibold transition-colors cursor-pointer whitespace-nowrap`}
          style={{
            backgroundColor: touchEnabled ? '#4ca66b' : 'rgba(13, 20, 16, 0.82)',
            color: touchEnabled ? '#0d1510' : '#dce6df',
            border: '1px solid rgba(110, 136, 118, 0.35)',
          }}
        >
          Touch
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Open Field Laptop"
          title="Field Laptop [L]"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleLaptop();
          }}
          className={`${
            landscapeTouch ? 'h-8 px-2 text-[11px]' : 'h-9 sm:h-10 px-2.5 sm:px-3 text-xs'
          } flex items-center gap-1.5 rounded-sm font-semibold text-[#eef2ec] hover:bg-[#233328] transition-colors cursor-pointer whitespace-nowrap`}
          style={{ backgroundColor: 'rgba(13, 20, 16, 0.84)', border: '1px solid rgba(229, 169, 60, 0.5)' }}
        >
          <span>Laptop</span>
          {!landscapeTouch && <span className="hidden sm:inline font-mono text-[10px] text-[#e5a93c]">[L]</span>}
        </button>

        {touchEnabled && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Enter Fullscreen Landscape"
            title="Fullscreen Landscape"
            onClick={(e) => {
              e.currentTarget.blur();
              onRequestFullscreen();
            }}
            className={`${
              landscapeTouch ? 'w-8 h-8' : 'w-9 h-9 sm:w-10 sm:h-10'
            } flex items-center justify-center rounded-sm text-[#dce6df] hover:bg-[#233328] transition-colors cursor-pointer`}
            style={{ backgroundColor: 'rgba(13, 20, 16, 0.82)', border: '1px solid rgba(110, 136, 118, 0.28)' }}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3" />
            </svg>
          </button>
        )}

        {!landscapeTouch && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            title="Toggle Mute [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="hidden sm:flex w-10 h-10 items-center justify-center rounded-sm text-[#dce6df] hover:bg-[#233328] transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(13, 20, 16, 0.82)', border: '1px solid rgba(110, 136, 118, 0.28)' }}
          >
            {muted ? (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13" />
              </svg>
            )}
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          aria-label="Pause Game"
          title="Pause [P]"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className={`${
            landscapeTouch ? 'w-8 h-8' : 'w-9 h-9 sm:w-10 sm:h-10'
          } flex items-center justify-center rounded-sm text-[#dce6df] hover:bg-[#233328] transition-colors cursor-pointer`}
          style={{ backgroundColor: 'rgba(13, 20, 16, 0.82)', border: '1px solid rgba(110, 136, 118, 0.28)' }}
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
            <rect x="6" y="5" width="4" height="14" rx="0.5" />
            <rect x="14" y="5" width="4" height="14" rx="0.5" />
          </svg>
        </button>
      </div>

      {/* Exact Center First-Person / Rifle Reticle & Contextual Action Cue */}
      {!hud.laptopOpen && !hud.drivingRover && !hud.binocularsActive && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
          {hud.rifleEquipped ? (
            <div className="relative w-7 h-7 flex items-center justify-center">
              <div className="absolute inset-x-0 top-1/2 h-[1.5px] bg-[#e5a93c]/85" />
              <div className="absolute inset-y-0 left-1/2 w-[1.5px] bg-[#e5a93c]/85" />
              <div className="w-2 h-2 rounded-full border border-[#f5d28b]" />
            </div>
          ) : (
            <div
              className={`rounded-full transition-transform duration-150 ${
                hud.contextPrompt ? 'w-3 h-3 border-2 border-[#e5a93c]' : 'w-1.5 h-1.5 bg-[#f4f7f2]'
              }`}
              style={{ boxShadow: '0 0 4px rgba(0,0,0,0.85)' }}
            />
          )}
        </div>
      )}

      {!hud.laptopOpen && !hud.binocularsActive && hud.contextPrompt && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-sm text-xs font-medium text-[#f4f7f2] tracking-wide text-center max-w-[90vw] ${
            landscapeTouch ? 'top-[62%]' : 'top-[56%]'
          }`}
          style={{ backgroundColor: 'rgba(10, 16, 12, 0.86)', border: '1px solid rgba(229, 169, 60, 0.45)' }}
        >
          {hud.contextPrompt}
        </div>
      )}

      {/* Always-Visible Side Minimap: Bottom-Left on Desktop, Top-Right on Portrait/Tablet Touch */}
      {!touchEnabled ? (
        <div
          data-testid="side-minimap"
          className="fixed bottom-4 left-4 flex flex-col gap-2 pointer-events-auto"
        >
          <div
            className="p-1.5 rounded-sm"
            style={{ backgroundColor: 'rgba(10, 16, 12, 0.88)', border: '1px solid rgba(102, 132, 112, 0.4)' }}
          >
            <div className="flex items-center justify-between px-0.5 pb-1 text-[10px] font-mono text-[#9db4a5]">
              <span className="text-[#eef2ec] font-semibold tracking-wider">SIDE MAP</span>
              <span>Click to Pin</span>
            </div>
            <div onClick={onOpenMapTab} title="Click map to open Field Laptop & drop pins">
              <MinimapCanvas
                size={148}
                playerX={hud.x}
                playerZ={hud.z}
                playerYaw={hud.yaw}
                roverX={hud.roverX}
                roverZ={hud.roverZ}
                beacons={hud.beacons}
                discoveredLocations={hud.discoveredLocations}
                waypoint={hud.waypoint}
              />
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase text-[#9db4a5]">
                {hud.drivingRover ? '4x4' : hud.inTowerCabin ? 'Tower' : hud.inWater ? 'Swim' : 'Stam'}
              </span>
              <div className="flex-1 h-1.5 bg-[#1d2b22] rounded-xs overflow-hidden">
                <div
                  className="h-full transition-transform duration-100 origin-left"
                  style={{
                    transform: `scaleX(${Math.max(0.02, hud.stamina / 100)})`,
                    backgroundColor: hud.inWater ? '#2dc4b6' : '#e5a93c',
                  }}
                />
              </div>
              <span className="text-[11px] font-mono text-[#eef2ec] tabular-nums whitespace-nowrap min-w-[50px] text-right">
                {hud.speedKmh} km/h
              </span>
            </div>
          </div>
        </div>
      ) : !landscapeTouch ? (
        <div
          data-testid="side-minimap"
          className="fixed top-14 right-3 flex flex-col items-end gap-1 pointer-events-auto"
        >
          <div
            className="p-1 rounded-sm"
            style={{ backgroundColor: 'rgba(10, 16, 12, 0.88)', border: '1px solid rgba(102, 132, 112, 0.45)' }}
          >
            <div className="flex items-center justify-between px-0.5 pb-0.5 text-[9px] font-mono">
              <span className="text-[#eef2ec] font-semibold">MAP</span>
              <span className="text-[#63f59b] tabular-nums">{hud.fps} FPS</span>
            </div>
            <div onClick={onOpenMapTab} title="Tap map to open full park map & drop pins">
              <MinimapCanvas
                size={96}
                playerX={hud.x}
                playerZ={hud.z}
                playerYaw={hud.yaw}
                roverX={hud.roverX}
                roverZ={hud.roverZ}
                beacons={hud.beacons}
                discoveredLocations={hud.discoveredLocations}
                waypoint={hud.waypoint}
              />
            </div>
            <div className="mt-0.5 flex items-center justify-between text-[9px] font-mono text-[#b8cbbd] px-0.5">
              <span>{getCardinalHeading(hud.yaw).split(' ')[0]}</span>
              <span className="tabular-nums">{hud.speedKmh} km/h</span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Bottom-Right Beacons, Rifle Status, FPS & Controls */}
      {!touchEnabled && (
        <div className="fixed bottom-4 right-4 flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            {hud.hasRifle && hud.rifleEquipped && !hud.drivingRover && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFireRifle();
                }}
                className="pointer-events-auto px-3 py-1.5 rounded-sm flex items-baseline gap-2 font-mono text-xs text-[#f5d28b] cursor-pointer"
                style={{ backgroundColor: 'rgba(24, 15, 11, 0.86)', border: '1px solid rgba(217, 120, 52, 0.55)' }}
              >
                <span className="uppercase text-[#d97834] font-bold">Rifle</span>
                <span className="text-lg font-extrabold text-[#fff4e0] tabular-nums">{hud.rifleAmmo}/12</span>
                <span className="text-[10px] text-[#cbb699]">[F]</span>
              </button>
            )}

            <div
              className="px-3 py-1.5 rounded-sm flex items-baseline gap-3"
              style={{ backgroundColor: 'rgba(10, 16, 12, 0.82)', border: '1px solid rgba(102, 132, 112, 0.34)' }}
            >
              <span className="text-[11px] font-mono uppercase text-[#a9bfb0]">Beacons</span>
              <span className="font-display text-2xl leading-none font-extrabold text-[#f4f7f2] tabular-nums">
                {hud.scannedCount}/{hud.beacons.length}
              </span>
              <span className="text-[11px] font-mono text-[#63f59b] tabular-nums">{hud.fps} FPS</span>
            </div>
          </div>

          <div
            className="px-3 py-1.5 rounded-sm flex items-center gap-3 text-[11px] font-mono text-[#d4e2d8]"
            style={{ backgroundColor: 'rgba(10, 16, 12, 0.8)', border: '1px solid rgba(102, 132, 112, 0.26)' }}
          >
            {!hud.pointerLocked && !hud.laptopOpen && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRequestPointerLock();
                }}
                className="pointer-events-auto underline decoration-[#e5a93c] underline-offset-4 text-[#f5d28b] hover:text-[#ffffff] cursor-pointer whitespace-nowrap"
              >
                Lock Mouse
              </button>
            )}
            <span className="whitespace-nowrap">E Use/Climb · V 4x4 · C Cam · B Binocs · G Rifle · T Torch · L Laptop</span>
          </div>
        </div>
      )}
    </div>
  );
}

function formatClock24(hours: number): string {
  return formatGameClock(hours);
}
