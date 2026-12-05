import React from 'react';
import { Calendar, CheckCircle2, Clock, GitCommit, X } from 'lucide-react';
import { StatusBadge } from './StatusBadge';

export interface TimelineDrawerItem {
  title: string;
  subtitle?: string;
  client?: string;
  module?: string;
  mappingStatus?: string;
  attributionSource?: string;
  bugCode?: string;
  bugName?: string;
  bugStatus?: string;
  bugTimeline?: string;
  taskCode?: string;
  taskName?: string;
  taskStatus?: string;
  taskTimeline?: string;
  assignedTo?: string;
  plannedDates?: string;
  actualDates?: string;
  releaseLogCode?: string;
  pipelineStatus?: string;
}

function parseTimelineSteps(raw?: string): string[] {
  if (!raw || raw === '-' || raw.trim() === '') return [];
  return raw
    .split(/\n?->\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export const TimelineDrawer: React.FC<{
  item: TimelineDrawerItem | null;
  onClose: () => void;
}> = ({ item, onClose }) => {
  if (!item) return null;

  const bugSteps = parseTimelineSteps(item.bugTimeline);
  const taskSteps = parseTimelineSteps(item.taskTimeline);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]">
      <div className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-navy-900 text-white flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-white/10 text-slate-100">
                {item.title}
              </span>
              {item.mappingStatus && <StatusBadge value={item.mappingStatus} compact />}
              {item.bugStatus && item.bugStatus !== '-' && <StatusBadge value={item.bugStatus} compact />}
              {item.taskStatus && item.taskStatus !== '-' && <StatusBadge value={item.taskStatus} compact />}
            </div>
            {item.subtitle && (
              <p className="mt-1.5 text-sm text-slate-200 line-clamp-2">{item.subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition"
            aria-label="Close timeline drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs">
            <div>
              <span className="text-slate-500 block">Client / Module</span>
              <span className="font-semibold text-slate-800">{item.client || '-'} / {item.module || '-'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Assigned To</span>
              <span className="font-semibold text-slate-800">{item.assignedTo || '-'}</span>
            </div>
            <div>
              <span className="text-slate-500 block flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Planned Dates
              </span>
              <span className="font-mono text-slate-800">{item.plannedDates || '-'}</span>
            </div>
            <div>
              <span className="text-slate-500 block flex items-center gap-1">
                <Clock className="w-3 h-3" /> Actual Dates
              </span>
              <span className="font-mono text-slate-800">{item.actualDates || '-'}</span>
            </div>
            {item.attributionSource && (
              <div>
                <span className="text-slate-500 block">Attribution</span>
                <span className="font-medium text-slate-800">{item.attributionSource}</span>
              </div>
            )}
            {item.releaseLogCode && item.releaseLogCode !== '-' && (
              <div>
                <span className="text-slate-500 block">Release Log & Pipeline</span>
                <span className="font-mono font-semibold text-navy-800">
                  {item.releaseLogCode} ({item.pipelineStatus || 'Active'})
                </span>
              </div>
            )}
          </div>

          {/* Bug Details & Timeline */}
          {item.bugCode && item.bugCode !== '-' && (
            <div className="border border-slate-200 rounded-lg p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-navy-800 flex items-center gap-1.5">
                  <GitCommit className="w-4 h-4" /> Bug Status History ({item.bugCode})
                </h3>
                <StatusBadge value={item.bugStatus} compact />
              </div>
              {item.bugName && item.bugName !== '-' && (
                <p className="text-xs text-slate-600 mb-3 bg-slate-50 p-2.5 rounded border border-slate-100">
                  {item.bugName}
                </p>
              )}
              {bugSteps.length > 0 ? (
                <ol className="relative border-l-2 border-slate-200 ml-2 space-y-3 pl-4 py-1">
                  {bugSteps.map((step, idx) => (
                    <li key={idx} className="relative text-xs text-slate-800">
                      <span className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-navy-800 ring-4 ring-white" />
                      <span className="font-medium">{step}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-slate-500 italic">No transition history recorded.</p>
              )}
            </div>
          )}

          {/* Task Details & Timeline */}
          {item.taskCode && item.taskCode !== '-' && item.taskCode !== 'No Task Created' && (
            <div className="border border-slate-200 rounded-lg p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-navy-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Task Lifecycle Timeline ({item.taskCode})
                </h3>
                <StatusBadge value={item.taskStatus} compact />
              </div>
              {item.taskName && item.taskName !== '-' && (
                <p className="text-xs text-slate-600 mb-3 bg-slate-50 p-2.5 rounded border border-slate-100">
                  {item.taskName}
                </p>
              )}
              {taskSteps.length > 0 ? (
                <ol className="relative border-l-2 border-emerald-200 ml-2 space-y-3 pl-4 py-1">
                  {taskSteps.map((step, idx) => {
                    const isReturn = step.toLowerCase().includes('returned') || step.toLowerCase().includes('reopen');
                    const isVerified = step.toLowerCase().includes('verified');
                    const dotColor = isReturn
                      ? 'bg-rose-600'
                      : isVerified
                      ? 'bg-emerald-600'
                      : 'bg-sky-600';
                    return (
                      <li key={idx} className="relative text-xs text-slate-800">
                        <span className={`absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full ${dotColor} ring-4 ring-white`} />
                        <span className="font-medium">{step}</span>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="text-xs text-slate-500 italic">No task history transitions logged yet.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
