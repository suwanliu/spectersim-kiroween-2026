/**
 * Phantom Tycoon Inspector Card (Entity Details)
 * Traced to design-system.md §2 (zero-clutter inspector w-72)
 */

import type { ReactNode } from 'react';
import type { TycoonState } from '../sim/world';
import { getAttractionDef } from '../sim/catalog';

interface InspectorProps {
  sim: TycoonState;
  selectedEntity: { kind: 'guest' | 'staff' | 'attraction'; id: number } | null;
  onClose: () => void;
}

export function Inspector({ sim, selectedEntity, onClose }: InspectorProps) {
  if (!selectedEntity) return null;

  const { kind, id } = selectedEntity;
  const { guests, staff, attractions } = sim.world;

  let content: ReactNode;

  if (kind === 'guest') {
    const guest = guests.find((g) => g.id === id);
    if (!guest) return null;

    content = (
      <>
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="font-display text-lg text-amber-100" style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}>
              {guest.name}
            </div>
            <div className="text-xs text-amber-200/60">Guest</div>
          </div>
          {guest.vip && (
            <span className="inline-block px-2 py-1 bg-[#e879f9]/20 border border-[#e879f9]/40 rounded text-xs font-mono text-[#e879f9]">
              VIP
            </span>
          )}
        </div>

        {/* Mood Bar */}
        <div className="mb-3">
          <div className="flex justify-between text-xs text-amber-200/60 mb-1">
            <span>Mood</span>
            <span className="font-mono tabular-nums">{Math.round(guest.mood)}%</span>
          </div>
          <div className="h-2 bg-black/30 border border-white/10 rounded overflow-hidden">
            <div
              className={`h-full transition-all ${
                guest.mood >= 60
                  ? 'bg-emerald-400'
                  : guest.mood >= 30
                  ? 'bg-amber-400'
                  : 'bg-rose-400'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, guest.mood))}%` }}
            />
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="bg-black/20 border border-white/10 rounded px-2 py-1.5">
            <div className="text-[10px] text-amber-200/60 uppercase">Cash</div>
            <div className="font-mono tabular-nums text-[#fbbf24] text-sm">
              ${guest.cash}
            </div>
          </div>
          <div className="bg-black/20 border border-white/10 rounded px-2 py-1.5">
            <div className="text-[10px] text-amber-200/60 uppercase">Spent</div>
            <div className="font-mono tabular-nums text-emerald-400 text-sm">
              ${guest.spent}
            </div>
          </div>
        </div>

        {/* State */}
        <div className="mb-3">
          <div className="text-[10px] text-amber-200/60 uppercase mb-1">Status</div>
          <span
            className={`inline-block px-2 py-1 rounded text-xs font-mono ${
              guest.state === 'leaving'
                ? 'bg-amber-900/40 border border-amber-400/30 text-amber-300'
                : guest.state === 'queuing'
                ? 'bg-indigo-900/40 border border-indigo-400/30 text-indigo-300'
                : guest.state === 'riding'
                ? 'bg-emerald-900/40 border border-emerald-400/30 text-emerald-300'
                : 'bg-slate-900/40 border border-slate-400/30 text-slate-300'
            }`}
          >
            {guest.state === 'arriving' && 'Arriving'}
            {guest.state === 'walking' && 'Walking'}
            {guest.state === 'queuing' && 'Queuing'}
            {guest.state === 'riding' && 'Riding'}
            {guest.state === 'choosing' && 'Choosing Next'}
            {guest.state === 'leaving' && 'Leaving Park'}
          </span>
        </div>

        {/* Target */}
        {guest.targetAttractionId && (() => {
          const targetAttr = sim.world.attractions.find(a => a.id === guest.targetAttractionId);
          const targetDef = targetAttr ? getAttractionDef(targetAttr.type) : null;
          return targetDef ? (
            <div className="text-xs text-amber-200/60">
              Target: <span className="text-amber-100">{targetDef.name}</span>
            </div>
          ) : null;
        })()}
      </>
    );
  } else if (kind === 'staff') {
    const member = staff.find((s) => s.id === id);
    if (!member) return null;

    content = (
      <>
        <div className="mb-3">
          <div className="font-display text-lg text-amber-100" style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}>
            {member.name}
          </div>
          <div className="text-xs text-amber-200/60">{member.role}</div>
        </div>

        {/* Wage */}
        <div className="mb-3">
          <div className="bg-black/20 border border-white/10 rounded px-2 py-1.5">
            <div className="text-[10px] text-amber-200/60 uppercase">Daily Wage</div>
            <div className="font-mono tabular-nums text-[#fbbf24] text-sm">
              ${member.wage}/day
            </div>
          </div>
        </div>

        {/* Stamina Bar */}
        <div className="mb-3">
          <div className="flex justify-between text-xs text-amber-200/60 mb-1">
            <span>Stamina</span>
            <span className="font-mono tabular-nums">{Math.round(member.stamina)}%</span>
          </div>
          <div className="h-2 bg-black/30 border border-white/10 rounded overflow-hidden">
            <div
              className={`h-full transition-all ${
                member.stamina >= 60
                  ? 'bg-emerald-400'
                  : member.stamina >= 30
                  ? 'bg-amber-400'
                  : 'bg-rose-400'
              }`}
              style={{ width: `${member.stamina}%` }}
            />
          </div>
        </div>

        {/* State */}
        <div className="mb-3">
          <div className="text-[10px] text-amber-200/60 uppercase mb-1">Status</div>
          <span
            className={`inline-block px-2 py-1 rounded text-xs font-mono ${
              member.state === 'break'
                ? 'bg-rose-900/40 border border-rose-400/30 text-rose-300'
                : 'bg-emerald-900/40 border border-emerald-400/30 text-emerald-300'
            }`}
          >
            {member.state === 'break' ? 'On Break' : 'Working'}
          </span>
        </div>

        {/* Assignment */}
        {member.assignedAttractionId && (() => {
          const assignedAttr = sim.world.attractions.find(a => a.id === member.assignedAttractionId);
          const assignedDef = assignedAttr ? getAttractionDef(assignedAttr.type) : null;
          return assignedDef ? (
            <div className="text-xs text-amber-200/60">
              Assigned: <span className="text-amber-100">{assignedDef.name}</span>
            </div>
          ) : null;
        })()}
      </>
    );
  } else {
    // Attraction
    const attr = attractions.find((a) => a.id === id);
    if (!attr) return null;

    const def = getAttractionDef(attr.type);

    content = (
      <>
        <div className="mb-3">
          <div className="font-display text-lg text-amber-100" style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}>
            {def.name}
          </div>
          <div className="text-xs text-amber-200/60">Attraction</div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="bg-black/20 border border-white/10 rounded px-2 py-1.5">
            <div className="text-[10px] text-amber-200/60 uppercase">Ticket</div>
            <div className="font-mono tabular-nums text-emerald-400 text-sm">
              ${def.ticket}
            </div>
          </div>
          <div className="bg-black/20 border border-white/10 rounded px-2 py-1.5">
            <div className="text-[10px] text-amber-200/60 uppercase">Upkeep</div>
            <div className="font-mono tabular-nums text-amber-200/70 text-sm">
              ${def.upkeep}/d
            </div>
          </div>
        </div>

        {/* Today's Performance */}
        <div className="bg-[#182033]/50 border border-white/10 rounded px-2 py-2 mb-3">
          <div className="text-[10px] text-amber-200/60 uppercase mb-2">Today's Performance</div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-amber-200/70">Visitors</span>
              <span className="font-mono tabular-nums text-amber-100">
                {attr.visitorsToday || 0}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-amber-200/70">Revenue</span>
              <span className="font-mono tabular-nums text-emerald-400">
                ${attr.revenueToday || 0}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-amber-200/70">Queue</span>
              <span className="font-mono tabular-nums text-amber-100">
                {attr.queueIds?.length || 0}
              </span>
            </div>
          </div>
        </div>

        {/* Capacity & Mood */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-black/20 border border-white/10 rounded px-2 py-1.5">
            <div className="text-[10px] text-amber-200/60 uppercase">Capacity</div>
            <div className="font-mono tabular-nums text-amber-100 text-sm">
              {def.capacity}
            </div>
          </div>
          <div className="bg-black/20 border border-white/10 rounded px-2 py-1.5">
            <div className="text-[10px] text-amber-200/60 uppercase">Mood</div>
            <div className="font-mono tabular-nums text-emerald-400 text-sm">
              +{def.moodBonus}
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="fixed right-3 top-16 z-30 w-72 bg-[#0f1420]/85 backdrop-blur-md border border-amber-200/15 shadow-2xl px-3 py-3">
      <div className="flex justify-end mb-2">
        <button
          onClick={onClose}
          className="text-amber-200/60 hover:text-amber-100 text-sm transition-colors"
          title="Close (Esc)"
        >
          ✕
        </button>
      </div>
      {content}
    </div>
  );
}
