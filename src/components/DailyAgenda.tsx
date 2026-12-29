import React from 'react';
import { CalendarDays, Check, Clock, Plus } from 'lucide-react';
import { CalendarEvent, PRIORITY_CONFIG, Task } from '../types';
import {
  compareUntimedTasks,
  formatFullViDate,
  formatShortDate,
  formatTimeDisplay,
  isEventOnDate,
  isMultiDayEvent,
  isTaskOverdue,
} from '../utils/dateUtils';

interface DailyAgendaProps {
  selectedDate: string;
  events: CalendarEvent[];
  tasks: Task[];
  onToggleTask: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onQuickAddForDate: (dateKey: string) => void;
}

type TimedEntry =
  | { kind: 'event'; sortTime: string; data: CalendarEvent }
  | { kind: 'task'; sortTime: string; data: Task };

export const DailyAgenda: React.FC<DailyAgendaProps> = ({
  selectedDate,
  events,
  tasks,
  onToggleTask,
  onEditTask,
  onEditEvent,
  onQuickAddForDate,
}) => {
  const dayEvents = events.filter((ev) => isEventOnDate(ev, selectedDate));
  const dayTasks = tasks.filter((t) => t.dueDate === selectedDate);

  const allDayEvents = dayEvents.filter((ev) => ev.isAllDay || isMultiDayEvent(ev));
  const allDayTasks = dayTasks.filter((t) => t.isAllDay);

  const timedEntries: TimedEntry[] = [
    ...dayEvents
      .filter((ev) => !ev.isAllDay && !isMultiDayEvent(ev))
      .map((ev) => ({ kind: 'event' as const, sortTime: ev.startTime || '00:00', data: ev })),
    ...dayTasks
      .filter((t) => !t.isAllDay && Boolean(t.dueTime))
      .map((t) => ({ kind: 'task' as const, sortTime: t.dueTime, data: t })),
  ].sort((a, b) => a.sortTime.localeCompare(b.sortTime));

  const untimedTasks = dayTasks
    .filter((t) => !t.isAllDay && !t.dueTime)
    .sort(compareUntimedTasks);

  const totalCount = dayEvents.length + dayTasks.length;
  const hasTier1 = allDayEvents.length > 0 || allDayTasks.length > 0 || timedEntries.length > 0;

  return (
    <div className="glass-card rounded-[20px] p-4 space-y-3.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-[1.05rem] font-semibold text-[#F5F5F7] capitalize truncate">
            {formatFullViDate(selectedDate)}
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-white/12 border border-white/15 text-[0.74rem] font-semibold text-[#F5F5F7] tabular-nums shrink-0">
            {totalCount}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onQuickAddForDate(selectedDate)}
          className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center text-[#F5F5F7] transition shrink-0"
          title="Thêm mục cho ngày này"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {totalCount === 0 ? (
        <div className="py-10 text-center space-y-2">
          <div className="w-11 h-11 rounded-2xl bg-white/6 border border-white/10 mx-auto flex items-center justify-center text-[#A1A1AA]">
            <CalendarDays className="w-5 h-5" />
          </div>
          <p className="text-[0.86rem] font-medium text-[#F5F5F7]">Ngày thảnh thơi</p>
          <p className="text-[0.76rem] text-[#A1A1AA]">
            Chưa có sự kiện hay công việc nào trong ngày này.
          </p>
        </div>
      ) : (
        <>
          {/* Tier 1: All-day + Timed */}
          {hasTier1 && (
            <div className="space-y-2">
              {/* All-day & Multi-day Events */}
              {allDayEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onEditEvent(ev)}
                  className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-white/6 hover:bg-white/10 border border-white/8 transition"
                >
                  <span
                    className="w-1 self-stretch rounded-full shrink-0 min-h-[24px]"
                    style={{ backgroundColor: ev.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[0.88rem] font-medium text-[#F5F5F7] truncate">
                      {ev.title}
                    </div>
                    <div className="text-[0.72rem] text-[#A1A1AA] tabular-nums mt-0.5 flex items-center gap-1.5">
                      {isMultiDayEvent(ev) ? (
                        <span
                          className="px-1.5 py-0.5 rounded-md font-medium"
                          style={{ backgroundColor: `${ev.color}24`, color: '#F5F5F7' }}
                        >
                          {formatShortDate(ev.startDate)} → {formatShortDate(ev.endDate)}
                        </span>
                      ) : (
                        <span>Cả ngày</span>
                      )}
                      {ev.note && <span className="truncate opacity-80">· {ev.note}</span>}
                    </div>
                  </div>
                </button>
              ))}

              {/* All-day Tasks */}
              {allDayTasks.map((task) => {
                const prio = PRIORITY_CONFIG[task.priority];
                const overdue = isTaskOverdue(task);
                return (
                  <div
                    key={task.id}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-white/5 hover:bg-white/9 border border-white/8 transition"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition"
                      style={{
                        border: `2px solid ${prio.color}`,
                        backgroundColor: task.completed ? prio.color : 'transparent',
                      }}
                      aria-label={task.completed ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
                    >
                      {task.completed && <Check className="w-3 h-3 text-white stroke-[3]" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div
                        className={`text-[0.88rem] font-medium truncate ${
                          task.completed ? 'line-through text-[#A1A1AA]/70' : 'text-[#F5F5F7]'
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[0.72rem] text-[#A1A1AA]">
                        <span>Cả ngày</span>
                        {overdue && (
                          <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 font-medium">
                            Quá hạn
                          </span>
                        )}
                      </div>
                    </button>
                  </div>
                );
              })}

              {/* Timed Events & Tasks ascending */}
              {timedEntries.map((entry) => {
                if (entry.kind === 'event') {
                  const ev = entry.data;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => onEditEvent(ev)}
                      className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-white/6 hover:bg-white/10 border border-white/8 transition"
                    >
                      <div className="w-[58px] shrink-0 text-right tabular-nums">
                        <div className="text-[0.78rem] font-semibold text-[#F5F5F7] leading-tight">
                          {formatTimeDisplay(ev.startTime)}
                        </div>
                        {ev.endTime && (
                          <div className="text-[0.68rem] text-[#A1A1AA] leading-tight mt-0.5">
                            {formatTimeDisplay(ev.endTime)}
                          </div>
                        )}
                      </div>
                      <span
                        className="w-1 self-stretch rounded-full shrink-0 min-h-[28px]"
                        style={{ backgroundColor: ev.color }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[0.88rem] font-medium text-[#F5F5F7] truncate">
                          {ev.title}
                        </div>
                        {ev.note && (
                          <div className="text-[0.72rem] text-[#A1A1AA] truncate mt-0.5">
                            {ev.note}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                }

                const task = entry.data;
                const prio = PRIORITY_CONFIG[task.priority];
                const overdue = isTaskOverdue(task);
                return (
                  <div
                    key={task.id}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-white/5 hover:bg-white/9 border border-white/8 transition"
                  >
                    <div className="w-[58px] shrink-0 text-right tabular-nums">
                      {task.completed && task.completedAt ? (
                        <span className="text-[0.74rem] font-medium text-emerald-300/90">
                          {formatTimeDisplay(task.completedAt)} ✓
                        </span>
                      ) : (
                        <span
                          className={`text-[0.78rem] font-semibold ${
                            overdue ? 'text-rose-300' : 'text-[#F5F5F7]'
                          }`}
                        >
                          {formatTimeDisplay(task.dueTime)}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition"
                      style={{
                        border: `2px solid ${prio.color}`,
                        backgroundColor: task.completed ? prio.color : 'transparent',
                      }}
                      aria-label={task.completed ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
                    >
                      {task.completed && <Check className="w-3 h-3 text-white stroke-[3]" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div
                        className={`text-[0.88rem] font-medium truncate ${
                          task.completed ? 'line-through text-[#A1A1AA]/65' : 'text-[#F5F5F7]'
                        }`}
                      >
                        {task.title}
                      </div>
                      {(overdue || task.note) && (
                        <div className="flex items-center gap-1.5 mt-0.5 text-[0.72rem] text-[#A1A1AA]">
                          {overdue && (
                            <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 font-medium shrink-0">
                              Quá hạn
                            </span>
                          )}
                          {task.note && <span className="truncate">{task.note}</span>}
                        </div>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Subtle Divider between Tier 1 and Tier 2 */}
          {hasTier1 && untimedTasks.length > 0 && (
            <div className="flex items-center gap-2 py-0.5">
              <div className="h-px flex-1 bg-white/12" />
              <span className="text-[0.68rem] uppercase tracking-wider text-[#A1A1AA] font-medium flex items-center gap-1">
                <Clock className="w-3 h-3 opacity-70" />
                Việc trong ngày
              </span>
              <div className="h-px flex-1 bg-white/12" />
            </div>
          )}

          {/* Tier 2: Untimed Tasks */}
          {untimedTasks.length > 0 && (
            <div className="space-y-1.5">
              {untimedTasks.map((task) => {
                const prio = PRIORITY_CONFIG[task.priority];
                const overdue = isTaskOverdue(task);
                return (
                  <div
                    key={task.id}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-white/4 hover:bg-white/9 border border-white/8 transition"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition"
                      style={{
                        border: `2px solid ${prio.color}`,
                        backgroundColor: task.completed ? prio.color : 'transparent',
                      }}
                      aria-label={task.completed ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
                    >
                      {task.completed && <Check className="w-3 h-3 text-white stroke-[3]" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div
                        className={`text-[0.88rem] font-medium truncate ${
                          task.completed ? 'line-through text-[#A1A1AA]/65' : 'text-[#F5F5F7]'
                        }`}
                      >
                        {task.title}
                      </div>
                      {(overdue || task.note) && (
                        <div className="flex items-center gap-1.5 mt-0.5 text-[0.72rem] text-[#A1A1AA]">
                          {overdue && (
                            <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 font-medium shrink-0">
                              Quá hạn
                            </span>
                          )}
                          {task.note && <span className="truncate">{task.note}</span>}
                        </div>
                      )}
                    </button>

                    {task.completed && task.completedAt && (
                      <span className="text-[0.7rem] text-emerald-300/85 tabular-nums shrink-0">
                        {formatTimeDisplay(task.completedAt)} ✓
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
