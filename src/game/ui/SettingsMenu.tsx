import type {
  CameraMode,
  GameSettings,
  GraphicsPresetId,
  LanguageCode,
  SpeedUnit,
} from '../config/gameConfig';
import type { Translations } from '../config/i18n';

interface SettingsMenuProps {
  t: Translations;
  settings: GameSettings;
  onChange: (next: Partial<GameSettings>) => void;
  onClose: () => void;
}

export function SettingsMenu({ t, settings, onChange, onClose }: SettingsMenuProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/62 p-4 overflow-y-auto">
      <dialog
        open
        className="relative m-0 rc-panel-strong rounded-2xl w-full max-w-md p-6 text-[#f4f2ec] max-h-[90vh] overflow-y-auto"
        aria-label={t.settings}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-3xl font-extrabold uppercase tracking-wide">
            {t.settings}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rc-btn-secondary px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer"
          >
            {t.close}
          </button>
        </div>

        <div className="space-y-4 text-sm">
          {/* Graphics preset */}
          <div>
            <div className="text-xs uppercase tracking-wider text-[#f4f2ec]/65 mb-1.5 font-semibold">
              {t.graphics}
            </div>
            <div className="flex gap-1.5 p-1 rounded-lg bg-black/35 border border-[#f4f2ec]/14">
              {(['low', 'medium', 'high'] as GraphicsPresetId[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChange({ graphicsPreset: preset })}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                    settings.graphicsPreset === preset
                      ? 'bg-[#e86b2c] text-[#141210]'
                      : 'text-[#f4f2ec]/78 hover:text-[#f4f2ec]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Camera mode & Speed units */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-xs uppercase tracking-wider text-[#f4f2ec]/65 mb-1.5 font-semibold">
                {t.cameraMode}
              </div>
              <div className="flex gap-1 p-1 rounded-lg bg-black/35 border border-[#f4f2ec]/14">
                {(
                  [
                    ['first-person', '1P'],
                    ['third-person', '3P'],
                  ] as Array<[CameraMode, string]>
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChange({ cameraMode: mode })}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                      settings.cameraMode === mode
                        ? 'bg-[#e86b2c] text-[#141210]'
                        : 'text-[#f4f2ec]/78 hover:text-[#f4f2ec]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs uppercase tracking-wider text-[#f4f2ec]/65 mb-1.5 font-semibold">
                {t.speedUnit}
              </div>
              <div className="flex gap-1 p-1 rounded-lg bg-black/35 border border-[#f4f2ec]/14">
                {(
                  [
                    ['kmh', 'KM/H'],
                    ['mph', 'MPH'],
                  ] as Array<[SpeedUnit, string]>
                ).map(([unit, label]) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => onChange({ speedUnit: unit })}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                      settings.speedUnit === unit
                        ? 'bg-[#e86b2c] text-[#141210]'
                        : 'text-[#f4f2ec]/78 hover:text-[#f4f2ec]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Language */}
          <div>
            <label htmlFor="rc-lang" className="block text-xs uppercase tracking-wider text-[#f4f2ec]/65 mb-1.5 font-semibold">
              {t.language}
            </label>
            <select
              id="rc-lang"
              value={settings.language}
              onChange={(e) => onChange({ language: e.target.value as LanguageCode })}
              className="w-full rounded-lg bg-[#121613] border border-[#f4f2ec]/20 px-3 py-2 text-sm text-[#f4f2ec]"
            >
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
              <option value="de">Deutsch</option>
            </select>
          </div>

          {/* Sliders */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#f4f2ec]/78">{t.volume}</span>
              <span className="font-mono-num">{Math.round(settings.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.volume}
              onChange={(e) => onChange({ volume: parseFloat(e.target.value) })}
              className="w-full rc-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#f4f2ec]/78">{t.sensitivity}</span>
              <span className="font-mono-num">{settings.steeringSensitivity.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min="0.6"
              max="1.6"
              step="0.1"
              value={settings.steeringSensitivity}
              onChange={(e) => onChange({ steeringSensitivity: parseFloat(e.target.value) })}
              className="w-full rc-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#f4f2ec]/78">{t.cameraShake}</span>
              <span className="font-mono-num">{Math.round(settings.cameraShake * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1.4"
              step="0.05"
              value={settings.cameraShake}
              onChange={(e) => onChange({ cameraShake: parseFloat(e.target.value) })}
              className="w-full rc-slider"
            />
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 gap-2 pt-2 border-t border-[#f4f2ec]/12">
            {(
              [
                ['muted', t.mute],
                ['mouseSteer', t.mouseSteer],
                ['showMinimap', t.minimap],
                ['showTouchControls', t.touchControls],
                ['showTelemetry', t.telemetry],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                <span className="text-xs font-medium text-[#f4f2ec]/86">{label}</span>
                <input
                  type="checkbox"
                  checked={settings[key]}
                  onChange={(e) => onChange({ [key]: e.target.checked })}
                  className="w-4 h-4 accent-[#e86b2c]"
                />
              </label>
            ))}

            <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
              <span className="text-xs font-medium text-[#f4f2ec]/86">{t.penalty}</span>
              <input
                type="checkbox"
                checked={settings.crashTimePenaltySec > 0}
                onChange={(e) => onChange({ crashTimePenaltySec: e.target.checked ? 2 : 0 })}
                className="w-4 h-4 accent-[#e86b2c]"
              />
            </label>
          </div>
        </div>
      </dialog>
    </div>
  );
}
