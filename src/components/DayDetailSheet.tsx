import React from 'react';
import { Check, Moon, Plus, Trash2, X } from 'lucide-react';
import { CalendarEvent, PRIORITY_CONFIG, Task } from '../types';
import {
  formatFullViDate,
  formatShortDate,
  formatTimeDisplay,
  isEventOnDate,
  isMultiDayEvent,
} from '../utils/dateUtils';
import { getLunarDate } from '../utils/vietnameseLunar';

interface DayDetailSheetProps {
  dateKey: string | null;
  events: CalendarEvent[];
  tasks: Task[];
  showLunar?: boolean;
  onClose: () => void;
  onToggleTask: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onDeleteTask: (taskId: string) => void;
  onDeleteEvent: (eventId: string) => void;
  onAddForDate: (dateKey: string) => void;
}

export const DayDetailSheet: React.FC<DayDetailSheetProps> = ({
  dateKey,
  events,
  tasks,
  showLunar = true,
  onClose,
  onToggleTask,
  onEditTask,
  onEditEvent,
  onDeleteTask,
  onDeleteEvent,
  onAddForDate,
}) => {
  if (!dateKey) return null;

  const dayEvents = events.filter((ev) => isEventOnDate(ev, dateKey));
  const dayTasks = tasks.filter((t) => t.dueDate === dateKey);
  const lunar = showLunar ? getLunarDate(dateKey) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-[414px] glass-sheet safe-bottom-sheet rounded-t-[24px] max-h-[76vh] flex flex-col animate-sheet-up">
        <div className="px-4 pt-2.5 pb-3 border-b border-white/10">
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-[1rem] font-semibold text-[#F5F5F7] capitalize">
                {formatFullViDate(dateKey)}
              </h3>
              {lunar && (
                <div className="mt-0.5 space-y-0.5">
                  <div className="flex items-center flex-wrap gap-1.5 text-[0.72rem] text-amber-200/90 tabular-nums">
                    <Moon className="w-3 h-3 shrink-0" />
                    <span>
                      ÂL: {lunar.lunarDay} tháng {lunar.lunarMonth}
                      {lunar.isLeapMonth ? ' nhuận' : ''}
                    </span>
                    {lunar.holidayName && (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/35 text-amber-200 text-[0.66rem] font-semibold">
                        {lunar.holidayName}
                      </span>
                    )}
                  </div>
                  <div className="text-[0.68rem] text-[#A1A1AA]">{lunar.canChiFull}</div>
                </div>
              )}
              <p className="text-[0.72rem] text-[#A1A1AA] tabular-nums mt-1">
                {dayEvents.length} sự kiện · {dayTasks.length} công việc
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAddForDate(dateKey);
                }}
                className="px-3 py-1.5 rounded-xl bg-blue-500/25 hover:bg-blue-500/35 border border-blue-400/40 text-blue-100 text-[0.76rem] font-medium flex items-center gap-1 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm mới</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-y-auto px-4 py-3.5 space-y-2 no-scrollbar">
          {dayEvents.length === 0 && dayTasks.length === 0 ? (
            <div className="py-10 text-center text-[0.82rem] text-[#A1A1AA]">
              Không có lịch trình nào trong ngày này.
            </div>
          ) : (
            <>
              {dayEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-white/6 hover:bg-white/12 border border-white/8 transition"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditEvent(ev);
                    }}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <span
                      className="w-1 self-stretch rounded-full shrink-0 min-h-[26px]"
                      style={{ backgroundColor: ev.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[0.88rem] font-medium text-[#F5F5F7] truncate">
                        {ev.title}
                      </div>
                      <div className="text-[0.72rem] text-[#A1A1AA] tabular-nums mt-0.5">
                        {isMultiDayEvent(ev)
                          ? `${formatShortDate(ev.startDate)} → ${formatShortDate(ev.endDate)}`
                          : ev.isAllDay
                            ? 'Cả ngày'
                            : `${formatTimeDisplay(ev.startTime)} – ${formatTimeDisplay(ev.endTime)}`}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEvent(ev.id)}
                    className="w-7 h-7 rounded-lg hover:bg-rose-500/20 text-[#A1A1AA] hover:text-rose-300 flex items-center justify-center shrink-0 transition"
                    aria-label="Xóa sự kiện"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              {dayTasks.map((task) => {
                const prio = PRIORITY_CONFIG[task.priority];
                return (
                  <div
                    key={task.id}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/8 transition"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTask(task.id);
                      }}
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition"
                      style={{
                        border: `2px solid ${prio.color}`,
                        backgroundColor: task.completed ? prio.color : 'transparent',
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
                        className={`text-[0.88rem] font-medium truncate ${
                          task.completed ? 'line-through text-[#A1A1AA]/65' : 'text-[#F5F5F7]'
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="text-[0.72rem] text-[#A1A1AA] tabular-nums mt-0.5">
                        {task.isAllDay
                          ? 'Cả ngày'
                          : task.dueTime
                            ? formatTimeDisplay(task.dueTime)
                            : prio.label}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      className="w-7 h-7 rounded-lg hover:bg-rose-500/20 text-[#A1A1AA] hover:text-rose-300 flex items-center justify-center shrink-0 transition"
                      aria-label="Xóa công việc"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
