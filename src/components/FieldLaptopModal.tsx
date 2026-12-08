import { useState } from 'react';
import {
  NIGHT_TYPE_LABELS,
  NIGHT_TYPE_ORDER,
  clampMapCoordinate,
  formatGameClock,
} from '../game/simulator';
import {
  AtmosphereConfig,
  GraphicsPreset,
  GraphicsSettings,
  HudSnapshot,
  NightType,
  PhysicsConfig,
  PropKind,
  TimePreset,
  WeatherMode,
} from '../game/types';
import { GRAPHICS_PRESET_CONFIGS } from '../game/worldEngine';
import {
  BIOME_ACCENTS,
  BIOME_LABELS,
  LANDMARKS,
  SECURITY_CAMERAS,
  WORLD_RADIUS,
} from '../game/worldMath';
import { MinimapCanvas } from './MinimapCanvas';

export type LaptopTab = 'map' | 'cameras' | 'radio' | 'atmosphere' | 'physics';

interface FieldLaptopModalProps {
  hud: HudSnapshot;
  initialTab?: LaptopTab;
  atmosphere: AtmosphereConfig;
  physicsConfig: PhysicsConfig;
  onClose: () => void;
  onTeleport: (x: number, z: number) => void;
  onSetWaypoint: (wp: { x: number; z: number; name: string } | null) => void;
  onSelectCamera: (camId: string) => void;
  onRequestRadio: () => void;
  onUpdateGraphics: (next: GraphicsSettings) => void;
  onOpenGraphicsModal: () => void;
  onUpdateAtmosphere: (cfg: AtmosphereConfig) => void;
  onUpdatePhysics: (cfg: PhysicsConfig) => void;
  onSpawnProp: (kind: PropKind) => void;
  onRecallRover: () => void;
}

const TIME_PRESETS: { id: TimePreset; label: string; hour: number }[] = [
  { id: 'dawn', label: 'Golden Dawn', hour: 6.8 },
  { id: 'noon', label: 'High Noon', hour: 12.2 },
  { id: 'sunset', label: 'Amber Sunset', hour: 17.8 },
  { id: 'night', label: 'Deep Night', hour: 22.8 },
];

const WEATHER_MODES: { id: WeatherMode; label: string }[] = [
  { id: 'clear', label: 'Clear Skies' },
  { id: 'mist', label: 'Forest Mist' },
  { id: 'snow', label: 'Alpine Flurries' },
  { id: 'rain', label: 'Heavy Rain' },
];

const PRESET_OPTIONS: { id: GraphicsPreset; label: string; note: string }[] = [
  { id: 'low', label: 'Low (Zero Lag)', note: '70% res · No shadows · Fastest FPS' },
  { id: 'medium', label: 'Medium Smooth', note: '85% res · Balanced grass · Smooth' },
  { id: 'high', label: 'High HD', note: '100% res · Soft shadows · Lush grass' },
  { id: 'ultra', label: 'Ultra Graphics', note: '125% res · Full shadows · Far view' },
];

