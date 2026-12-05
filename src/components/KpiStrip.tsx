import React from 'react';

export interface KpiCardItem {
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: 'navy' | 'emerald' | 'amber' | 'rose' | 'sky';
}

const ACCENT_MAP: Record<NonNullable<KpiCardItem['accent']>, string> = {
  navy: 'border-l-navy-800',
  emerald: 'border-l-emerald-600',
  amber: 'border-l-amber-500',
  rose: 'border-l-rose-600',
  sky: 'border-l-sky-600',
};

export const KpiStrip: React.FC<{ items: KpiCardItem[] }> = ({ items }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {items.map((item) => (
        <div
          key={item.label}
          className={`bg-white rounded-lg border border-slate-200 border-l-4 ${
            ACCENT_MAP[item.accent || 'navy']
          } px-3.5 py-3 shadow-sm`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">
            {item.label}
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{item.value}</div>
          {item.sublabel && (
            <div className="mt-0.5 text-xs text-slate-500 truncate">{item.sublabel}</div>
          )}
        </div>
      ))}
    </div>
  );
};
