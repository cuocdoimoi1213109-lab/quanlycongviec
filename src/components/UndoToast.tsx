import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import { UndoSnapshot } from '../hooks/useAppState';

interface UndoToastProps {
  snapshot: UndoSnapshot | null;
  onUndo: () => void;
  onDismiss: () => void;
}

export const UndoToast: React.FC<UndoToastProps> = ({ snapshot, onUndo, onDismiss }) => {
  if (!snapshot) return null;

  return (
    <div className="fixed bottom-22 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-[420px] animate-sheet-up">
      <div className="glass-nav rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 border-white/20">
        <span className="text-[0.8rem] text-[#F5F5F7] truncate flex-1">{snapshot.message}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            className="px-2.5 py-1 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-[0.76rem] font-semibold flex items-center gap-1 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Hoàn tác</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
            aria-label="Đóng thông báo hoàn tác"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
