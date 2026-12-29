import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckSquare,
  Clock,
  Edit3,
  Moon,
  MoreHorizontal,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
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
import { getLunarDate } from '../utils/vietnameseLunar';

interface DailyAgendaProps {
  selectedDate: string;
  events: CalendarEvent[];
  tasks: Task[];
  showLunar?: boolean;
  onToggleTask: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onDeleteTask: (taskId: string) => void;
  onDeleteEvent: (eventId: string) => void;
  onDeleteMany: (taskIds: string[], eventIds: string[], label?: string) => void;
  onQuickAddForDate: (dateKey: string) => void;
  readOnlyMode?: boolean;
}

type TimedEntry =
  | { kind: 'event'; sortTime: string; data: CalendarEvent }
  | { kind: 'task'; sortTime: string; data: Task };

export const DailyAgenda: React.FC<DailyAgendaProps> = ({
  selectedDate,
  events,
  tasks,
  showLunar = true,
  onToggleTask,
  onEditTask,
  onEditEvent,
  onDeleteTask,
  onDeleteEvent,
  onDeleteMany,
  onQuickAddForDate,
  readOnlyMode = false,
}) => {
  const [selectMode, setSelectMode] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());
  const [selectedEventIds, setSelectedEventIds] = useState<Set<string>>(() => new Set());
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    setSelectMode(false);
    setSelectedTaskIds(new Set());
    setSelectedEventIds(new Set());
    setOpenMenuId(null);
  }, [selectedDate]);

  const dayEvents = events.filter((ev) => isEventOnDate(ev, selectedDate));
  const dayTasks = tasks.filter((t) => t.dueDate === selectedDate);
  const lunar = showLunar ? getLunarDate(selectedDate) : null;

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
  const selectedTotal = selectedTaskIds.size + selectedEventIds.size;

  const toggleSelectTask = (id: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectEvent = (id: string) => {
    setSelectedEventIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedTotal === totalCount) {
      setSelectedTaskIds(new Set());
      setSelectedEventIds(new Set());
    } else {
      setSelectedTaskIds(new Set(dayTasks.map((t) => t.id)));
      setSelectedEventIds(new Set(dayEvents.map((e) => e.id)));
    }
  };

  const handleDeleteSelected = () => {
    if (selectedTotal === 0) return;
    onDeleteMany(
      Array.from(selectedTaskIds),
      Array.from(selectedEventIds),
      `Đã xóa ${selectedTotal} mục trong ngày`
    );
    setSelectMode(false);
    setSelectedTaskIds(new Set());
    setSelectedEventIds(new Set());
  };

  const renderQuickMenu = (id: string, onEdit: () => void, onDelete: () => void) => {
    if (readOnlyMode || selectMode) return null;
    const isOpen = openMenuId === id;
    return (
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpenMenuId(isOpen ? null : id);
          }}
          className="w-7 h-7 rounded-lg hover:bg-white/12 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
          aria-label="Tùy chọn"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
        {isOpen && (
          <div className="absolute right-0 top-8 z-30 w-32 rounded-xl glass-nav p-1 shadow-xl border border-white/15 animate-fade-in">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenMenuId(null);
                onEdit();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/12 text-left text-[0.76rem] text-[#F5F5F7] flex items-center gap-2 transition"
            >
              <Edit3 className="w-3.5 h-3.5 text-blue-300" />
              <span>Chỉnh sửa</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenMenuId(null);
                onDelete();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg hover:bg-rose-500/20 text-left text-[0.76rem] text-rose-300 flex items-center gap-2 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="glass-card rounded-[20px] p-4 space-y-3.5">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-[1.04rem] font-semibold text-[#F5F5F7] capitalize truncate">
              {formatFullViDate(selectedDate)}
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-white/12 border border-white/15 text-[0.72rem] font-semibold text-[#F5F5F7] tabular-nums shrink-0">
              {totalCount}
            </span>
          </div>

          {lunar && (
            <div className="flex items-center flex-wrap gap-1.5 mt-0.5 text-[0.72rem] text-amber-200/85 tabular-nums">
              <Moon className="w-3 h-3 shrink-0" />
              <span>
                ÂL: {lunar.lunarDay} tháng {lunar.lunarMonth}
                {lunar.isLeapMonth ? ' nhuận' : ''} · Năm {lunar.canChiYear}
              </span>
              {lunar.holidayName && (
                <span className="px-1.5 py-0.2 rounded-md bg-amber-500/20 border border-amber-400/35 text-amber-200 text-[0.65rem] font-semibold">
                  {lunar.holidayName}
                </span>
              )}
            </div>
          )}
        </div>

        {!readOnlyMode && (
          <div className="flex items-center gap-1.5 shrink-0">
            {totalCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectMode((v) => !v);
                  setSelectedTaskIds(new Set());
                  setSelectedEventIds(new Set());
                  setOpenMenuId(null);
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-[0.72rem] font-medium transition ${
                  selectMode
                    ? 'bg-blue-500/25 border-blue-400/45 text-blue-100'
                    : 'bg-white/8 hover:bg-white/14 border-white/10 text-[#A1A1AA] hover:text-white'
                }`}
              >
                {selectMode ? 'Xong' : 'Chọn'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onQuickAddForDate(selectedDate)}
              className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center text-[#F5F5F7] transition"
              title="Thêm mục cho ngày này"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}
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
              {allDayEvents.map((ev) => {
                const checked = selectedEventIds.has(ev.id);
                return (
                  <div
                    key={ev.id}
                    onClick={() =>
                      selectMode ? toggleSelectEvent(ev.id) : !readOnlyMode && onEditEvent(ev)
                    }
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border transition cursor-pointer ${
                      checked
                        ? 'bg-blue-500/18 border-blue-400/45'
                        : 'bg-white/6 hover:bg-white/10 border-white/8'
                    }`}
                  >
                    {selectMode && (
                      <span className="text-blue-300 shrink-0">
                        {checked ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4 text-[#A1A1AA]" />
                        )}
                      </span>
                    )}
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
                    {renderQuickMenu(ev.id, () => onEditEvent(ev), () => onDeleteEvent(ev.id))}
                  </div>
                );
              })}

              {/* All-day Tasks */}
              {allDayTasks.map((task) => {
                const prio = PRIORITY_CONFIG[task.priority];
                const overdue = isTaskOverdue(task);
                const checked = selectedTaskIds.has(task.id);
                return (
                  <div
                    key={task.id}
                    onClick={() =>
                      selectMode ? toggleSelectTask(task.id) : !readOnlyMode && onEditTask(task)
                    }
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border transition cursor-pointer ${
                      checked
                        ? 'bg-blue-500/18 border-blue-400/45'
                        : 'bg-white/5 hover:bg-white/9 border-white/8'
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
                        className="w-11 h-11 -my-2.5 -ml-2.5 flex items-center justify-center shrink-0"
                        aria-label={task.completed ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
                      >
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center transition"
                          style={{
                            border: `2px solid ${prio.color}`,
                            backgroundColor: task.completed ? prio.color : 'transparent',
                          }}
                        >
                          {task.completed && <Check className="w-3 h-3 text-white stroke-[3]" />}
                        </span>
                      </button>
                    )}

                    <div className="min-w-0 flex-1 text-left">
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
                    </div>
                    {renderQuickMenu(task.id, () => onEditTask(task), () => onDeleteTask(task.id))}
                  </div>
                );
              })}

              {/* Timed Events & Tasks ascending */}
              {timedEntries.map((entry) => {
                if (entry.kind === 'event') {
                  const ev = entry.data;
                  const checked = selectedEventIds.has(ev.id);
                  return (
                    <div
                      key={ev.id}
                      onClick={() =>
                        selectMode ? toggleSelectEvent(ev.id) : !readOnlyMode && onEditEvent(ev)
                      }
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border transition cursor-pointer ${
                        checked
                          ? 'bg-blue-500/18 border-blue-400/45'
                          : 'bg-white/6 hover:bg-white/10 border-white/8'
                      }`}
                    >
                      {selectMode && (
                        <span className="text-blue-300 shrink-0">
                          {checked ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-[#A1A1AA]" />
                          )}
                        </span>
                      )}
                      <div className="w-[54px] shrink-0 text-right tabular-nums">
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
                      {renderQuickMenu(ev.id, () => onEditEvent(ev), () => onDeleteEvent(ev.id))}
                    </div>
                  );
                }

                const task = entry.data;
                const prio = PRIORITY_CONFIG[task.priority];
                const overdue = isTaskOverdue(task);
                const checked = selectedTaskIds.has(task.id);
                return (
                  <div
                    key={task.id}
                    onClick={() =>
                      selectMode ? toggleSelectTask(task.id) : !readOnlyMode && onEditTask(task)
                    }
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border transition cursor-pointer ${
                      checked
                        ? 'bg-blue-500/18 border-blue-400/45'
                        : 'bg-white/5 hover:bg-white/9 border-white/8'
                    }`}
                  >
                    {selectMode && (
                      <span className="text-blue-300 shrink-0">
                        {checked ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4 text-[#A1A1AA]" />
                        )}
                      </span>
                    )}

                    <div className="w-[54px] shrink-0 text-right tabular-nums">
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

                    {!selectMode && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTask(task.id);
                        }}
                        className="w-11 h-11 -my-2.5 -ml-2.5 flex items-center justify-center shrink-0"
                        aria-label={task.completed ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
                      >
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center transition"
                          style={{
                            border: `2px solid ${prio.color}`,
                            backgroundColor: task.completed ? prio.color : 'transparent',
                          }}
                        >
                          {task.completed && <Check className="w-3 h-3 text-white stroke-[3]" />}
                        </span>
                      </button>
                    )}

                    <div className="min-w-0 flex-1 text-left">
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
                    </div>

                    {renderQuickMenu(task.id, () => onEditTask(task), () => onDeleteTask(task.id))}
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
                const checked = selectedTaskIds.has(task.id);
                return (
                  <div
                    key={task.id}
                    onClick={() =>
                      selectMode ? toggleSelectTask(task.id) : !readOnlyMode && onEditTask(task)
                    }
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border transition cursor-pointer ${
                      checked
                        ? 'bg-blue-500/18 border-blue-400/45'
                        : 'bg-white/4 hover:bg-white/9 border-white/8'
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
                        className="w-11 h-11 -my-2.5 -ml-2.5 flex items-center justify-center shrink-0"
                        aria-label={task.completed ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
                      >
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center transition"
                          style={{
                            border: `2px solid ${prio.color}`,
                            backgroundColor: task.completed ? prio.color : 'transparent',
                          }}
                        >
                          {task.completed && <Check className="w-3 h-3 text-white stroke-[3]" />}
                        </span>
                      </button>
                    )}

                    <div className="min-w-0 flex-1 text-left">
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
                    </div>

                    {task.completed && task.completedAt && !selectMode && (
                      <span className="text-[0.7rem] text-emerald-300/85 tabular-nums shrink-0">
                        {formatTimeDisplay(task.completedAt)} ✓
                      </span>
                    )}

                    {renderQuickMenu(task.id, () => onEditTask(task), () => onDeleteTask(task.id))}
                  </div>
                );
              })}
            </div>
          )}

          {/* Multi-select Bottom Action Bar */}
          {selectMode && (
            <div className="mt-2 pt-3 border-t border-white/12 flex items-center justify-between gap-2 animate-fade-in">
              <div className="flex items-center gap-2">
                <span className="text-[0.76rem] font-medium text-[#F5F5F7] tabular-nums">
                  Đã chọn {selectedTotal}
                </span>
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-[0.74rem] text-blue-300 hover:text-blue-200 font-medium transition"
                >
                  {selectedTotal === totalCount ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectMode(false);
                    setSelectedTaskIds(new Set());
                    setSelectedEventIds(new Set());
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white/8 text-[0.74rem] text-[#A1A1AA] hover:text-white transition"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={selectedTotal === 0}
                  onClick={handleDeleteSelected}
                  className="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-[0.74rem] font-semibold flex items-center gap-1 transition disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa ({selectedTotal})</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
