interface TouchControlsProps {
  onUpdate: (next: { steer?: number; pedal?: number; brake?: number; hopHeld?: boolean }) => void;
}

/**
 * Large, non-obstructing thumb controls for touchscreens and mobile landscape play.
 */
export function TouchControls({ onUpdate }: TouchControlsProps) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-20 sm:pb-5 pointer-events-none select-none">
      {/* Left thumb: Steering */}
      <div className="flex gap-2 pointer-events-auto">
        <button
          type="button"
          aria-label="Steer left"
          onPointerDown={() => onUpdate({ steer: -1 })}
          onPointerUp={() => onUpdate({ steer: 0 })}
          onPointerCancel={() => onUpdate({ steer: 0 })}
          onPointerLeave={() => onUpdate({ steer: 0 })}
          className="w-16 h-16 rounded-2xl bg-[#121613]/72 border border-[#f4f2ec]/28 text-[#f4f2ec] text-2xl font-bold active:bg-[#e86b2c]/80"
        >
          ◀
        </button>
        <button
          type="button"
          aria-label="Steer right"
          onPointerDown={() => onUpdate({ steer: 1 })}
          onPointerUp={() => onUpdate({ steer: 0 })}
          onPointerCancel={() => onUpdate({ steer: 0 })}
          onPointerLeave={() => onUpdate({ steer: 0 })}
          className="w-16 h-16 rounded-2xl bg-[#121613]/72 border border-[#f4f2ec]/28 text-[#f4f2ec] text-2xl font-bold active:bg-[#e86b2c]/80"
        >
          ▶
        </button>
      </div>

      {/* Right thumb: Brake / Hop / Pedal */}
      <div className="flex gap-2 pointer-events-auto">
        <button
          type="button"
          aria-label="Brake"
          onPointerDown={() => onUpdate({ brake: 1 })}
          onPointerUp={() => onUpdate({ brake: 0 })}
          onPointerCancel={() => onUpdate({ brake: 0 })}
          onPointerLeave={() => onUpdate({ brake: 0 })}
          className="w-16 h-16 rounded-2xl bg-[#5c231c]/80 border border-[#f4f2ec]/28 text-[#f4f2ec] text-xs font-bold uppercase active:bg-[#b83d2e]"
        >
          Brake
        </button>
        <button
          type="button"
          aria-label="Hop"
          onPointerDown={() => onUpdate({ hopHeld: true })}
          onPointerUp={() => onUpdate({ hopHeld: false })}
          onPointerCancel={() => onUpdate({ hopHeld: false })}
          className="w-16 h-16 rounded-2xl bg-[#274634]/80 border border-[#f4f2ec]/28 text-[#f4f2ec] text-xs font-bold uppercase active:bg-[#3e7253]"
        >
          Hop
        </button>
        <button
          type="button"
          aria-label="Pedal"
          onPointerDown={() => onUpdate({ pedal: 1 })}
          onPointerUp={() => onUpdate({ pedal: 0 })}
          onPointerCancel={() => onUpdate({ pedal: 0 })}
          onPointerLeave={() => onUpdate({ pedal: 0 })}
          className="w-16 h-16 rounded-2xl bg-[#e86b2c]/88 border border-[#f4f2ec]/30 text-[#141210] text-xs font-extrabold uppercase active:bg-[#f57c3d]"
        >
          Go
        </button>
      </div>
    </div>
  );
}
