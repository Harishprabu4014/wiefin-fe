import React, { useMemo, useState } from 'react';
import { Keyboard, Search, X } from 'lucide-react';

interface ShortcutGroup {
  category: string;
  items: Array<{ keys: string; action: string }>;
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    category: 'Formatting',
    items: [
      { keys: 'Ctrl + B', action: 'Bold selection' },
      { keys: 'Ctrl + I', action: 'Italic selection' },
      { keys: 'Ctrl + U', action: 'Underline selection' },
      { keys: 'Alt + Shift + 5', action: 'Strikethrough selection' },
      { keys: 'Ctrl + \\', action: 'Clear formatting' },
      { keys: 'Ctrl + Shift + E', action: 'Center align' },
      { keys: 'Ctrl + Shift + 1', action: 'Format as Number (#,##0.00)' },
      { keys: 'Ctrl + Shift + 4', action: 'Format as Currency (₹#,##0.00)' },
      { keys: 'Ctrl + Shift + 5', action: 'Format as Percent (0.00%)' },
    ],
  },
  {
    category: 'Data, Filtering & Search',
    items: [
      { keys: 'Ctrl + Shift + L', action: 'Turn on / off table Auto-Filter' },
      { keys: 'Ctrl + F', action: 'Find in sheet' },
      { keys: 'Ctrl + H', action: 'Find and replace' },
      { keys: 'Ctrl + D', action: 'Fill down from top cell in selection' },
      { keys: 'Ctrl + R', action: 'Fill right from left cell in selection' },
    ],
  },
  {
    category: 'Editing & Clipboard',
    items: [
      { keys: 'F2 / Enter', action: 'Edit active cell' },
      { keys: 'Ctrl + C / Ctrl + X', action: 'Copy / Cut selection' },
      { keys: 'Ctrl + V', action: 'Paste' },
      { keys: 'Ctrl + Shift + V', action: 'Paste values only' },
      { keys: 'Ctrl + Z', action: 'Undo' },
      { keys: 'Ctrl + Y / Ctrl + Shift + Z', action: 'Redo' },
      { keys: 'Ctrl + ;', action: "Insert today's date (YYYY-MM-DD)" },
      { keys: 'Ctrl + Shift + ;', action: 'Insert current time (HH:MM:SS)' },
      { keys: 'Delete / Backspace', action: 'Clear cell values' },
    ],
  },
  {
    category: 'Navigation & Selection',
    items: [
      { keys: 'Arrow Keys / Tab', action: 'Move between cells' },
      { keys: 'Shift + Arrow Keys', action: 'Extend selection range' },
      { keys: 'Ctrl + Arrow Keys', action: 'Jump to edge of data region' },
      { keys: 'Ctrl + Home', action: 'Jump to cell A1' },
      { keys: 'Ctrl + End', action: 'Jump to last populated cell' },
      { keys: 'Ctrl + Space', action: 'Select entire active column' },
      { keys: 'Shift + Space', action: 'Select entire active row' },
      { keys: 'Ctrl + A', action: 'Select all cells' },
    ],
  },
  {
    category: 'File & Help',
    items: [
      { keys: 'Ctrl + S', action: 'Save & publish S3 snapshot' },
      { keys: 'Ctrl + Alt + H', action: 'Show active cell edit history' },
      { keys: 'Ctrl + /', action: 'Open this Keyboard Shortcuts guide' },
    ],
  },
];

export const SheetShortcutsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [filter, setFilter] = useState('');

  const filteredGroups = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return SHORTCUT_GROUPS;
    return SHORTCUT_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (item) => item.action.toLowerCase().includes(q) || item.keys.toLowerCase().includes(q),
      ),
    })).filter((g) => g.items.length > 0);
  }, [filter]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl max-h-[82vh] flex flex-col bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 bg-emerald-700 text-white">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Keyboard className="w-4 h-4" />
            Keyboard Shortcuts (Google Sheets Compatibility)
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b border-slate-200 bg-slate-50">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search shortcuts (e.g. filter, bold, paste, freeze)..."
              autoFocus
              className="w-full pl-8 pr-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-800"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredGroups.map((group) => (
            <div key={group.category} className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-3 py-1.5 bg-slate-100 font-semibold text-slate-700 border-b border-slate-200">
                {group.category}
              </div>
              <div className="divide-y divide-slate-100">
                {group.items.map((item) => (
                  <div key={item.keys} className="flex items-center justify-between gap-2 px-3 py-1.5">
                    <span className="text-slate-700">{item.action}</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono text-[10px] text-slate-800 whitespace-nowrap">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
