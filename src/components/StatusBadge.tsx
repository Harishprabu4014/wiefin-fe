import React from 'react';

const GREEN_STATUSES = new Set([
  'valid',
  'verified',
  'deployed',
  'reopen - valid',
  'story-mapped',
  'bug-against task',
  'completed',
  'approved',
  'clean',
]);

const BLUE_STATUSES = new Set([
  'tested',
  'ready to deploy',
  'bug-against issue (via issue.log_id)',
]);

const AMBER_STATUSES = new Set([
  'open',
  'hold',
  'work in progress',
  'unmapped (no story)',
  'unmapped bug (no story)',
  'standalone task (no bug linked)',
  'standalone task (no bug/issue)',
  'bug (no task created)',
  'late check-in',
  'early check-out',
  'pending',
  'yet to start',
  'yet to release',
]);

const RED_STATUSES = new Set([
  'invalid',
  'reopen',
  'returned',
  'duplicate',
  'reopen - invalid',
  'late check-in & early check-out',
  'orphan (unassigned team)',
  'orphan bug (unassigned team)',
]);

export const StatusBadge: React.FC<{ value?: string | null; compact?: boolean }> = ({ value, compact }) => {
  const label = (value || '-').trim();
  if (!label || label === '-' || label === 'N/A') {
    return <span className="text-slate-400 text-xs">{label || '-'}</span>;
  }

  const key = label.toLowerCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (GREEN_STATUSES.has(key)) {
    cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (BLUE_STATUSES.has(key)) {
    cls = 'bg-sky-50 text-sky-700 border-sky-200';
  } else if (AMBER_STATUSES.has(key)) {
    cls = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (RED_STATUSES.has(key)) {
    cls = 'bg-rose-50 text-rose-700 border-rose-200';
  }

  return (
    <span
      className={`inline-flex items-center rounded-md border font-medium whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'
      } ${cls}`}
    >
      {label}
    </span>
  );
};
