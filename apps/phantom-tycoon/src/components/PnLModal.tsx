/**
 * Phantom Tycoon Profit & Loss Statement Modal
 * Traced to design-system.md §2 (Victorian ledger with sparkline)
 */

import type { TycoonState } from '../sim/world';
import { netProfit } from '@spectersim/sim-core';

interface PnLModalProps {
  sim: TycoonState;
  pnlDay: number;
  onDayChange: (delta: number) => void;
  onClose: () => void;
}

export function PnLModal({ sim, pnlDay, onDayChange, onClose }: PnLModalProps) {
  const { ledger } = sim;

  // Group revenue and expenses by tag for the selected day
  const dayTxns = ledger.history.filter((t) => t.day === pnlDay);
  
  const revenueByTag = new Map<string, number>();
  const expenseByTag = new Map<string, number>();

  for (const txn of dayTxns) {
    if (txn.cat === 'revenue') {
      revenueByTag.set(txn.tag, (revenueByTag.get(txn.tag) || 0) + txn.amount);
    } else if (txn.cat === 'expense') {
      expenseByTag.set(txn.tag, (expenseByTag.get(txn.tag) || 0) + txn.amount);
    }
  }

  const totalRevenue = Array.from(revenueByTag.values()).reduce((a, b) => a + b, 0);
  const totalExpense = Array.from(expenseByTag.values()).reduce((a, b) => a + b, 0);
  const net = totalRevenue - totalExpense;

  // Calculate 14-day profit trend for sparkline
  const trendDays = 14;
  const startDay = Math.max(1, sim.day - trendDays + 1);
  const profitTrend: number[] = [];
  
  for (let d = startDay; d <= sim.day; d++) {
    profitTrend.push(netProfit(ledger, 'gold', d));
  }

  // Sparkline SVG
  const sparkW = 280;
  const sparkH = 40;
  const maxAbs = Math.max(...profitTrend.map(Math.abs), 1);
  const points = profitTrend
    .map((p, i) => {
      const x = (i / (profitTrend.length - 1)) * sparkW;
      const y = sparkH / 2 - (p / maxAbs) * (sparkH / 2 - 4);
      return `${x},${y}`;
    })
    .join(' ');

  const isPositive = net >= 0;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-sm">
      <div className="bg-[#0f1420]/95 backdrop-blur-md border border-amber-200/15 shadow-2xl w-[600px] max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => onDayChange(-1)}
              disabled={pnlDay <= 1}
              className="px-2 py-1 text-amber-200/60 hover:text-amber-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              ◀
            </button>
            <h2
              className="font-display text-xl tracking-wide text-amber-100"
              style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}
            >
              DAY {pnlDay} PROFIT & LOSS STATEMENT
            </h2>
            <button
              onClick={() => onDayChange(1)}
              disabled={pnlDay >= sim.day}
              className="px-2 py-1 text-amber-200/60 hover:text-amber-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              ▶
            </button>
          </div>
          <button
            onClick={onClose}
            className="text-amber-200/60 hover:text-amber-100 transition-colors"
            title="Close (Esc)"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {/* Revenue Section */}
          <div className="mb-4">
            <div className="text-xs text-amber-200/60 uppercase tracking-wider mb-2">
              Revenue
            </div>
            <div className="space-y-1">
              {Array.from(revenueByTag.entries()).map(([tag, amt]) => (
                <div key={tag} className="flex justify-between items-baseline">
                  <span className="text-amber-200/80 text-sm">{tag}</span>
                  <span className="font-mono tabular-nums text-[#34d399] text-sm">
                    $ {amt.toLocaleString()}
                  </span>
                </div>
              ))}
              {revenueByTag.size === 0 && (
                <div className="text-amber-200/40 text-sm italic">No revenue this day</div>
              )}
            </div>
          </div>

          {/* Expense Section */}
          <div className="mb-4">
            <div className="text-xs text-amber-200/60 uppercase tracking-wider mb-2">
              Expenses
            </div>
            <div className="space-y-1">
              {Array.from(expenseByTag.entries()).map(([tag, amt]) => (
                <div key={tag} className="flex justify-between items-baseline">
                  <span className="text-amber-200/80 text-sm">{tag}</span>
                  <span className="font-mono tabular-nums text-[#f43f5e] text-sm">
                    $({amt.toLocaleString()})
                  </span>
                </div>
              ))}
              {expenseByTag.size === 0 && (
                <div className="text-amber-200/40 text-sm italic">No expenses this day</div>
              )}
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-white/20 my-3" />

          {/* Net Profit */}
          <div className="flex justify-between items-baseline mb-6">
            <span
              className="font-display text-lg tracking-wide text-amber-100"
              style={{ fontFamily: 'Georgia, "Palatino Linotype", serif' }}
            >
              NET PROFIT
            </span>
            <span
              className={`font-mono tabular-nums text-xl font-bold ${
                isPositive ? 'text-[#34d399]' : 'text-[#f43f5e]'
              }`}
            >
              {isPositive ? '$' : '$('}
              {Math.abs(net).toLocaleString()}
              {!isPositive && ')'}
            </span>
          </div>

          {/* 14-Day Trend */}
          <div className="bg-[#182033]/50 border border-white/10 rounded px-3 py-3">
            <div className="text-xs text-amber-200/60 uppercase tracking-wider mb-2">
              14-Day Profit Trend
            </div>
            <svg
              width={sparkW}
              height={sparkH}
              className="mx-auto"
              viewBox={`0 0 ${sparkW} ${sparkH}`}
            >
              {/* Zero line */}
              <line
                x1="0"
                y1={sparkH / 2}
                x2={sparkW}
                y2={sparkH / 2}
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="1"
              />

              {/* Area fill */}
              <polygon
                points={`0,${sparkH / 2} ${points} ${sparkW},${sparkH / 2}`}
                fill={isPositive ? 'rgba(52, 211, 153, 0.15)' : 'rgba(244, 63, 94, 0.15)'}
              />

              {/* Line */}
              <polyline
                points={points}
                fill="none"
                stroke={isPositive ? '#34d399' : '#f43f5e'}
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
            <div className="flex justify-between text-[10px] text-amber-200/50 mt-1">
              <span>Day {startDay}</span>
              <span>Day {sim.day}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
