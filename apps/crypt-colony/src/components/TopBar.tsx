// apps/crypt-colony/src/components/TopBar.tsx

import { useColonyStore } from '../store';
import { SEASONS, type SeasonName } from '../sim/catalog';

const SEASON_COLORS: Record<SeasonName, string> = {
  'Autumn': '#f5a623',
  'Blood Moon': '#f43f5e',
  'Frost': '#38f2d8',
  'Thaw': '#34d399',
};

const TIME_LABELS = ['Day', 'Dusk', 'Night', 'Dawn'];

export function TopBar() {
  const sim = useColonyStore((s) => s.sim);
  const speed = useColonyStore((s) => s.speed);
  const buildMenuOpen = useColonyStore((s) => s.buildMenuOpen);
  const muted = useColonyStore((s) => s.muted);
  const setSpeed = useColonyStore((s) => s.setSpeed);
  const toggleBuildMenu = useColonyStore((s) => s.toggleBuildMenu);
  const toggleMute = useColonyStore((s) => s.toggleMute);
  const save = useColonyStore((s) => s.save);

  const { ledger, world, tod } = sim;
  const season = SEASONS[world.seasonIndex % SEASONS.length] ?? SEASONS[0]!;
  const seasonName = season.name;

  // Compute time-of-day label
  const todIndex = Math.floor(tod * 4) % 4;
  const todLabel = TIME_LABELS[todIndex];

  // Compute deltas (simplified - in production would track prev frame)
  const timberDelta = '+4';
  const stoneDelta = '+2';
  const ectoDelta = '+3';
  const rationDelta = '+5';

  const warmth = world.warmth ?? 100;
  const warmthColor = warmth < 30 ? '#f43f5e' : '#f5a623';

  return (
    <div className="fixed top-0 inset-x-0 z-20 h-12 flex items-center justify-between px-3 gap-2 bg-[#0f1420]/85 backdrop-blur-md border-b border-amber-200/15 shadow-2xl">
      {/* Left: Emblem + Title */}
      <div className="flex items-center gap-2 shrink-0">
        <svg width="28" height="28" viewBox="0 0 28 28" className="shrink-0">
          <path
            d="M14 2 L8 10 L2 10 L2 20 L8 20 L8 26 L20 26 L20 20 L26 20 L26 10 L20 10 Z M14 12 L14 18 M11 15 L17 15"
            fill="none"
            stroke="#38f2d8"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <h1 className="font-display text-lg tracking-wide text-amber-100 whitespace-nowrap shrink-0">
          CRYPT COLONY
        </h1>
      </div>

      {/* Center-Left: Resource Pills */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Timber */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#0a0d14]/60 border border-white/10 whitespace-nowrap shrink-0">
          <svg width="14" height="14" viewBox="0 0 14 14">
            <rect x="5" y="1" width="4" height="12" fill="#8b4513" />
            <rect x="4" y="3" width="6" height="2" fill="#6b3410" />
            <rect x="4" y="8" width="6" height="2" fill="#6b3410" />
          </svg>
          <span className="font-mono tabular-nums text-xs text-amber-100">
            {ledger.balances.timber ?? 0}
          </span>
          <span className="font-mono tabular-nums text-[10px] text-emerald-400">
            {timberDelta}
          </span>
        </div>

        {/* Stone */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#0a0d14]/60 border border-white/10 whitespace-nowrap shrink-0">
          <svg width="14" height="14" viewBox="0 0 14 14">
            <path d="M7 2 L11 5 L10 11 L4 11 L3 5 Z" fill="#6b7280" stroke="#9ca3af" strokeWidth="1" />
          </svg>
          <span className="font-mono tabular-nums text-xs text-amber-100">
            {ledger.balances.stone ?? 0}
          </span>
          <span className="font-mono tabular-nums text-[10px] text-emerald-400">
            {stoneDelta}
          </span>
        </div>

        {/* Ectoplasm */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#0a0d14]/60 border border-white/10 whitespace-nowrap shrink-0">
          <svg width="14" height="14" viewBox="0 0 14 14">
            <circle cx="7" cy="7" r="5" fill="none" stroke="#38f2d8" strokeWidth="1.5" opacity="0.6" />
            <circle cx="7" cy="7" r="2.5" fill="#38f2d8" opacity="0.8" />
          </svg>
          <span className="font-mono tabular-nums text-xs text-[#38f2d8]">
            {ledger.balances.ecto ?? 0}
          </span>
          <span className="font-mono tabular-nums text-[10px] text-emerald-400">
            {ectoDelta}
          </span>
        </div>

        {/* Rations */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#0a0d14]/60 border border-white/10 whitespace-nowrap shrink-0">
          <svg width="14" height="14" viewBox="0 0 14 14">
            <ellipse cx="7" cy="10" rx="4" ry="2" fill="#8b4513" />
            <path d="M7 4 Q5 6 7 10 Q9 6 7 4" fill="#d4a574" />
          </svg>
          <span className="font-mono tabular-nums text-xs text-amber-100">
            {ledger.balances.rations ?? 0}
          </span>
          <span className="font-mono tabular-nums text-[10px] text-emerald-400">
            {rationDelta}
          </span>
        </div>

        {/* Warmth */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#0a0d14]/60 border border-white/10 whitespace-nowrap shrink-0">
          <svg width="14" height="14" viewBox="0 0 14 14">
            <path
              d="M7 2 L8 6 L11 5 L8 8 L10 11 L7 9 L4 11 L6 8 L3 5 L6 6 Z"
              fill={warmthColor}
              opacity="0.9"
            />
          </svg>
          <span className="font-mono tabular-nums text-xs" style={{ color: warmthColor }}>
            {Math.round(warmth)}%
          </span>
        </div>
      </div>

      {/* Center-Right: Day/Season/Time */}
      <div
        className="flex items-center gap-1.5 px-3 py-1 rounded bg-[#0a0d14]/60 border whitespace-nowrap shrink-0"
        style={{ borderColor: SEASON_COLORS[seasonName] + '40' }}
      >
        <span className="font-mono tabular-nums text-xs text-amber-100">
          Day {sim.day}
        </span>
        <span className="text-white/30">·</span>
        <span
          className="font-display text-xs tracking-wide"
          style={{ color: SEASON_COLORS[seasonName] }}
        >
          {seasonName}
        </span>
        <span className="text-white/30">·</span>
        <span className="font-mono text-xs text-amber-100/70">{todLabel}</span>
      </div>

      {/* Right: Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Speed Controls */}
        <div className="flex items-center gap-0.5 bg-[#0a0d14]/60 border border-white/10 rounded overflow-hidden">
          <button
            onClick={() => setSpeed(0)}
            className={`px-2 py-1 text-xs font-mono transition-colors ${
              speed === 0
                ? 'bg-[#182033] text-amber-300'
                : 'text-amber-100/60 hover:text-amber-100 hover:bg-white/5'
            }`}
            title="Pause (Space)"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" className="inline-block">
              <rect x="2" y="2" width="3" height="8" fill="currentColor" />
              <rect x="7" y="2" width="3" height="8" fill="currentColor" />
            </svg>
          </button>
          <button
            onClick={() => setSpeed(1)}
            className={`px-2 py-1 text-xs font-mono transition-colors ${
              speed === 1
                ? 'bg-[#182033] text-amber-300'
                : 'text-amber-100/60 hover:text-amber-100 hover:bg-white/5'
            }`}
            title="Normal Speed"
          >
            1×
          </button>
          <button
            onClick={() => setSpeed(2)}
            className={`px-2 py-1 text-xs font-mono transition-colors ${
              speed === 2
                ? 'bg-[#182033] text-amber-300'
                : 'text-amber-100/60 hover:text-amber-100 hover:bg-white/5'
            }`}
            title="Double Speed"
          >
            2×
          </button>
          <button
            onClick={() => setSpeed(4)}
            className={`px-2 py-1 text-xs font-mono transition-colors ${
              speed === 4
                ? 'bg-[#182033] text-amber-300'
                : 'text-amber-100/60 hover:text-amber-100 hover:bg-white/5'
            }`}
            title="Quadruple Speed"
          >
            4×
          </button>
        </div>

        {/* Build Toggle */}
        <button
          onClick={() => toggleBuildMenu()}
          className={`px-3 py-1 text-xs font-mono rounded border transition-colors ${
            buildMenuOpen
              ? 'bg-[#182033] border-[#38f2d8] text-[#38f2d8]'
              : 'bg-[#0a0d14]/60 border-white/10 text-amber-100/60 hover:text-amber-100 hover:bg-white/5'
          }`}
          title="Toggle Build Menu (B)"
        >
          B
        </button>

        {/* Save */}
        <button
          onClick={save}
          className="px-3 py-1 text-xs font-mono rounded bg-[#0a0d14]/60 border border-white/10 text-amber-100/60 hover:text-amber-100 hover:bg-white/5 transition-colors"
          title="Save Game"
        >
          Save
        </button>

        {/* Mute */}
        <button
          onClick={toggleMute}
          className="px-2 py-1 text-xs rounded bg-[#0a0d14]/60 border border-white/10 text-amber-100/60 hover:text-amber-100 hover:bg-white/5 transition-colors"
          title="Toggle Mute (M)"
        >
          {muted ? (
            <svg width="14" height="14" viewBox="0 0 14 14" className="inline-block">
              <path d="M4 5 L7 5 L10 2 L10 12 L7 9 L4 9 Z" fill="currentColor" />
              <line x1="11" y1="5" x2="13" y2="9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="13" y1="5" x2="11" y2="9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 14 14" className="inline-block">
              <path d="M4 5 L7 5 L10 2 L10 12 L7 9 L4 9 Z" fill="currentColor" />
              <path d="M11 5 Q13 7 11 9" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
