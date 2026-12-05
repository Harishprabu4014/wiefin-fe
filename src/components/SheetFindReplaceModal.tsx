import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Replace, Search, X } from 'lucide-react';
import { colIndexToLetter, type FindMatch } from '../utils/sheetEngine';

export const SheetFindReplaceModal: React.FC<{
  initialReplaceMode?: boolean;
  canEdit: boolean;
  matches: FindMatch[];
  activeMatchIndex: number;
  onSearchChange: (query: string, opts: { matchCase: boolean; matchEntireCell: boolean }) => void;
  onStepMatch: (delta: 1 | -1) => void;
  onReplaceCurrent: (replacement: string) => void;
  onReplaceAll: (query: string, replacement: string, opts: { matchCase: boolean; matchEntireCell: boolean }) => void;
  onClose: () => void;
}> = ({
  initialReplaceMode = false,
  canEdit,
  matches,
  activeMatchIndex,
  onSearchChange,
  onStepMatch,
  onReplaceCurrent,
  onReplaceAll,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [showReplace, setShowReplace] = useState(initialReplaceMode);
  const [matchCase, setMatchCase] = useState(false);
  const [matchEntireCell, setMatchEntireCell] = useState(false);

  useEffect(() => {
    setShowReplace(initialReplaceMode);
  }, [initialReplaceMode]);

  useEffect(() => {
    onSearchChange(query, { matchCase, matchEntireCell });
  }, [query, matchCase, matchEntireCell]);

  const currentMatch = activeMatchIndex >= 0 && activeMatchIndex < matches.length ? matches[activeMatchIndex] : null;

  return (
    <div className="fixed top-20 right-6 z-50 w-96 max-w-[calc(100vw-2rem)] bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden text-xs">
      <div className="flex items-center justify-between px-4 py-2.5 bg-emerald-700 text-white">
        <div className="flex items-center gap-2 font-semibold">
          {showReplace ? <Replace className="w-3.5 h-3.5" /> : <Search className="w-3.5 h-3.5" />}
          <span>{showReplace ? 'Find and replace' : 'Find in sheet'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowReplace((v) => !v)}
            className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[11px]"
          >
            {showReplace ? 'Find only' : 'Replace'}
          </button>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/15">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-3.5 space-y-2.5">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Find</label>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onStepMatch(e.shiftKey ? -1 : 1);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  onClose();
                }
              }}
              placeholder="Text or number..."
              autoFocus
              className="flex-1 px-2.5 py-1.5 rounded-md border border-slate-300 text-slate-800"
            />
            <button
              type="button"
              onClick={() => onStepMatch(-1)}
              disabled={matches.length === 0}
              title="Previous match (Shift+Enter)"
              className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onStepMatch(1)}
              disabled={matches.length === 0}
              title="Next match (Enter)"
              className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {!query
                ? 'Type to search active sheet'
                : matches.length === 0
                ? 'No matches'
                : `${activeMatchIndex + 1} of ${matches.length} matches`}
            </span>
            {currentMatch && (
              <span className="font-mono text-emerald-700 font-semibold">
                {colIndexToLetter(currentMatch.c)}
                {currentMatch.r + 1}
              </span>
            )}
          </div>
        </div>

        {showReplace && (
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Replace with</label>
            <input
              type="text"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              placeholder="Replacement value..."
              disabled={!canEdit}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-slate-800 disabled:bg-slate-50"
            />
          </div>
        )}

        <div className="flex items-center gap-4 pt-1 text-[11px] text-slate-700">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={matchCase}
              onChange={(e) => setMatchCase(e.target.checked)}
              className="w-3.5 h-3.5 accent-emerald-700"
            />
            Match case
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={matchEntireCell}
              onChange={(e) => setMatchEntireCell(e.target.checked)}
              className="w-3.5 h-3.5 accent-emerald-700"
            />
            Match entire cell
          </label>
        </div>

        {showReplace && (
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={!canEdit || !currentMatch}
              onClick={() => onReplaceCurrent(replacement)}
              className="px-3 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 font-medium text-slate-700 disabled:opacity-45"
            >
              Replace
            </button>
            <button
              type="button"
              disabled={!canEdit || matches.length === 0}
              onClick={() => onReplaceAll(query, replacement, { matchCase, matchEntireCell })}
              className="px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white font-semibold disabled:opacity-45"
            >
              Replace all ({matches.length})
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
