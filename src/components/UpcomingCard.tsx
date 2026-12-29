import React from 'react';
import { Check, Clock } from 'lucide-react';
import { CalendarEvent, PRIORITY_CONFIG, Task } from '../types';
import {
  WEEKDAY_SHORT,
  compareTasksForMatrix,
  formatShortDate,
  formatTimeDisplay,
  getThreeWeekGrid,
  getTodayKey,
  isEventOnDate,
  isTaskOverdue,
  parseDateKey,
} from '../utils/dateUtils';
import { getLunarDate } from '../utils/vietnameseLunar';

interface UpcomingCardProps {
  tasks: Task[];
  events: CalendarEvent[];
  selectedDate: string;
  showLunar?: boolean;
  highlightLunarSpecial?: boolean;
  onJumpToDate: (dateKey: string) => void;
  onToggleTask: (taskId: string) => void;
  onEditTask: (task: Task) => void;
}

export const UpcomingCard: React.FC<UpcomingCardProps> = ({
  tasks,
  events,
  selectedDate,
  showLunar = true,
  highlightLunarSpecial = true,
  onJumpToDate,
  onToggleTask,
  onEditTask,
}) => {
  const todayKey = getTodayKey();
  const threeWeeks = getThreeWeekGrid(todayKey);
  const todayDate = parseDateKey(todayKey);

  // Auto-filter 3–5 incomplete tasks with nearest due date (overdue -> today timed -> nearest due)
  const upcomingTasks = tasks
    .filter((t) => !t.completed && Boolean(t.dueDate))
    .sort((a, b) => compareTasksForMatrix(a, b))
    .slice(0, 5);

  return (
    <div className="grid grid-cols-[45%_1fr] gap-2.5">
      {/* Left: Mini 3-week calendar (45% width on 382px) */}
      <div className="glass-card rounded-[18px] p-2.5 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-1.5 px-0.5">
          <span className="text-[0.74rem] font-semibold text-[#F5F5F7]">
            Tháng {todayDate.getMonth() + 1}
          </span>
          <span className="text-[0.64rem] text-[#A1A1AA] tabular-nums">
            {todayDate.getFullYear()}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-0.5 mb-1">
          {WEEKDAY_SHORT.map((d, i) => (
            <div
              key={d}
              className={`text-center text-[0.58rem] font-medium ${
                i === 6 ? 'text-rose-300/80' : 'text-[#A1A1AA]'
              }`}
            >
              {d}
            </div>
          ))}
        </div>

        <div className="space-y-1">
          {threeWeeks.map((week, wIdx) => (
            <div key={wIdx} className="grid grid-cols-7 gap-0.5">
              {week.map((dateKey) => {
                const d = parseDateKey(dateKey);
                const isToday = dateKey === todayKey;
                const isSelected = dateKey === selectedDate;
                const hasItems =
                  tasks.some((t) => !t.completed && t.dueDate === dateKey) ||
                  events.some((ev) => isEventOnDate(ev, dateKey));
                const isLunarGold =
                  showLunar && highlightLunarSpecial && getLunarDate(dateKey).isSpecialDay;

                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => onJumpToDate(dateKey)}
                    className={`relative h-7 rounded-lg flex flex-col items-center justify-center text-[0.7rem] tabular-nums transition ${
                      isToday
                        ? 'bg-[#F5F5F7] text-[#0B0F19] font-bold'
                        : isSelected
                          ? 'bg-blue-500/30 text-white font-semibold'
                          : 'text-[#E4E4E7] hover:bg-white/10'
                    }`}
                  >
                    <span className="leading-none">{d.getDate()}</span>
                    <span className="flex items-center gap-[2px] mt-0.5 h-1">
                      {hasItems && (
                        <span
                          className={`w-1 h-1 rounded-full ${
                            isToday ? 'bg-blue-600' : 'bg-blue-400/85'
                          }`}
                        />
                      )}
                      {isLunarGold && (
                        <span className="w-1 h-1 rounded-full bg-amber-300/90" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Right: Việc sắp tới (55% width) */}
      <div className="glass-card rounded-[18px] p-3 flex flex-col min-w-0">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-blue-300" />
            <h3 className="text-[0.8rem] font-semibold text-[#F5F5F7]">Việc sắp tới</h3>
          </div>
          <span className="text-[0.68rem] text-[#A1A1AA] tabular-nums">
            {upcomingTasks.length} mục
          </span>
        </div>

        {upcomingTasks.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-center text-[0.74rem] text-[#A1A1AA] py-4">
            Tuyệt vời! Không có việc gấp sắp hạn.
          </div>
        ) : (
          <div className="space-y-1.5">
            {upcomingTasks.map((task) => {
              const prio = PRIORITY_CONFIG[task.priority];
              const overdue = isTaskOverdue(task);
              const badgeText =
                task.dueDate === todayKey
                  ? task.dueTime
                    ? formatTimeDisplay(task.dueTime)
                    : 'Hôm nay'
                  : formatShortDate(task.dueDate);

              return (
                <div
                  key={task.id}
                  className="flex items-center gap-2 py-1 px-1.5 rounded-xl hover:bg-white/8 transition"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition"
                    style={{
                      border: `1.8px solid ${prio.color}`,
                      backgroundColor: task.completed ? prio.color : 'transparent',
                    }}
                    aria-label="Hoàn thành"
                  >
                    {task.completed && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="text-[0.76rem] font-medium text-[#F5F5F7] truncate leading-snug">
                      {task.title}
                    </div>
                  </button>

                  <span
                    className={`text-[0.66rem] font-medium tabular-nums shrink-0 px-1.5 py-0.5 rounded-md ${
                      overdue
                        ? 'bg-rose-500/22 text-rose-300'
                        : 'bg-white/8 text-[#A1A1AA]'
                    }`}
                  >
                    {overdue ? 'Quá hạn' : badgeText}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
