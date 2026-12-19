import type { Translations } from '../config/i18n';

interface PauseMenuProps {
  t: Translations;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export function PauseMenu({
  t,
  onResume,
  onRestart,
  onOpenSettings,
  onMainMenu,
}: PauseMenuProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
      <dialog
        open
        className="relative m-0 rc-panel-strong rounded-2xl w-full max-w-sm p-6 text-[#f4f2ec]"
        aria-label={t.paused}
      >
        <h2 className="font-display text-4xl font-extrabold uppercase tracking-wide mb-5 text-center">
          {t.paused}
        </h2>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="rc-btn-primary w-full py-3 rounded-lg font-display text-lg uppercase tracking-wide cursor-pointer"
          >
            {t.resume}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="rc-btn-secondary w-full py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
          >
            {t.restart}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="rc-btn-secondary w-full py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
          >
            {t.settings}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onMainMenu();
            }}
            className="rc-btn-secondary w-full py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
          >
            {t.mainMenu}
          </button>
        </div>
      </dialog>
    </div>
  );
}
