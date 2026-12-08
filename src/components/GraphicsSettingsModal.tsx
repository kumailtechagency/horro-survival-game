import { GraphicsPreset, GraphicsSettings } from '../game/types';
import { GRAPHICS_PRESET_CONFIGS } from '../game/worldEngine';

interface GraphicsSettingsModalProps {
  graphics: GraphicsSettings;
  fps: number;
  onUpdate: (next: GraphicsSettings) => void;
  onClose: () => void;
}

const PRESETS: { id: GraphicsPreset; label: string; note: string }[] = [
  { id: 'low', label: 'Low', note: 'Max FPS' },
  { id: 'medium', label: 'Medium', note: 'Smooth HD' },
  { id: 'high', label: 'High', note: 'Shadows + Grass' },
  { id: 'ultra', label: 'Ultra', note: 'Max Detail' },
];

const RENDER_SCALES: { value: number; label: string }[] = [
  { value: 0.5, label: '50%' },
  { value: 0.7, label: '70%' },
  { value: 0.85, label: '85%' },
  { value: 1.0, label: '100%' },
  { value: 1.25, label: '125%' },
];

export function GraphicsSettingsModal({
  graphics,
  fps,
  onUpdate,
  onClose,
}: GraphicsSettingsModalProps) {
  const applyPreset = (preset: GraphicsPreset) => {
    onUpdate({
      ...GRAPHICS_PRESET_CONFIGS[preset],
      cameraMotion: graphics.cameraMotion,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 pointer-events-auto"
      style={{ backgroundColor: 'rgba(6, 10, 8, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Graphics and Camera Settings"
    >
      <div className="w-full max-w-[540px] bg-[#111914] border border-[#34493c] rounded-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#0c130f] border-b border-[#25362c]">
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#e5a93c]" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
            </svg>
            <h2 className="font-display text-lg font-bold tracking-wider uppercase text-[#eef2ec]">
              Graphics Settings
            </h2>
            <span className="px-2 py-0.5 rounded-xs text-[11px] font-mono bg-[#18291f] text-[#63f59b] border border-[#2d4c39] tabular-nums">
              {fps} FPS
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-semibold bg-[#223027] hover:bg-[#2d4034] text-[#eef2ec] rounded-sm cursor-pointer"
          >
            Done
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Quick Presets */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#9db4a5]">
                Quality Preset
              </span>
              <span className="text-[11px] font-mono text-[#e5a93c] uppercase">
                {graphics.preset}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PRESETS.map((p) => {
                const active = graphics.preset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className={`p-2.5 text-left rounded-sm border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#e5a93c] text-[#101712] border-[#e5a93c]'
                        : 'bg-[#17221b] text-[#dce6df] border-[#293c30] hover:bg-[#202f25]'
                    }`}
                  >
                    <div className="text-xs font-bold">{p.label}</div>
                    <div className={`text-[10px] mt-0.5 ${active ? 'text-[#1c261f]' : 'text-[#8ea596]'}`}>
                      {p.note}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Resolution Scale */}
          <div className="border-t border-[#223228] pt-3.5">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[#eef2ec]">Resolution Scale</span>
              <span className="text-xs font-mono text-[#e5a93c]">
                {Math.round(graphics.renderScale * 100)}%
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {RENDER_SCALES.map((s) => {
                const active = Math.abs(graphics.renderScale - s.value) < 0.03;
                return (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => onUpdate({ ...graphics, renderScale: s.value })}
                    className={`py-1.5 text-xs font-mono font-semibold rounded-sm border cursor-pointer ${
                      active
                        ? 'bg-[#4ca66b] text-[#0d1510] border-[#4ca66b]'
                        : 'bg-[#17221b] text-[#cfe0d5] border-[#293c30] hover:bg-[#202f25]'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Shadows & View Distance */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 border-t border-[#223228] pt-3.5">
            <div>
              <div className="text-xs font-semibold text-[#eef2ec] mb-1.5">Dynamic Shadows</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['off', 'low', 'high'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdate({ ...graphics, shadows: mode })}
                    className={`py-1.5 text-xs font-semibold capitalize rounded-sm border cursor-pointer ${
                      graphics.shadows === mode
                        ? 'bg-[#4ca66b] text-[#0d1510] border-[#4ca66b]'
                        : 'bg-[#17221b] text-[#cfe0d5] border-[#293c30] hover:bg-[#202f25]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-[#eef2ec] mb-1.5">View Distance</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['short', 'medium', 'far'] as const).map((dist) => (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => onUpdate({ ...graphics, viewDistance: dist })}
                    className={`py-1.5 text-xs font-semibold capitalize rounded-sm border cursor-pointer ${
                      graphics.viewDistance === dist
                        ? 'bg-[#4ca66b] text-[#0d1510] border-[#4ca66b]'
                        : 'bg-[#17221b] text-[#cfe0d5] border-[#293c30] hover:bg-[#202f25]'
                    }`}
                  >
                    {dist}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Grass Density */}
          <div className="border-t border-[#223228] pt-3.5">
            <div className="text-xs font-semibold text-[#eef2ec] mb-1.5">
              Grass &amp; Ground Foliage Density
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(['off', 'low', 'medium', 'high'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onUpdate({ ...graphics, grassDensity: g })}
                  className={`py-1.5 text-xs font-semibold capitalize rounded-sm border cursor-pointer ${
                    graphics.grassDensity === g
                      ? 'bg-[#4ca66b] text-[#0d1510] border-[#4ca66b]'
                      : 'bg-[#17221b] text-[#cfe0d5] border-[#293c30] hover:bg-[#202f25]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Camera Motion Intensity */}
          <div className="border-t border-[#223228] pt-3.5">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[#eef2ec]">
                Camera Animations (Walk, Jump &amp; Bump)
              </span>
              <span className="text-[11px] font-mono text-[#9db4a5] capitalize">
                {graphics.cameraMotion}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['subtle', 'standard', 'dynamic'] as const).map((cm) => (
                <button
                  key={cm}
                  type="button"
                  onClick={() => onUpdate({ ...graphics, cameraMotion: cm })}
                  className={`py-1.5 text-xs font-semibold capitalize rounded-sm border cursor-pointer ${
                    graphics.cameraMotion === cm
                      ? 'bg-[#e5a93c] text-[#101712] border-[#e5a93c]'
                      : 'bg-[#17221b] text-[#cfe0d5] border-[#293c30] hover:bg-[#202f25]'
                  }`}
                >
                  {cm}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
