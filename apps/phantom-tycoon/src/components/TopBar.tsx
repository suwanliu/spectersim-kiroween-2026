/**
 * Phantom Tycoon Top Bar
 * Traced to design-system.md §2 (compact h-12, gilded gold accents)
 */

import type { TycoonState } from '../sim/world';

interface TopBarProps {
  sim: TycoonState;
  goldDelta: number;
  speed: 0 | 1 | 2 | 4;
  muted: boolean;
  onSpeedChange: (speed: 0 | 1 | 2 | 4) => void;
  onToggleRoster: () => void;
  onTogglePnL: () => void;
  onUpgradePath: () => void;
  onSave: () => void;
  onToggleMute: () => void;
}

export function TopBar({
  sim,
  goldDelta,
  speed,
  muted,
  onSpeedChange,
  onToggleRoster,
  onTogglePnL,
  onUpgradePath,
  onSave,
  onToggleMute,
}: TopBarProps) {
  const gold = sim.ledger.balances.gold || 0;
  const guestCount = sim.world.guests.length;
  
  // Calculate satisfaction (0-5 stars) — convert 0-100 to 0-5 scale
  const satisfaction = sim.world.satisfaction;
  const starRating = Math.min(5, Math.max(0, satisfaction / 20));
  const fullStars = Math.round(starRating);

  return (
    <div className="fixed top-0 inset-x-0 z-20 h-12 bg-[#0f1420]/85 backdrop-blur-md border-b border-amber-200/15 shadow-2xl flex items-center justify-between px-3 gap-2">
      {/* Left: Emblem + Title */}
      <div className="flex items-center gap-2 shrink-0">
        <svg width="28" height="28" viewBox="0 0 28 28" className="shrink-0">
          <circle cx="14" cy="14" r="13" fill="none" stroke="#fbbf24" strokeWidth="1.5" />
          <path
            d="M14 6 L18 12 L14 10 L10 12 Z M14 10 L14 22 M9 18 L14 20 L19 18"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="font-display text-amber-100 tracking-wide whitespace-nowrap" style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}>
          PHANTOM TYCOON
        </span>
      </div>

      {/* Center: Resource Pills */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Gold Balance */}
        <div className="flex items-center gap-1.5 px-3 py-1 bg-[#182033]/90 border border-amber-300/40 rounded whitespace-nowrap">
          <svg width="14" height="14" viewBox="0 0 14 14" className="shrink-0">
            <circle cx="7" cy="7" r="6" fill="none" stroke="#fbbf24" strokeWidth="1.5" />
            <text x="7" y="10" textAnchor="middle" fill="#fbbf24" fontSize="10" fontWeight="bold">$</text>
          </svg>
          <span className="font-mono tabular-nums text-[#fbbf24] text-sm font-semibold">
            {gold.toLocaleString()}
          </span>
          {goldDelta !== 0 && (
            <span className={`font-mono tabular-nums text-xs ${goldDelta > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {goldDelta > 0 ? '▲' : '▼'}{Math.abs(goldDelta)}
            </span>
          )}
        </div>

        {/* Day Counter */}
        <div className="px-3 py-1 bg-[#182033]/90 border border-white/10 rounded whitespace-nowrap">
          <span className="font-mono tabular-nums text-amber-200/90 text-sm">
            Day {sim.day}
          </span>
        </div>

        {/* Guest Satisfaction */}
        <div className="flex items-center gap-1.5 px-3 py-1 bg-[#182033]/90 border border-white/10 rounded whitespace-nowrap">
          <span className="text-amber-300 text-sm">
            {Array.from({ length: fullStars }).map((_, i) => (
              <span key={`full-${i}`}>★</span>
            ))}
            {Array.from({ length: 5 - fullStars }).map((_, i) => (
              <span key={`empty-${i}`} className="text-white/20">☆</span>
            ))}
          </span>
          <span className="font-mono tabular-nums text-amber-200/90 text-xs">
            {starRating.toFixed(1)}
          </span>
        </div>

        {/* Guest Count */}
        <div className="px-3 py-1 bg-[#182033]/90 border border-white/10 rounded whitespace-nowrap">
          <span className="font-mono tabular-nums text-amber-200/90 text-sm">
            {guestCount} Guest{guestCount !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Right: Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Speed Controls */}
        <div className="flex items-center gap-1 px-2 py-1 bg-[#182033]/90 border border-white/10 rounded">
          {[0, 1, 2, 4].map((s) => (
            <button
              key={s}
              onClick={() => onSpeedChange(s as 0 | 1 | 2 | 4)}
              className={`px-2 py-0.5 text-xs font-mono tabular-nums transition-colors ${
                speed === s
                  ? 'bg-amber-300/40 text-amber-100'
                  : 'text-amber-200/60 hover:text-amber-100'
              }`}
            >
              {s === 0 ? 'Pause' : `${s}x`}
            </button>
          ))}
        </div>

        {/* Roster Button */}
        <button
          onClick={onToggleRoster}
          className="px-3 py-1 bg-[#182033]/90 border border-white/10 hover:border-amber-300/40 rounded text-amber-200/90 hover:text-amber-100 text-sm transition-colors whitespace-nowrap"
          title="Roster (R)"
        >
          <span className="font-mono">R</span>
        </button>

        {/* P&L Button */}
        <button
          onClick={onTogglePnL}
          className="px-3 py-1 bg-[#182033]/90 border border-white/10 hover:border-amber-300/40 rounded text-amber-200/90 hover:text-amber-100 text-sm transition-colors whitespace-nowrap"
          title="Profit & Loss (P)"
        >
          <span className="font-mono">P</span>
        </button>

        {/* Path Upgrade */}
        <button
          onClick={onUpgradePath}
          className="px-3 py-1 bg-[#182033]/90 border border-white/10 hover:border-amber-300/40 rounded text-amber-200/90 hover:text-amber-100 text-xs transition-colors whitespace-nowrap"
          title="Upgrade Paths"
        >
          Path↑
        </button>

        {/* Save */}
        <button
          onClick={onSave}
          className="px-2 py-1 bg-[#182033]/90 border border-white/10 hover:border-emerald-400/40 rounded text-amber-200/90 hover:text-emerald-400 transition-colors whitespace-nowrap"
          title="Save Game"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" className="inline-block">
            <rect x="2" y="1" width="10" height="12" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <rect x="2" y="1" width="10" height="4" fill="currentColor" opacity="0.3" />
            <rect x="5" y="1" width="4" height="3" fill="#0a0d14" />
            <rect x="4" y="8" width="6" height="4" fill="currentColor" opacity="0.5" />
          </svg>
        </button>

        {/* Mute */}
        <button
          onClick={onToggleMute}
          className="px-2 py-1 bg-[#182033]/90 border border-white/10 hover:border-amber-300/40 rounded text-amber-200/90 hover:text-amber-100 transition-colors whitespace-nowrap"
          title="Mute (M)"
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
