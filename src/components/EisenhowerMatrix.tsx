import React from 'react';
import { CalendarCheck2, Check, Flame, ListTodo, Zap } from 'lucide-react';
import { PRIORITY_CONFIG, PriorityLevel, Task } from '../types';
import {
  compareTasksForMatrix,
  formatShortDate,
  formatTimeDisplay,
  getTodayKey,
  isTaskOverdue,
} from '../utils/dateUtils';

interface EisenhowerMatrixProps {
  tasks: Task[];
  onToggleTask: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onOpenQuadrant: (priority: PriorityLevel) => void;
}

const QUADRANT_ORDER: PriorityLevel[] = ['urgent_important', 'important', 'urgent', 'later'];

function QuadrantIcon({ priority, color }: { priority: PriorityLevel; color: string }) {
  const props = { className: 'w-3.5 h-3.5 shrink-0', style: { color } };
  switch (priority) {
    case 'urgent_important':
      return <Flame {...props} />;
    case 'important':
      return <CalendarCheck2 {...props} />;
    case 'urgent':
      return <Zap {...props} />;
    case 'later':
      return <ListTodo {...props} />;
  }
}

export const EisenhowerMatrix: React.FC<EisenhowerMatrixProps> = ({
  tasks,
  onToggleTask,
  onEditTask,
  onOpenQuadrant,
}) => {
  const todayKey = getTodayKey();

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {QUADRANT_ORDER.map((priority) => {
        const cfg = PRIORITY_CONFIG[priority];
        const quadrantIncomplete = tasks
          .filter((t) => t.priority === priority && !t.completed)
          .sort((a, b) => compareTasksForMatrix(a, b));

        const topThree = quadrantIncomplete.slice(0, 3);
        const remaining = Math.max(0, quadrantIncomplete.length - 3);

        return (
          <div
            key={priority}
            className="glass-card rounded-[18px] p-3 flex flex-col justify-between min-h-[168px]"
            style={{ borderColor: cfg.borderTint }}
          >
            <div>
              {/* Header */}
              <button
                type="button"
                onClick={() => onOpenQuadrant(priority)}
                className="w-full flex items-center justify-between gap-1.5 mb-2.5 group"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: cfg.bgTint }}
                  >
                    <QuadrantIcon priority={priority} color={cfg.color} />
                  </span>
                  <span
                    className="text-[0.76rem] font-semibold truncate group-hover:underline"
                    style={{ color: cfg.color }}
                  >
                    {cfg.label}
                  </span>
                </div>
                <span
                  className="px-1.5 py-0.5 rounded-full text-[0.68rem] font-semibold tabular-nums shrink-0"
                  style={{ backgroundColor: cfg.bgTint, color: cfg.color }}
                >
                  {quadrantIncomplete.length}
                </span>
              </button>

              {/* Top 3 tasks */}
              {topThree.length === 0 ? (
                <div className="py-5 text-center text-[0.72rem] text-[#A1A1AA]">
                  Trống · Chạm để thêm
                </div>
              ) : (
                <div className="space-y-2">
                  {topThree.map((task) => {
                    const overdue = isTaskOverdue(task);
                    const meta = task.dueDate
                      ? task.dueDate === todayKey
                        ? task.dueTime
                          ? formatTimeDisplay(task.dueTime)
                          : 'Hôm nay'
                        : formatShortDate(task.dueDate)
                      : '';

                    return (
                      <div key={task.id} className="flex items-start gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleTask(task.id);
                          }}
                          className="w-7 h-7 -m-1.5 flex items-center justify-center shrink-0"
                          aria-label="Đánh dấu hoàn thành"
                        >
                          <span
                            className="w-4 h-4 rounded-full flex items-center justify-center transition hover:scale-105"
                            style={{
                              border: `1.8px solid ${cfg.color}`,
                              backgroundColor: task.completed ? cfg.color : 'transparent',
                            }}
                          >
                            {task.completed && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="text-[0.76rem] font-medium text-[#F5F5F7] leading-snug truncate">
                            {task.title}
                          </div>
                          {meta && (
                            <div
                              className={`text-[0.65rem] tabular-nums mt-0.5 ${
                                overdue ? 'text-rose-300 font-medium' : 'text-[#A1A1AA]'
                              }`}
                            >
                              {overdue ? `Quá hạn · ${meta}` : meta}
                            </div>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            {remaining > 0 ? (
              <button
                type="button"
                onClick={() => onOpenQuadrant(priority)}
                className="mt-2.5 pt-1.5 border-t border-white/8 text-left text-[0.7rem] font-medium text-[#A1A1AA] hover:text-white transition"
              >
                +{remaining} việc nữa
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenQuadrant(priority)}
                className="mt-2.5 pt-1.5 border-t border-white/8 text-left text-[0.68rem] text-[#A1A1AA]/80 hover:text-white transition"
              >
                Xem & thêm nhanh →
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
