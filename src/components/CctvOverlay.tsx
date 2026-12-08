import { formatGameClock } from '../game/simulator';
import { HudSnapshot } from '../game/types';
import { SECURITY_CAMERAS } from '../game/worldMath';

interface CctvOverlayProps {
  hud: HudSnapshot;
  onSelectCamera: (camId: string) => void;
  onPan: (delta: number) => void;
  onToggleNightVision: () => void;
  onExit: () => void;
}

export function CctvOverlay({
  hud,
  onSelectCamera,
  onPan,
  onToggleNightVision,
  onExit,
}: CctvOverlayProps) {
  const activeCam = SECURITY_CAMERAS.find((c) => c.id === hud.activeCameraId) ?? SECURITY_CAMERAS[0];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Night-Vision Optical Tint */}
      {hud.cameraNightVision && hud.generatorRunning && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, rgba(35, 195, 95, 0.14) 0%, rgba(8, 52, 24, 0.42) 100%)',
          }}
        />
      )}

      {/* Offline Static Screen when Lookout Tower Diesel Generator Runs Out of Fuel */}
      {!hud.generatorRunning && (
        <div
          className="fixed inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-auto"
          style={{ backgroundColor: 'rgba(8, 12, 10, 0.92)' }}
        >
          <div className="font-mono text-2xl sm:text-3xl font-bold text-[#ff5a4f] tracking-widest uppercase">
            NO SIGNAL — GENERATOR OFFLINE
          </div>
          <p className="text-sm text-[#c6d6cb] mt-2 max-w-md">
            The Lookout Tower diesel generator has run out of fuel. Collect a red fuel jerrycan and refuel the generator to restore all 5 park security cameras.
          </p>
          <button
            type="button"
            onClick={onExit}
            className="mt-5 px-5 py-2.5 bg-[#e5a93c] hover:bg-[#f0b951] text-[#101712] text-sm font-bold rounded-sm cursor-pointer"
          >
            Exit CCTV [Esc]
          </button>
        </div>
      )}

      {/* Minimal Camera Viewfinder Frame Corners */}
      <div className="fixed inset-4 sm:inset-6 border border-[#8fb89d]/25 pointer-events-none" />

      {/* Top Bar: Active Camera ID, Location, Clock, Fuel & Exit */}
      <div className="fixed top-6 left-6 right-6 flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
        <div
          className="px-3.5 py-2 rounded-sm flex items-center gap-3 font-mono text-xs text-[#eef2ec]"
          style={{ backgroundColor: 'rgba(10, 16, 12, 0.84)', border: '1px solid rgba(110, 146, 122, 0.4)' }}
        >
          <span className="font-bold text-[#e5a93c]">{activeCam.code}</span>
          <span className="text-[#dce6df]">{activeCam.name}</span>
          <span className="text-[#728b7b]">|</span>
          <span className="tabular-nums text-[#b8ccbe]">{formatGameClock(hud.timeOfDay)}</span>
          <span className="text-[#728b7b]">|</span>
          <span className={hud.generatorFuel < 25 ? 'text-[#ff6a5e] font-bold' : 'text-[#66e596]'}>
            GEN {hud.generatorFuel}%
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleNightVision}
            className="px-3.5 py-2 rounded-sm text-xs font-mono font-bold uppercase cursor-pointer"
            style={{
              backgroundColor: hud.cameraNightVision ? '#3cd070' : 'rgba(10, 16, 12, 0.84)',
              color: hud.cameraNightVision ? '#08140c' : '#dce6df',
              border: '1px solid rgba(90, 190, 120, 0.45)',
            }}
          >
            Night Vision [N]
          </button>
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 rounded-sm bg-[#e5a93c] hover:bg-[#f0b951] text-[#101712] text-xs font-bold uppercase cursor-pointer"
          >
            Exit CCTV [Esc]
          </button>
        </div>
      </div>

      {/* Bottom Controls: Pan Left/Right & 5-Camera Switcher */}
      <div className="fixed bottom-6 left-6 right-6 flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPan(0.28)}
            className="px-4 py-2 rounded-sm text-xs font-mono font-bold text-[#eef2ec] hover:bg-[#223328] cursor-pointer"
            style={{ backgroundColor: 'rgba(10, 16, 12, 0.86)', border: '1px solid rgba(110, 146, 122, 0.4)' }}
          >
            &lt; Pan Left [A]
          </button>
          <button
            type="button"
            onClick={() => onPan(-0.28)}
            className="px-4 py-2 rounded-sm text-xs font-mono font-bold text-[#eef2ec] hover:bg-[#223328] cursor-pointer"
            style={{ backgroundColor: 'rgba(10, 16, 12, 0.86)', border: '1px solid rgba(110, 146, 122, 0.4)' }}
          >
            Pan Right [D] &gt;
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {SECURITY_CAMERAS.map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => onSelectCamera(cam.id)}
              className="px-3 py-2 rounded-sm text-xs font-mono font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  cam.id === activeCam.id ? '#e5a93c' : 'rgba(10, 16, 12, 0.84)',
                color: cam.id === activeCam.id ? '#101712' : '#d5e2d9',
                border: '1px solid rgba(110, 146, 122, 0.35)',
              }}
            >
              {cam.code}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
