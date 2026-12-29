import React, { useEffect, useState } from 'react';
import { Check, CheckSquare, Plus, Square, Trash2, X } from 'lucide-react';
import { PRIORITY_CONFIG, PriorityLevel, Task } from '../types';
import {
  compareTasksForMatrix,
  formatShortDate,
  formatTimeDisplay,
  getTodayKey,
  isTaskOverdue,
} from '../utils/dateUtils';

interface QuadrantSheetProps {
  priority: PriorityLevel | null;
  tasks: Task[];
  onClose: () => void;
  onToggleTask: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
  onDeleteMany: (taskIds: string[], eventIds: string[], label?: string) => void;
  onQuickAddTask: (title: string, priority: PriorityLevel) => void;
}

export const QuadrantSheet: React.FC<QuadrantSheetProps> = ({
  priority,
  tasks,
  onClose,
  onToggleTask,
  onEditTask,
  onDeleteTask,
  onDeleteMany,
  onQuickAddTask,
}) => {
  const [quickTitle, setQuickTitle] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setSelectMode(false);
    setSelectedIds(new Set());
  }, [priority]);

  if (!priority) return null;

  const cfg = PRIORITY_CONFIG[priority];
  const todayKey = getTodayKey();
  const list = tasks
    .filter((t) => t.priority === priority)
    .sort((a, b) => compareTasksForMatrix(a, b));

  const incompleteCount = list.filter((t) => !t.completed).length;

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onQuickAddTask(trimmed, priority);
    setQuickTitle('');
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-[414px] glass-sheet safe-bottom-sheet rounded-t-[24px] max-h-[78vh] flex flex-col animate-sheet-up">
        <div className="px-4 pt-2.5 pb-3 border-b border-white/10">
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: cfg.color }}
              />
              <h3 className="text-[1rem] font-semibold truncate" style={{ color: cfg.color }}>
                {cfg.label}
              </h3>
              <span
                className="px-2 py-0.5 rounded-full text-[0.72rem] font-semibold tabular-nums shrink-0"
                style={{ backgroundColor: cfg.bgTint, color: cfg.color }}
              >
                {incompleteCount} chưa xong
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {list.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectMode((v) => !v);
                    setSelectedIds(new Set());
                  }}
                  className={`px-2.5 py-1 rounded-xl border text-[0.72rem] font-medium transition ${
                    selectMode
                      ? 'bg-blue-500/25 border-blue-400/45 text-blue-100'
                      : 'bg-white/8 border-white/10 text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {selectMode ? 'Xong' : 'Chọn'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick inline add */}
          <form onSubmit={handleQuickSubmit} className="mt-3 flex gap-2">
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={`Thêm nhanh vào "${cfg.label}"...`}
              className="flex-1 rounded-xl bg-white/8 border border-white/12 px-3 py-2 text-[0.84rem] text-[#F5F5F7] placeholder-[#A1A1AA] focus:outline-none focus:border-white/30"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl font-medium text-[0.82rem] text-white flex items-center gap-1 transition shrink-0"
              style={{ backgroundColor: cfg.color }}
            >
              <Plus className="w-4 h-4" />
              <span>Thêm</span>
            </button>
          </form>
        </div>

        <div className="overflow-y-auto px-4 py-3 space-y-2 no-scrollbar">
          {list.length === 0 ? (
            <div className="py-10 text-center text-[0.82rem] text-[#A1A1AA]">
              Chưa có công việc nào trong nhóm này.
            </div>
          ) : (
            list.map((task) => {
              const overdue = isTaskOverdue(task);
              const checked = selectedIds.has(task.id);
              return (
                <div
                  key={task.id}
                  onClick={() => (selectMode ? toggleSelect(task.id) : undefined)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl border transition ${
                    checked
                      ? 'bg-blue-500/18 border-blue-400/45'
                      : 'bg-white/5 hover:bg-white/10 border-white/8'
                  }`}
                >
                  {selectMode ? (
                    <span className="text-blue-300 shrink-0">
                      {checked ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4 text-[#A1A1AA]" />
                      )}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTask(task.id);
                      }}
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition"
                      style={{
                        border: `2px solid ${cfg.color}`,
                        backgroundColor: task.completed ? cfg.color : 'transparent',
                      }}
                    >
                      {task.completed && <Check className="w-3 h-3 text-white stroke-[3]" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (selectMode) {
                        toggleSelect(task.id);
                        return;
                      }
                      onClose();
                      onEditTask(task);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div
                      className={`text-[0.86rem] font-medium truncate ${
                        task.completed ? 'line-through text-[#A1A1AA]/60' : 'text-[#F5F5F7]'
                      }`}
                    >
                      {task.title}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-[0.72rem] text-[#A1A1AA] tabular-nums">
                      {task.dueDate ? (
                        <span className={overdue ? 'text-rose-300 font-medium' : ''}>
                          {overdue ? 'Quá hạn · ' : ''}
                          {task.dueDate === todayKey ? 'Hôm nay' : formatShortDate(task.dueDate)}
                          {task.dueTime ? ` · ${formatTimeDisplay(task.dueTime)}` : ''}
                        </span>
                      ) : (
                        <span>Không gắn ngày</span>
                      )}
                      {task.completed && task.completedAt && (
                        <span className="text-emerald-300/85">
                          · {formatTimeDisplay(task.completedAt)} ✓
                        </span>
                      )}
                    </div>
                  </button>
                  {!selectMode && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTask(task.id);
                      }}
                      className="w-7 h-7 rounded-lg hover:bg-rose-500/20 text-[#A1A1AA] hover:text-rose-300 flex items-center justify-center shrink-0 transition"
                      aria-label="Xóa công việc"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {selectMode && (
          <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-[0.78rem] font-medium text-[#F5F5F7] tabular-nums">
                Đã chọn {selectedIds.size}
              </span>
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(
                    selectedIds.size === list.length ? new Set() : new Set(list.map((t) => t.id))
                  )
                }
                className="text-[0.74rem] text-blue-300 hover:text-blue-200 font-medium"
              >
                {selectedIds.size === list.length ? 'Bỏ chọn' : 'Chọn tất cả'}
              </button>
            </div>
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={() => {
                onDeleteMany(
                  Array.from(selectedIds),
                  [],
                  `Đã xóa ${selectedIds.size} việc trong “${cfg.label}”`
                );
                setSelectMode(false);
                setSelectedIds(new Set());
              }}
              className="px-3.5 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-[0.76rem] font-semibold flex items-center gap-1 transition disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa đã chọn ({selectedIds.size})</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
