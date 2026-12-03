/**
 * Phantom Tycoon Build Bar (Attraction Selection)
 * Traced to design-system.md §2 (compact build menu with affordability)
 */

import type { AttractionType } from '../sim/world';
import { getAttractionDef } from '../sim/catalog';

interface BuildBarProps {
  gold: number;
  selectedAttraction: AttractionType | null;
  onSelectAttraction: (type: AttractionType) => void;
}

const ATTRACTIONS: AttractionType[] = ['haunted_crypt', 'potion_parlour', 'clockwork_seance', 'ghoul_bistro'];

export function BuildBar({ gold, selectedAttraction, onSelectAttraction }: BuildBarProps) {
  return (
    <div className="fixed left-3 bottom-3 z-20 bg-[#0f1420]/85 backdrop-blur-md border border-amber-200/15 shadow-2xl px-3 py-3">
      <div className="text-amber-200/60 text-xs tracking-widest uppercase mb-2 font-mono">
        ATTRACTIONS
      </div>
      
      <div className="flex gap-2">
        {ATTRACTIONS.map((type, idx) => {
          const def = getAttractionDef(type);
          const canAfford = gold >= def.cost;
          const isSelected = selectedAttraction === type;

          return (
            <button
              key={type}
              onClick={() => onSelectAttraction(type)}
              className={`relative flex flex-col gap-1.5 px-3 py-2 w-36 border transition-all ${
                isSelected
                  ? 'bg-[#182033]/95 border-[#fbbf24] shadow-lg'
                  : canAfford
                  ? 'bg-[#182033]/90 border-amber-300/40 hover:border-amber-300/60'
                  : 'bg-[#0f1420]/50 border-white/10 opacity-50 cursor-not-allowed'
              }`}
              disabled={!canAfford}
            >
              {/* Hotkey Badge */}
              <div className="absolute top-1 right-1 w-5 h-5 bg-amber-900/40 border border-amber-300/30 rounded flex items-center justify-center">
                <span className="text-[10px] font-mono text-amber-200/80">{idx + 1}</span>
              </div>

              {/* Name */}
              <div
                className="font-display text-sm text-amber-100 tracking-wide pr-7"
                style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}
              >
                {def.name}
              </div>

              {/* Stats */}
              <div className="flex flex-col gap-0.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-amber-200/60">Cost:</span>
                  <span className={`font-mono tabular-nums ${canAfford ? 'text-[#fbbf24]' : 'text-rose-400'}`}>
                    ${def.cost}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-200/60">Ticket:</span>
                  <span className="font-mono tabular-nums text-emerald-400">
                    ${def.ticket}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-200/60">Upkeep:</span>
                  <span className="font-mono tabular-nums text-amber-200/70">
                    ${def.upkeep}/d
                  </span>
                </div>
              </div>

              {/* Capacity & Mood (small) */}
              <div className="text-[10px] text-amber-200/50 border-t border-white/10 pt-1 mt-0.5">
                Cap: {def.capacity} · +{def.moodBonus} mood
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
