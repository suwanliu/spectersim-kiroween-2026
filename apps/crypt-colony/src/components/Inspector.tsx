// apps/crypt-colony/src/components/Inspector.tsx

import { useColonyStore } from '../store';
import { getBuildingDef } from '../sim/world';

export function Inspector() {
  const sim = useColonyStore((s) => s.sim);
  const selectedColonistId = useColonyStore((s) => s.selectedColonistId);
  const selectedStructureId = useColonyStore((s) => s.selectedStructureId);
  const selectColonist = useColonyStore((s) => s.selectColonist);
  const selectStructure = useColonyStore((s) => s.selectStructure);
  const removeSelectedStructure = useColonyStore((s) => s.removeSelectedStructure);
  const stokeSelectedHearth = useColonyStore((s) => s.stokeSelectedHearth);

  // Find selected entity
  const colonist =
    selectedColonistId !== null
      ? sim.world.colonists.find((c) => c.id === selectedColonistId)
      : undefined;

  const structure =
    selectedStructureId !== null
      ? sim.world.structures.find((s) => s.id === selectedStructureId)
      : undefined;

  if (!colonist && !structure) return null;

  const handleClose = () => {
    selectColonist(null);
    selectStructure(null);
  };

  if (colonist) {
    const staminaPercent = Math.round(colonist.stamina);
    const bodyHeatPercent = Math.round(colonist.bodyHeat);
    const bodyHeatColor = bodyHeatPercent < 30 ? '#f43f5e' : '#f5a623';

    return (
      <div className="fixed right-3 top-16 z-20 w-72 bg-[#0f1420]/85 backdrop-blur-md border border-amber-200/15 shadow-2xl rounded-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
          <div>
            <h2 className="font-display text-sm tracking-wide text-amber-100">
              {colonist.name}
            </h2>
            <div className="mt-0.5 inline-block px-2 py-0.5 rounded text-[10px] font-mono bg-[#38f2d8]/20 text-[#38f2d8]">
              {colonist.role}
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-amber-100/60 hover:text-amber-100 transition-colors text-xs"
            title="Close (Esc)"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-3 space-y-3">
          {/* Task */}
          <div>
            <div className="text-[10px] text-amber-100/50 mb-1 uppercase tracking-wide">
              Current Task
            </div>
            <div className="font-mono text-xs text-amber-100">{colonist.taskLabel}</div>
          </div>

          {/* Stamina Bar */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="text-[10px] text-amber-100/50 uppercase tracking-wide">
                Stamina
              </div>
              <div className="font-mono tabular-nums text-xs text-amber-100">
                {staminaPercent}%
              </div>
            </div>
            <div className="h-2 bg-[#0a0d14]/60 rounded-full overflow-hidden border border-white/10">
              <div
                className="h-full bg-[#38f2d8] transition-all"
                style={{ width: `${staminaPercent}%` }}
              />
            </div>
          </div>

          {/* Body Heat Bar */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="text-[10px] text-amber-100/50 uppercase tracking-wide">
                Body Heat
              </div>
              <div
                className="font-mono tabular-nums text-xs"
                style={{ color: bodyHeatColor }}
              >
                {bodyHeatPercent}%
              </div>
            </div>
            <div className="h-2 bg-[#0a0d14]/60 rounded-full overflow-hidden border border-white/10">
              <div
                className="h-full transition-all"
                style={{
                  width: `${bodyHeatPercent}%`,
                  backgroundColor: bodyHeatColor,
                }}
              />
            </div>
          </div>

          {/* Position */}
          <div>
            <div className="text-[10px] text-amber-100/50 mb-1 uppercase tracking-wide">
              Position
            </div>
            <div className="font-mono text-xs text-amber-100">
              ({colonist.pos.x}, {colonist.pos.y})
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (structure) {
    const selectedStructure = structure;
    const buildingDef = getBuildingDef(selectedStructure.type);
    const builtPercent = Math.round(structure.built);
    const isHearth = structure.type === 'soul_hearth';
    const isLit = isHearth && (structure as any).lit !== false; // Assuming hearth has `lit` property

    return (
      <div className="fixed right-3 top-16 z-20 w-72 bg-[#0f1420]/85 backdrop-blur-md border border-amber-200/15 shadow-2xl rounded-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
          <div>
            <h2 className="font-display text-sm tracking-wide text-amber-100">
              {buildingDef.name}
            </h2>
          </div>
          <button
            onClick={handleClose}
            className="text-amber-100/60 hover:text-amber-100 transition-colors text-xs"
            title="Close (Esc)"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-3 space-y-3">
          {/* Footprint */}
          <div>
            <div className="text-[10px] text-amber-100/50 mb-1 uppercase tracking-wide">
              Footprint
            </div>
            <div className="font-mono text-xs text-amber-100">
              {structure.fp.w}×{structure.fp.h}
            </div>
          </div>

          {/* Built Progress */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="text-[10px] text-amber-100/50 uppercase tracking-wide">
                Construction
              </div>
              <div className="font-mono tabular-nums text-xs text-amber-100">
                {builtPercent}%
              </div>
            </div>
            <div className="h-2 bg-[#0a0d14]/60 rounded-full overflow-hidden border border-white/10">
              <div
                className="h-full bg-[#f5a623] transition-all"
                style={{ width: `${builtPercent}%` }}
              />
            </div>
          </div>

          {/* Hearth Status */}
          {isHearth && builtPercent === 100 && (
            <div>
              <div className="text-[10px] text-amber-100/50 mb-1 uppercase tracking-wide">
                Status
              </div>
              <div
                className={`inline-block px-2 py-1 rounded text-xs font-mono ${
                  isLit
                    ? 'bg-[#f5a623]/20 text-[#f5a623]'
                    : 'bg-[#f43f5e]/20 text-[#f43f5e]'
                }`}
              >
                {isLit ? '🔥 Lit' : '⚫ Unlit'}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
            {isHearth && builtPercent === 100 && (
              <button
                onClick={stokeSelectedHearth}
                className="px-3 py-2 rounded text-xs font-mono bg-[#f5a623]/20 border border-[#f5a623]/40 text-[#f5a623] hover:bg-[#f5a623]/30 transition-colors"
              >
                🔥 Stoke Hearth
              </button>
            )}
            <button
              onClick={removeSelectedStructure}
              className="px-3 py-2 rounded text-xs font-mono bg-[#f43f5e]/20 border border-[#f43f5e]/40 text-[#f43f5e] hover:bg-[#f43f5e]/30 transition-colors"
            >
              🗑 Demolish
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
