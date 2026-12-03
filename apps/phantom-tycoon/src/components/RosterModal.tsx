/**
 * Phantom Tycoon Roster Modal (Staff & Guests)
 * Traced to design-system.md §2 (zero-clutter inspector)
 */

import type { TycoonState } from '../sim/world';

interface RosterModalProps {
  sim: TycoonState;
  rosterTab: 'guests' | 'staff';
  onTabChange: (tab: 'guests' | 'staff') => void;
  onSelectEntity: (kind: 'guest' | 'staff', id: number) => void;
  onClose: () => void;
}

export function RosterModal({
  sim,
  rosterTab,
  onTabChange,
  onSelectEntity,
  onClose,
}: RosterModalProps) {
  const { guests, staff } = sim.world;

  return (
    <div className="fixed left-3 top-16 bottom-3 z-30 w-[430px] bg-[#0f1420]/85 backdrop-blur-md border border-amber-200/15 shadow-2xl flex flex-col">
      {/* Header with Tabs */}
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <div className="flex gap-1">
          <button
            onClick={() => onTabChange('staff')}
            className={`px-3 py-1.5 text-sm font-display tracking-wide transition-colors ${
              rosterTab === 'staff'
                ? 'bg-[#182033]/90 border border-amber-300/40 text-amber-100'
                : 'text-amber-200/60 hover:text-amber-100'
            }`}
            style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}
          >
            Staff ({staff.length})
          </button>
          <button
            onClick={() => onTabChange('guests')}
            className={`px-3 py-1.5 text-sm font-display tracking-wide transition-colors ${
              rosterTab === 'guests'
                ? 'bg-[#182033]/90 border border-amber-300/40 text-amber-100'
                : 'text-amber-200/60 hover:text-amber-100'
            }`}
            style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}
          >
            Guests ({guests.length})
          </button>
        </div>

        <button
          onClick={onClose}
          className="text-amber-200/60 hover:text-amber-100 text-sm transition-colors"
          title="Close (Esc)"
        >
          ✕
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {rosterTab === 'staff' ? (
          <div className="divide-y divide-white/10">
            {staff.map((s) => (
              <button
                key={s.id}
                onClick={() => onSelectEntity('staff', s.id)}
                className="w-full px-3 py-3 flex flex-col gap-2 hover:bg-[#182033]/50 transition-colors text-left"
              >
                {/* Name & Role */}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-amber-100 font-display" style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}>
                      {s.name}
                    </div>
                    <div className="text-xs text-amber-200/60">
                      {s.role}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono tabular-nums text-[#fbbf24] text-sm">
                      ${s.wage}/d
                    </div>
                  </div>
                </div>

                {/* Stamina Bar */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-amber-200/60 w-16">Stamina</span>
                  <div className="flex-1 h-2 bg-black/30 border border-white/10 rounded overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        s.stamina >= 60
                          ? 'bg-emerald-400'
                          : s.stamina >= 30
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                      }`}
                      style={{ width: `${s.stamina}%` }}
                    />
                  </div>
                  <span className="font-mono tabular-nums text-xs text-amber-200/70 w-10 text-right">
                    {Math.round(s.stamina)}%
                  </span>
                </div>

                {/* State Badge */}
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-xs font-mono ${
                      s.state === 'break'
                        ? 'bg-rose-900/40 border border-rose-400/30 text-rose-300'
                        : 'bg-emerald-900/40 border border-emerald-400/30 text-emerald-300'
                    }`}
                  >
                    {s.state === 'break' ? 'Break' : 'Working'}
                  </span>
                  <span className="text-xs text-amber-200/50">
                    {s.state === 'walking' && 'Walking'}
                    {s.state === 'working' && 'At Station'}
                    {s.state === 'break' && 'Resting'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {guests.map((g) => (
              <button
                key={g.id}
                onClick={() => onSelectEntity('guest', g.id)}
                className="w-full px-3 py-3 flex flex-col gap-2 hover:bg-[#182033]/50 transition-colors text-left"
              >
                {/* Name & VIP Badge */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="text-amber-100 font-display" style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}>
                      {g.name}
                    </div>
                    {g.vip && (
                      <span className="inline-block px-1.5 py-0.5 bg-[#e879f9]/20 border border-[#e879f9]/40 rounded text-[10px] font-mono text-[#e879f9]">
                        VIP
                      </span>
                    )}
                  </div>
                  <div className="font-mono tabular-nums text-emerald-400 text-sm">
                    ${g.spent}
                  </div>
                </div>

                {/* Mood Bar */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-amber-200/60 w-16">Mood</span>
                  <div className="flex-1 h-2 bg-black/30 border border-white/10 rounded overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        g.mood >= 60
                          ? 'bg-emerald-400'
                          : g.mood >= 30
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, g.mood))}%` }}
                    />
                  </div>
                  <span className="font-mono tabular-nums text-xs text-amber-200/70 w-10 text-right">
                    {Math.round(g.mood)}
                  </span>
                </div>

                {/* State & Cash */}
                <div className="flex items-center justify-between text-xs">
                  <span
                    className={`inline-block px-2 py-0.5 rounded font-mono ${
                      g.state === 'leaving'
                        ? 'bg-amber-900/40 border border-amber-400/30 text-amber-300'
                        : g.state === 'queuing'
                        ? 'bg-indigo-900/40 border border-indigo-400/30 text-indigo-300'
                        : g.state === 'riding'
                        ? 'bg-emerald-900/40 border border-emerald-400/30 text-emerald-300'
                        : 'bg-slate-900/40 border border-slate-400/30 text-slate-300'
                    }`}
                  >
                    {g.state === 'arriving' && 'Arriving'}
                    {g.state === 'walking' && 'Walking'}
                    {g.state === 'queuing' && 'Queuing'}
                    {g.state === 'riding' && 'Riding'}
                    {g.state === 'choosing' && 'Choosing'}
                    {g.state === 'leaving' && 'Leaving'}
                  </span>
                  <span className="text-amber-200/60">
                    Cash: <span className="font-mono tabular-nums text-[#fbbf24]">${g.cash}</span>
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
