import React, { useMemo, useState } from 'react';
import { ArrowDownAZ, ArrowUpZA, Check, Filter, Search, X } from 'lucide-react';
import {
  colIndexToLetter,
  type ColumnFilterRule,
  type ColumnValueBucket,
  type FilterConditionType,
} from '../utils/sheetEngine';

const CONDITION_OPTIONS: Array<{ value: FilterConditionType; label: string; needsValue: boolean }> = [
  { value: 'none', label: 'None', needsValue: false },
  { value: 'contains', label: 'Text contains', needsValue: true },
  { value: 'not_contains', label: 'Text does not contain', needsValue: true },
  { value: 'equals', label: 'Is equal to', needsValue: true },
  { value: 'not_equals', label: 'Is not equal to', needsValue: true },
  { value: 'starts_with', label: 'Starts with', needsValue: true },
  { value: 'ends_with', label: 'Ends with', needsValue: true },
  { value: 'gt', label: 'Greater than', needsValue: true },
  { value: 'gte', label: 'Greater than or equal to', needsValue: true },
  { value: 'lt', label: 'Less than', needsValue: true },
  { value: 'lte', label: 'Less than or equal to', needsValue: true },
  { value: 'is_empty', label: 'Is empty', needsValue: false },
  { value: 'is_not_empty', label: 'Is not empty', needsValue: false },
];

export const ColumnFilterPopover: React.FC<{
  colIndex: number;
  headerLabel: string;
  buckets: ColumnValueBucket[];
  initialRule?: ColumnFilterRule;
  canEdit: boolean;
  onSort: (colIndex: number, dir: 'asc' | 'desc') => void;
  onApply: (colIndex: number, rule: ColumnFilterRule | null) => void;
  onClose: () => void;
}> = ({
  colIndex,
  headerLabel,
  buckets,
  initialRule,
  canEdit,
  onSort,
  onApply,
  onClose,
}) => {
  const [searchText, setSearchText] = useState('');
  const [condition, setCondition] = useState<FilterConditionType>(initialRule?.condition || 'none');
  const [conditionValue, setConditionValue] = useState<string>(initialRule?.conditionValue || '');
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set(initialRule?.excludedValues || []));

  const visibleBuckets = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return buckets;
    return buckets.filter((b) => b.label.toLowerCase().includes(q));
  }, [buckets, searchText]);

  const activeCondMeta = CONDITION_OPTIONS.find((c) => c.value === condition) || CONDITION_OPTIONS[0];
  const checkedVisibleCount = visibleBuckets.filter((b) => !excluded.has(b.value)).length;

  const handleToggleValue = (val: string) => {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(val)) next.delete(val);
      else next.add(val);
      return next;
    });
  };

  const handleSelectAllVisible = () => {
    setExcluded((prev) => {
      const next = new Set(prev);
      visibleBuckets.forEach((b) => next.delete(b.value));
      return next;
    });
  };

  const handleClearVisible = () => {
    setExcluded((prev) => {
      const next = new Set(prev);
      visibleBuckets.forEach((b) => next.add(b.value));
      return next;
    });
  };

  const handleSelectOnly = (targetVal: string) => {
    const next = new Set<string>();
    for (const b of buckets) {
      if (b.value !== targetVal) {
        next.add(b.value);
      }
    }
    setExcluded(next);
  };

  const handleApply = () => {
    const excludedList = Array.from(excluded);
    if (excludedList.length === 0 && condition === 'none') {
      onApply(colIndex, null);
    } else {
      onApply(colIndex, {
        colIndex,
        condition,
        conditionValue,
        excludedValues: excludedList,
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-sm bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-emerald-700 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Filter className="w-3.5 h-3.5 shrink-0" />
            <span className="font-semibold truncate">
              Col {colIndexToLetter(colIndex)} {headerLabel ? `· ${headerLabel}` : ''}
            </span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 space-y-3">
          {/* Sort section */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => {
                onSort(colIndex, 'asc');
                onClose();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 font-medium text-slate-700 disabled:opacity-45"
            >
              <ArrowDownAZ className="w-3.5 h-3.5 text-emerald-700" />
              Sort A → Z
            </button>
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => {
                onSort(colIndex, 'desc');
                onClose();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 font-medium text-slate-700 disabled:opacity-45"
            >
              <ArrowUpZA className="w-3.5 h-3.5 text-emerald-700" />
              Sort Z → A
            </button>
          </div>

          {/* Filter by condition */}
          <div className="border-t border-slate-100 pt-2.5 space-y-1.5">
            <label className="block font-semibold text-slate-700">Filter by condition</label>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as FilterConditionType)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-800 font-medium"
            >
              {CONDITION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {activeCondMeta.needsValue && (
              <input
                type="text"
                value={conditionValue}
                onChange={(e) => setConditionValue(e.target.value)}
                placeholder="Value or formula text..."
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-slate-800"
              />
            )}
          </div>

          {/* Filter by values */}
          <div className="border-t border-slate-100 pt-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700">
                Filter by values ({checkedVisibleCount}/{visibleBuckets.length})
              </span>
              <div className="flex items-center gap-2 text-[11px]">
                <button type="button" onClick={handleSelectAllVisible} className="text-emerald-700 hover:underline font-medium">
                  Select all
                </button>
                <span className="text-slate-300">·</span>
                <button type="button" onClick={handleClearVisible} className="text-rose-600 hover:underline font-medium">
                  Clear
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search column values..."
                autoFocus
                className="w-full pl-8 pr-2.5 py-1.5 rounded-md border border-slate-300 text-slate-800"
              />
            </div>

            <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-md divide-y divide-slate-100 bg-slate-50/40">
              {visibleBuckets.length === 0 ? (
                <div className="p-4 text-center text-slate-400">No matching column values</div>
              ) : (
                visibleBuckets.map((bucket) => {
                  const isChecked = !excluded.has(bucket.value);
                  return (
                    <label
                      key={bucket.value || '__blank__'}
                      className="group flex items-center justify-between gap-2 px-2.5 py-1.5 hover:bg-emerald-50/60 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleValue(bucket.value)}
                          className="w-3.5 h-3.5 accent-emerald-700 shrink-0"
                        />
                        <span className={`truncate ${bucket.value === '' ? 'italic text-slate-400' : 'text-slate-800'}`}>
                          {bucket.label}
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleSelectOnly(bucket.value);
                          }}
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 hover:bg-emerald-200 text-[10px] font-semibold transition"
                          title={`Select only ${bucket.label}`}
                        >
                          Only
                        </button>
                        <span className="text-[10px] text-slate-400 tabular-nums">({bucket.count})</span>
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                onApply(colIndex, null);
                onClose();
              }}
              className="px-2.5 py-1.5 rounded-md text-rose-600 hover:bg-rose-50 font-medium"
            >
              Reset column
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
              >
                <Check className="w-3.5 h-3.5" />
                OK
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
