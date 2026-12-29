import React, { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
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
  onQuickAddTask: (title: string, priority: PriorityLevel) => void;
}

export const QuadrantSheet: React.FC<QuadrantSheetProps> = ({
  priority,
  tasks,
  onClose,
  onToggleTask,
  onEditTask,
  onQuickAddTask,
}) => {
  const [quickTitle, setQuickTitle] = useState('');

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

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-[460px] glass-sheet rounded-t-[24px] max-h-[78vh] flex flex-col animate-sheet-up">
        <div className="px-4 pt-2.5 pb-3 border-b border-white/10">
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: cfg.color }}
              />
              <h3 className="text-[1rem] font-semibold" style={{ color: cfg.color }}>
                {cfg.label}
              </h3>
              <span
                className="px-2 py-0.5 rounded-full text-[0.72rem] font-semibold tabular-nums"
                style={{ backgroundColor: cfg.bgTint, color: cfg.color }}
              >
                {incompleteCount} chưa xong
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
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
              return (
                <div
                  key={task.id}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/8 transition"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition"
                    style={{
                      border: `2px solid ${cfg.color}`,
                      backgroundColor: task.completed ? cfg.color : 'transparent',
                    }}
                  >
                    {task.completed && <Check className="w-3 h-3 text-white stroke-[3]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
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
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
