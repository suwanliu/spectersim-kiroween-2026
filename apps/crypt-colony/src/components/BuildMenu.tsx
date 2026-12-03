// apps/crypt-colony/src/components/BuildMenu.tsx

import { useColonyStore } from '../store';
import { BUILDINGS, type BuildingType } from '../sim/catalog';
import { canAfford } from '@spectersim/sim-core';

const RESOURCE_ICONS: Record<string, React.ReactNode> = {
  timber: (
    <svg width="12" height="12" viewBox="0 0 14 14" className="shrink-0">
      <rect x="5" y="1" width="4" height="12" fill="#8b4513" />
      <rect x="4" y="3" width="6" height="2" fill="#6b3410" />
    </svg>
  ),
  stone: (
    <svg width="12" height="12" viewBox="0 0 14 14" className="shrink-0">
      <path d="M7 2 L11 5 L10 11 L4 11 L3 5 Z" fill="#6b7280" stroke="#9ca3af" strokeWidth="1" />
    </svg>
  ),
  ectoplasm: (
    <svg width="12" height="12" viewBox="0 0 14 14" className="shrink-0">
      <circle cx="7" cy="7" r="5" fill="none" stroke="#38f2d8" strokeWidth="1.5" opacity="0.6" />
      <circle cx="7" cy="7" r="2.5" fill="#38f2d8" opacity="0.8" />
    </svg>
  ),
};

export function BuildMenu() {
  const buildMenuOpen = useColonyStore((s) => s.buildMenuOpen);
  const selectedBuild = useColonyStore((s) => s.selectedBuild);
  const sim = useColonyStore((s) => s.sim);
  const selectBuild = useColonyStore((s) => s.selectBuild);
  const toggleBuildMenu = useColonyStore((s) => s.toggleBuildMenu);

  if (!buildMenuOpen) return null;

  return (
    <div className="fixed left-3 bottom-3 z-20 w-[440px] max-w-[calc(100vw-320px)] bg-[#0f1420]/85 backdrop-blur-md border border-amber-200/15 shadow-2xl rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
        <h2 className="font-display text-sm tracking-wide text-amber-100">
          BUILD STRUCTURES · Keys 1–6
        </h2>
        <button
          onClick={() => toggleBuildMenu(false)}
          className="text-amber-100/60 hover:text-amber-100 transition-colors text-xs"
          title="Close (Esc)"
        >
          ✕
        </button>
      </div>

      {/* Building Grid */}
      <div className="p-3 grid grid-cols-2 gap-2">
        {BUILDINGS.map((building, index) => {
          const affordable = canAfford(sim.ledger, building.cost);
          const selected = selectedBuild === building.type;

          return (
            <button
              key={building.type}
              onClick={() => selectBuild(selected ? null : building.type)}
              disabled={!affordable}
              className={`relative p-2.5 rounded border transition-all text-left ${
                selected
                  ? 'border-[#38f2d8] bg-[#182033]/95 shadow-lg'
                  : affordable
                  ? 'border-amber-200/20 bg-[#0a0d14]/40 hover:border-amber-200/40 hover:bg-[#0a0d14]/60'
                  : 'border-white/5 bg-[#0a0d14]/20 opacity-50 cursor-not-allowed'
              }`}
              title={building.shortDesc}
            >
              {/* Hotkey Badge */}
              <div className="absolute top-1.5 right-1.5 w-5 h-5 flex items-center justify-center rounded bg-[#0a0d14]/80 border border-white/20">
                <span className="text-[10px] font-mono text-amber-200">{index + 1}</span>
              </div>

              {/* Name & Footprint */}
              <div className="mb-1.5">
                <h3 className="font-display text-xs tracking-wide text-amber-100 mb-0.5">
                  {building.name}
                </h3>
                <div className="text-[10px] font-mono text-amber-100/50">
                  {building.w}×{building.h}
                </div>
              </div>

              {/* Description */}
              <p className="text-[10px] text-amber-100/70 leading-tight mb-2 min-h-[28px]">
                {building.shortDesc}
              </p>

              {/* Cost Badges */}
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(building.cost).map(([resource, amount]) => {
                  const balance = sim.ledger.balances[resource] ?? 0;
                  const canAffordThis = balance >= amount;

                  return (
                    <div
                      key={resource}
                      className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                        canAffordThis
                          ? 'bg-[#182033]/60 text-amber-100'
                          : 'bg-[#f43f5e]/10 text-[#f43f5e]'
                      }`}
                    >
                      {RESOURCE_ICONS[resource]}
                      <span>{amount}</span>
                    </div>
                  );
                })}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