export function FieldLaptopModal({
  hud,
  initialTab = 'map',
  atmosphere,
  physicsConfig,
  onClose,
  onTeleport,
  onSetWaypoint,
  onSelectCamera,
  onRequestRadio,
  onUpdateGraphics,
  onOpenGraphicsModal,
  onUpdateAtmosphere,
  onUpdatePhysics,
  onSpawnProp,
  onRecallRover,
}: FieldLaptopModalProps) {
  const [tab, setTab] = useState<LaptopTab>(initialTab);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 pointer-events-auto"
      style={{ backgroundColor: 'rgba(6, 10, 8, 0.62)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Field Laptop Computer"
    >
      {/* Ruggedized Field Laptop Bezel */}
      <div className="w-full max-w-[960px] bg-[#131b16] border-2 border-[#34473b] rounded-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Laptop Top Hardware Bar */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[#0d1410] border-b border-[#25362c]">
          <div className="flex items-center gap-3 min-w-0">
            <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 text-[#e5a93c]" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="12" rx="1.5" />
              <path d="M2 20h20M7 16l-1 4m11-4l1 4" />
            </svg>
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-wider uppercase text-[#eef2ec] truncate">
              Inspector Field Laptop
            </h2>
            <span className="hidden md:inline text-xs font-mono text-[#8fa596]">
              Day {hud.dayNumber} · {formatGameClock(hud.timeOfDay)} · {hud.biomeLabel} ({hud.x}, {hud.z})
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold bg-[#223027] hover:bg-[#2d4034] text-[#eef2ec] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Close [L]
          </button>
        </div>

        {/* Laptop OS Tab Strip */}
        <div className="flex items-center gap-1 px-3 sm:px-4 py-2 bg-[#101813] border-b border-[#223027] overflow-x-auto">
          {(
            [
              ['map', 'Map & Pins'],
              ['cameras', 'CCTV Cameras (5)'],
              ['radio', `Radio & Wildlife (${hud.inspectedCount})`],
              ['atmosphere', 'Sky, Nights & Quality'],
              ['physics', 'Physics Lab'],
            ] as [LaptopTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === id
                  ? 'bg-[#e5a93c] text-[#101712]'
                  : 'text-[#a9bcaf] hover:text-[#eef2ec] hover:bg-[#1a261f]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Laptop Screen Content */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {tab === 'map' && (
            <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-5 items-start">
              <div className="flex flex-col items-center gap-2.5">
                <MinimapCanvas
                  size={280}
                  playerX={hud.x}
                  playerZ={hud.z}
                  playerYaw={hud.yaw}
                  roverX={hud.roverX}
                  roverZ={hud.roverZ}
                  beacons={hud.beacons}
                  discoveredLocations={hud.discoveredLocations}
                  animals={hud.animals}
                  waypoint={hud.waypoint}
                  interactive
                  onMapClick={(wx, wz) => {
                    const cx = clampMapCoordinate(wx, WORLD_RADIUS);
                    const cz = clampMapCoordinate(wz, WORLD_RADIUS);
                    onSetWaypoint({ x: cx, z: cz, name: `Pinned Spot (${cx}, ${cz})` });
                  }}
                />
                <p className="text-xs text-[#9db4a5] text-center">
                  Click anywhere on the map to drop a custom GPS pin &amp; 3D sky beacon.
                </p>

                {hud.waypoint && (
                  <div className="w-full p-2.5 bg-[#1b2720] border border-[#e5a93c]/45 rounded-sm space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#f5be4f] truncate">{hud.waypoint.name}</span>
                      <span className="font-mono text-[#b9ccbf] shrink-0 ml-2">
                        {Math.round(Math.hypot(hud.waypoint.x - hud.x, hud.waypoint.z - hud.z))}m
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onTeleport(hud.waypoint!.x, hud.waypoint!.z);
                          onClose();
                        }}
                        className="flex-1 px-3 py-1.5 text-xs font-bold bg-[#e5a93c] hover:bg-[#f0b951] text-[#111813] rounded-sm cursor-pointer"
                      >
                        Fast Travel to Pin
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetWaypoint(null)}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#29221d] hover:bg-[#3b3027] text-[#e8c69a] rounded-sm cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onRecallRover();
                    onClose();
                  }}
                  className="w-full px-3 py-2 text-xs font-semibold bg-[#223328] hover:bg-[#2d4536] text-[#eef2ec] rounded-sm transition-colors cursor-pointer"
                >
                  Recall 4x4 Company Rover Here
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#8fa596]">
                    Special &amp; Hidden Park Locations
                  </span>
                  <span className="text-xs font-mono text-[#e5a93c]">
                    {hud.discoveredLocations.filter((id) => id.startsWith('hidden-')).length}/7 Hidden Found
                  </span>
                </div>
                {LANDMARKS.map((lm) => {
                  const discovered = !lm.isHidden || hud.discoveredLocations.includes(lm.id);
                  const dist = Math.round(Math.hypot(lm.x - hud.x, lm.z - hud.z));
                  return (
                    <div
                      key={lm.id}
                      className="flex items-center justify-between gap-3 p-2.5 bg-[#18231c] border border-[#26382d] rounded-sm"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{
                              backgroundColor: lm.isHidden && !discovered ? '#e5a93c' : BIOME_ACCENTS[lm.biome],
                            }}
                          />
                          <span className="text-sm font-semibold text-[#eef2ec] truncate">
                            {discovered ? lm.name : `Hidden ${lm.category === 'cave' ? 'Cave' : 'Building'} (Undiscovered)`}
                          </span>
                          <span className="text-[11px] font-mono text-[#8fa596] shrink-0">
                            {dist}m
                          </span>
                        </div>
                        <p className="text-xs text-[#94ab9c] mt-0.5 line-clamp-1">
                          {discovered
                            ? `${BIOME_LABELS[lm.biome]} · ${lm.description}`
                            : `${BIOME_LABELS[lm.biome]} · Explore near this sector to chart this secret site`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onSetWaypoint({
                              x: lm.x,
                              z: lm.z,
                              name: discovered ? lm.name : 'Uncharted Signal',
                            })
                          }
                          className="px-2.5 py-1.5 text-xs font-medium bg-[#213026] hover:bg-[#2c4033] text-[#cde0d3] rounded-sm cursor-pointer"
                        >
                          Pin
                        </button>
                        {discovered && (
                          <button
                            type="button"
                            onClick={() => {
                              onTeleport(lm.x + 8, lm.z + 10);
                              onClose();
                            }}
                            className="px-2.5 py-1.5 text-xs font-semibold bg-[#e5a93c] hover:bg-[#f0b951] text-[#111813] rounded-sm cursor-pointer"
                          >
                            Travel
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'cameras' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#18231c] border border-[#283c30] rounded-sm">
                <div>
                  <div className="text-sm font-semibold text-[#eef2ec]">
                    Park Security CCTV Network
                  </div>
                  <div className="text-xs text-[#94ab9c] mt-0.5">
                    Powered by the Lookout Tower Diesel Generator. Pan cameras live &amp; toggle Night Vision.
                  </div>
                </div>
                <div className="flex items-center gap-3 font-mono text-xs">
                  <span className={hud.generatorRunning ? 'text-[#5ef296] font-bold' : 'text-[#ff5a4f] font-bold'}>
                    {hud.generatorRunning ? 'ONLINE' : 'OFFLINE'}
                  </span>
                  <span className="text-[#dce6df]">Generator Fuel: {hud.generatorFuel}%</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SECURITY_CAMERAS.map((cam) => (
                  <div
                    key={cam.id}
                    className="flex items-center justify-between gap-3 p-3.5 bg-[#18231c] border border-[#26382d] rounded-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#e5a93c]">{cam.code}</span>
                        <span className="text-sm font-semibold text-[#eef2ec] truncate">{cam.name}</span>
                      </div>
                      <div className="text-xs text-[#94ab9c] mt-0.5">
                        {BIOME_LABELS[cam.biome]} · ({cam.x}, {cam.z})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectCamera(cam.id)}
                      className="px-3.5 py-2 text-xs font-bold bg-[#e5a93c] hover:bg-[#f0b951] text-[#111813] rounded-sm cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Live Feed
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'radio' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Park HQ Radio Feed */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#8fa596]">
                    Park HQ Radio Transceiver
                  </span>
                  <button
                    type="button"
                    onClick={onRequestRadio}
                    className="px-3 py-1.5 text-xs font-bold bg-[#e5a93c] hover:bg-[#f0b951] text-[#111813] rounded-sm cursor-pointer"
                  >
                    Request Sitrep [R]
                  </button>
                </div>

                <div className="p-3 bg-[#1a261f] border border-[#2c4034] rounded-sm text-xs space-y-1">
                  <div className="text-[#94ab9c] uppercase font-mono">Tonight&apos;s Weather &amp; Threat Forecast</div>
                  <div className="text-sm font-bold text-[#f5be4f]">{NIGHT_TYPE_LABELS[hud.nightType]}</div>
                  <div className="text-[#c5d6cb]">
                    Tower Cabin Warmth: {hud.cabinWarmth}% · Firewood Stock: {hud.towerWoodStock} logs · Carrying: {hud.woodCarried} wood, {hud.fuelCansCarried} fuel
                  </div>
                </div>

                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {hud.radioMessages.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 bg-[#16201a] border rounded-sm"
                      style={{ borderColor: m.urgent ? 'rgba(255, 96, 84, 0.55)' : '#25372c' }}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className={m.urgent ? 'text-[#ff7066] font-bold' : 'text-[#e5a93c]'}>
                          {m.sender}
                        </span>
                        <span className="text-[#869d8e]">{m.timestamp}</span>
                      </div>
                      <div className="text-xs font-semibold text-[#eef2ec] mt-1">{m.title}</div>
                      <p className="text-xs text-[#a5baac] mt-0.5 leading-relaxed">{m.body}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Wildlife Inspector Registry */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#8fa596]">
                    Park Wildlife Inspection Log
                  </span>
                  <span className="text-xs font-mono text-[#5ef296]">
                    {hud.inspectedCount} / {hud.animals.length} Logged
                  </span>
                </div>
                <p className="text-xs text-[#94ab9c]">
                  Approach wildlife across all four biomes, aim at an animal, and press <strong className="text-[#eef2ec]">E</strong> (or tap Use) to log its health status.
                </p>
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {hud.animals.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-2 p-2.5 bg-[#18231c] border border-[#26382d] rounded-sm"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor:
                                a.healthStatus === 'ANOMALY'
                                  ? '#ff5a4f'
                                  : a.inspected
                                  ? '#5ef296'
                                  : '#e5a93c',
                            }}
                          />
                          <span className="text-xs font-semibold text-[#eef2ec] truncate">{a.label}</span>
                          <span
                            className={`text-[10px] font-mono ${
                              a.healthStatus === 'ANOMALY' ? 'text-[#ff7066] font-bold' : 'text-[#8fa596]'
                            }`}
                          >
                            {a.inspected ? 'Logged' : a.healthStatus}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#8fa596] mt-0.5">
                          {BIOME_LABELS[a.biome]} · ({a.x}, {a.z})
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSetWaypoint({ x: a.x, z: a.z, name: a.label });
                          onClose();
                        }}
                        className="px-2.5 py-1 text-xs font-medium bg-[#213026] hover:bg-[#2c4033] text-[#cde0d3] rounded-sm cursor-pointer shrink-0"
                      >
                        Track
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'atmosphere' && (
            <div className="space-y-5">
              {/* Graphics Performance Selector (Zero-Lag Control!) */}
              <div className="p-3.5 bg-[#18231c] border border-[#2a3f32] rounded-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <span className="text-sm font-semibold text-[#eef2ec]">
                    Graphics Quality &amp; FPS Mode
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[#5ef296] tabular-nums">
                      Live: {hud.fps} FPS
                    </span>
                    <button
                      type="button"
                      onClick={onOpenGraphicsModal}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-[#22352a] hover:bg-[#2c4436] text-[#eef2ec] border border-[#3a5745] rounded-sm cursor-pointer"
                    >
                      Custom Settings
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PRESET_OPTIONS.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() =>
                        onUpdateGraphics({
                          ...GRAPHICS_PRESET_CONFIGS[q.id],
                          cameraMotion: hud.graphics.cameraMotion,
                        })
                      }
                      className={`p-2.5 text-left rounded-sm border transition-colors cursor-pointer ${
                        hud.graphics.preset === q.id
                          ? 'bg-[#e5a93c] text-[#111813] border-[#e5a93c]'
                          : 'bg-[#141e18] text-[#d5e2d9] border-[#2a3d31] hover:bg-[#1f2e25]'
                      }`}
                    >
                      <div className="text-xs font-bold">{q.label}</div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          hud.graphics.preset === q.id ? 'text-[#1c261f]' : 'text-[#8ea596]'
                        }`}
                      >
                        {q.note}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 Dynamic Night Types */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-[#eef2ec]">
                    Dynamic Night Conditions
                  </span>
                  <span className="text-xs font-mono text-[#e5a93c]">
                    {NIGHT_TYPE_LABELS[hud.nightType]}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {NIGHT_TYPE_ORDER.map((nt: NightType) => (
                    <button
                      key={nt}
                      type="button"
                      onClick={() =>
                        onUpdateAtmosphere({
                          ...atmosphere,
                          nightType: nt,
                          preset: 'night',
                          timeOfDay: 22.8,
                          weather: nt === 'storm_gale' ? 'rain' : nt === 'dense_fog' ? 'mist' : atmosphere.weather,
                          windStrength: nt === 'storm_gale' ? 2.0 : atmosphere.windStrength,
                        })
                      }
                      className={`px-3 py-2 text-xs font-semibold rounded-sm border transition-colors cursor-pointer ${
                        hud.nightType === nt
                          ? 'bg-[#e5a93c] text-[#111813] border-[#e5a93c]'
                          : 'bg-[#18231c] text-[#d5e2d9] border-[#2a3d31] hover:bg-[#213026]'
                      }`}
                    >
                      {NIGHT_TYPE_LABELS[nt]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Solar Time & Live Day-Night Cycle */}
              <div className="border-t border-[#24352b] pt-4">
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="solar-time-slider" className="text-sm font-semibold text-[#eef2ec]">
                    Time of Day
                  </label>
                  <span className="font-mono text-sm text-[#e5a93c] tabular-nums">
                    {formatGameClock(atmosphere.autoDayNight ? hud.timeOfDay : atmosphere.timeOfDay)}
                  </span>
                </div>
                <input
                  id="solar-time-slider"
                  type="range"
                  min={0}
                  max={23.9}
                  step={0.1}
                  value={atmosphere.autoDayNight ? Number(hud.timeOfDay.toFixed(1)) : atmosphere.timeOfDay}
                  onChange={(e) =>
                    onUpdateAtmosphere({
                      ...atmosphere,
                      timeOfDay: parseFloat(e.target.value),
                    })
                  }
                  className="field-slider w-full"
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2.5">
                  {TIME_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        onUpdateAtmosphere({
                          ...atmosphere,
                          preset: p.id,
                          timeOfDay: p.hour,
                        })
                      }
                      className={`px-3 py-2 text-xs font-semibold rounded-sm border transition-colors cursor-pointer ${
                        atmosphere.preset === p.id
                          ? 'bg-[#e5a93c] text-[#111813] border-[#e5a93c]'
                          : 'bg-[#18231c] text-[#d5e2d9] border-[#2a3d31] hover:bg-[#213026]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#17221b] border border-[#25372c] rounded-sm">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAtmosphere({
                        ...atmosphere,
                        timeOfDay: hud.timeOfDay,
                        autoDayNight: !atmosphere.autoDayNight,
                      })
                    }
                    className={`px-3 py-1.5 text-xs font-semibold rounded-sm border cursor-pointer ${
                      atmosphere.autoDayNight
                        ? 'bg-[#4ca66b] text-[#0d1510] border-[#4ca66b]'
                        : 'bg-[#1d2b22] text-[#b9ccbf] border-[#304638]'
                    }`}
                  >
                    Live Day-Night: {atmosphere.autoDayNight ? 'On' : 'Paused'}
                  </button>
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        ['Slow', 0.8],
                        ['Normal', 1.6],
                        ['Fast', 5.0],
                      ] as [string, number][]
                    ).map(([label, speed]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() =>
                          onUpdateAtmosphere({
                            ...atmosphere,
                            timeOfDay: hud.timeOfDay,
                            autoDayNight: true,
                            daySpeed: speed,
                          })
                        }
                        className={`px-2.5 py-1 text-xs font-medium rounded-sm cursor-pointer ${
                          atmosphere.daySpeed === speed && atmosphere.autoDayNight
                            ? 'bg-[#e5a93c] text-[#111813]'
                            : 'bg-[#213026] text-[#c7d9cd]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Wind & Weather */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[#24352b] pt-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="wind-strength-slider" className="text-xs font-semibold text-[#eef2ec]">
                      Forest Wind Strength
                    </label>
                    <span className="font-mono text-xs text-[#e5a93c]">
                      {Math.round(atmosphere.windStrength * 28)} km/h
                    </span>
                  </div>
                  <input
                    id="wind-strength-slider"
                    type="range"
                    min={0}
                    max={2.2}
                    step={0.1}
                    value={atmosphere.windStrength}
                    onChange={(e) =>
                      onUpdateAtmosphere({
                        ...atmosphere,
                        timeOfDay: hud.timeOfDay,
                        windStrength: parseFloat(e.target.value),
                      })
                    }
                    className="field-slider w-full"
                  />
                </div>

                <div>
                  <div className="text-xs font-semibold text-[#eef2ec] mb-1.5">Weather</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {WEATHER_MODES.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() =>
                          onUpdateAtmosphere({
                            ...atmosphere,
                            timeOfDay: hud.timeOfDay,
                            weather: w.id,
                          })
                        }
                        className={`px-2.5 py-1.5 text-xs font-semibold rounded-sm border cursor-pointer ${
                          atmosphere.weather === w.id
                            ? 'bg-[#4ca66b] text-[#0d1510] border-[#4ca66b]'
                            : 'bg-[#18231c] text-[#d5e2d9] border-[#2a3d31]'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'physics' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#8fa596]">
                  Live Physics Parameters
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="grav-slider" className="text-[#dce6df] font-medium">Gravity Scale</label>
                    <span className="font-mono text-[#e5a93c]">{physicsConfig.gravityScale.toFixed(2)}g</span>
                  </div>
                  <input
                    id="grav-slider"
                    type="range"
                    min={0.3}
                    max={1.8}
                    step={0.05}
                    value={physicsConfig.gravityScale}
                    onChange={(e) => onUpdatePhysics({ ...physicsConfig, gravityScale: parseFloat(e.target.value) })}
                    className="field-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="bounce-slider" className="text-[#dce6df] font-medium">Surface Elasticity</label>
                    <span className="font-mono text-[#e5a93c]">{Math.round(physicsConfig.bounciness * 100)}%</span>
                  </div>
                  <input
                    id="bounce-slider"
                    type="range"
                    min={0.2}
                    max={1.8}
                    step={0.05}
                    value={physicsConfig.bounciness}
                    onChange={(e) => onUpdatePhysics({ ...physicsConfig, bounciness: parseFloat(e.target.value) })}
                    className="field-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="time-slider" className="text-[#dce6df] font-medium">Simulation Time Scale</label>
                    <span className="font-mono text-[#e5a93c]">{physicsConfig.timeScale.toFixed(2)}x</span>
                  </div>
                  <input
                    id="time-slider"
                    type="range"
                    min={0.25}
                    max={1.5}
                    step={0.05}
                    value={physicsConfig.timeScale}
                    onChange={(e) => onUpdatePhysics({ ...physicsConfig, timeScale: parseFloat(e.target.value) })}
                    className="field-slider w-full"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onUpdatePhysics({ gravityScale: 1, bounciness: 1, timeScale: 1 })}
                  className="px-3.5 py-2 text-xs font-semibold bg-[#1e2c23] hover:bg-[#2a3d31] text-[#cde0d3] rounded-sm cursor-pointer"
                >
                  Reset Earth Physics
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#8fa596]">
                    Spawn Rigid-Body Props
                  </span>
                  <span className="text-xs font-mono text-[#9db4a5]">Active: {hud.propCount}</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      ['crate', 'Supply Crate', 'Buoyant · 18 kg'],
                      ['barrel', 'Steel Barrel', 'Buoyant · 26 kg'],
                      ['boulder', 'Granite Boulder', 'Heavy Roll · 55 kg'],
                      ['orb', 'Survey Orb', 'High Bounce · 10 kg'],
                    ] as [PropKind, string, string][]
                  ).map(([kind, title, sub]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => onSpawnProp(kind)}
                      className="p-3 text-left bg-[#18231c] hover:bg-[#223328] border border-[#2a3e32] rounded-sm cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-[#eef2ec]">{title}</div>
                      <div className="text-[11px] font-mono text-[#8fa596] mt-0.5">{sub}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
