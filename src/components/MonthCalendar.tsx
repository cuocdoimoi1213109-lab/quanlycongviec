import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CalendarEvent, PRIORITY_CONFIG, Task } from '../types';
import {
  WEEKDAY_SHORT,
  formatMonthYear,
  getMonthGrid,
  getTodayKey,
  isEventOnDate,
  isMultiDayEvent,
  parseDateKey,
} from '../utils/dateUtils';
import { getLunarDate, getLunarMonthRangeLabel } from '../utils/vietnameseLunar';

interface MonthCalendarProps {
  year: number;
  monthIndex: number; // 0-11
  onChangeMonth: (year: number, monthIndex: number) => void;
  events: CalendarEvent[];
  tasks: Task[];
  onSelectDay: (dateKey: string) => void;
  showLunar?: boolean;
  highlightLunarSpecial?: boolean;
}

interface SpanSegment {
  event: CalendarEvent;
  startCol: number; // 0-6
  span: number; // 1-7
  continuesLeft: boolean;
  continuesRight: boolean;
}

export const MonthCalendar: React.FC<MonthCalendarProps> = ({
  year,
  monthIndex,
  onChangeMonth,
  events,
  tasks,
  onSelectDay,
  showLunar = true,
  highlightLunarSpecial = true,
}) => {
  const todayKey = getTodayKey();
  const weeks = getMonthGrid(year, monthIndex);
  const totalIncompleteTasks = tasks.filter((t) => !t.completed).length;
  const lunarRangeLabel = showLunar ? getLunarMonthRangeLabel(year, monthIndex) : '';

  const handlePrevMonth = () => {
    if (monthIndex === 0) onChangeMonth(year - 1, 11);
    else onChangeMonth(year, monthIndex - 1);
  };

  const handleNextMonth = () => {
    if (monthIndex === 11) onChangeMonth(year + 1, 0);
    else onChangeMonth(year, monthIndex + 1);
  };

  const handleGoToday = () => {
    const now = new Date();
    onChangeMonth(now.getFullYear(), now.getMonth());
  };

  const now = new Date();
  const isCurrentMonth = now.getFullYear() === year && now.getMonth() === monthIndex;

  return (
    <div className="glass-card rounded-[20px] p-3 space-y-2.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-[0.98rem] font-semibold text-[#F5F5F7] tabular-nums truncate">
              {formatMonthYear(year, monthIndex)}
            </h2>
            <span
              className="px-2 py-0.5 rounded-full bg-blue-500/20 border border-blue-400/30 text-[0.68rem] font-semibold text-blue-200 tabular-nums shrink-0"
              title="Tổng số công việc chưa hoàn thành"
            >
              {totalIncompleteTasks} việc
            </span>
          </div>
          {showLunar && lunarRangeLabel && (
            <div className="text-[0.66rem] text-amber-200/80 tabular-nums mt-0.5">
              {lunarRangeLabel}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={handleGoToday}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/18 text-[0.7rem] text-[#F5F5F7] font-medium mr-0.5 transition"
            >
              Hôm nay
            </button>
          )}
          <button
            type="button"
            onClick={handlePrevMonth}
            className="w-7 h-7 rounded-xl hover:bg-white/10 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
            aria-label="Tháng trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            className="w-7 h-7 rounded-xl hover:bg-white/10 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
            aria-label="Tháng sau"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 gap-1 pb-1 border-b border-white/10">
        {WEEKDAY_SHORT.map((day, idx) => (
          <div
            key={day}
            className={`text-center text-[0.66rem] font-semibold ${
              idx === 6 ? 'text-rose-300/90' : 'text-[#A1A1AA]'
            }`}
          >
            {day}
          </div>
        ))}
      </div>

      {/* Weeks */}
      <div className="space-y-1.5">
        {weeks.map((week, wIdx) => {
          const weekStart = week[0];
          const weekEnd = week[6];

          // Multi-day events intersecting this week
          const spanSegments: SpanSegment[] = events
            .filter((ev) => isMultiDayEvent(ev) && ev.startDate <= weekEnd && ev.endDate >= weekStart)
            .slice(0, 2)
            .map((ev) => {
              const startCol = Math.max(
                0,
                week.findIndex((d) => d >= ev.startDate)
              );
              let endCol = week.findIndex((d) => d > ev.endDate) - 1;
              if (endCol < 0) {
                endCol = ev.endDate >= weekEnd ? 6 : 0;
              }
              return {
                event: ev,
                startCol,
                span: Math.max(1, endCol - startCol + 1),
                continuesLeft: ev.startDate < weekStart,
                continuesRight: ev.endDate > weekEnd,
              };
            });

          return (
            <div key={wIdx} className="space-y-1">
              {/* Continuous multi-day event bars for this week */}
              {spanSegments.length > 0 && (
                <div className="space-y-0.5">
                  {spanSegments.map((seg) => (
                    <div key={seg.event.id} className="grid grid-cols-7 gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectDay(week[seg.startCol])}
                        style={{
                          gridColumn: `${seg.startCol + 1} / span ${seg.span}`,
                          backgroundColor: `${seg.event.color}38`,
                          borderLeft: seg.continuesLeft ? 'none' : `3px solid ${seg.event.color}`,
                        }}
                        className={`text-left px-1.5 py-[2px] text-[0.62rem] font-medium text-[#F5F5F7] truncate hover:brightness-110 transition ${
                          seg.continuesLeft ? 'rounded-l-none' : 'rounded-l-md'
                        } ${seg.continuesRight ? 'rounded-r-none' : 'rounded-r-md'}`}
                      >
                        {seg.event.title}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* 7 day cells */}
              <div className="grid grid-cols-7 gap-1">
                {week.map((dateKey) => {
                  const d = parseDateKey(dateKey);
                  const inMonth = d.getMonth() === monthIndex;
                  const isToday = dateKey === todayKey;

                  const daySingleEvents = events.filter(
                    (ev) => !isMultiDayEvent(ev) && isEventOnDate(ev, dateKey)
                  );
                  const dayTasks = tasks.filter((t) => t.dueDate === dateKey);

                  const combined: {
                    id: string;
                    kind: 'event' | 'task';
                    title: string;
                    color: string;
                    completed?: boolean;
                  }[] = [
                    ...daySingleEvents.map((ev) => ({
                      id: ev.id,
                      kind: 'event' as const,
                      title: ev.title,
                      color: ev.color,
                    })),
                    ...dayTasks.map((t) => ({
                      id: t.id,
                      kind: 'task' as const,
                      title: t.title,
                      color: PRIORITY_CONFIG[t.priority].color,
                      completed: t.completed,
                    })),
                  ];

                  const visibleItems = combined.slice(0, 3);
                  const overflow = Math.max(0, combined.length - 3);
                  const lunar = showLunar ? getLunarDate(dateKey) : null;
                  const isLunarSpecial = Boolean(lunar && highlightLunarSpecial && lunar.isSpecialDay);

                  return (
                    <button
                      key={dateKey}
                      type="button"
                      onClick={() => onSelectDay(dateKey)}
                      className={`min-h-[76px] rounded-xl p-1 flex flex-col items-stretch text-left border transition ${
                        isToday
                          ? 'bg-blue-500/18 border-blue-400/50'
                          : inMonth
                            ? 'bg-white/[0.04] border-white/[0.07] hover:bg-white/10'
                            : 'bg-transparent border-transparent opacity-40 hover:opacity-70'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-0.5 mb-1">
                        <span
                          className={`text-[0.68rem] font-semibold tabular-nums leading-none px-1 py-0.5 rounded-md ${
                            isToday
                              ? 'bg-[#F5F5F7] text-[#0B0F19]'
                              : inMonth
                                ? 'text-[#F5F5F7]'
                                : 'text-[#A1A1AA]'
                          }`}
                        >
                          {d.getDate()}
                        </span>
                        {lunar && (
                          <span
                            className={`text-[0.52rem] tabular-nums leading-none truncate ${
                              isLunarSpecial
                                ? 'text-amber-300 font-semibold'
                                : 'text-[#A1A1AA]/75'
                            }`}
                          >
                            {lunar.compactLabel}
                          </span>
                        )}
                      </div>

                      <div className="space-y-[3px] flex-1 min-w-0">
                        {visibleItems.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center gap-[3px] min-w-0 leading-none"
                          >
                            {item.kind === 'event' ? (
                              <span
                                className="w-[2.5px] h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: item.color }}
                              />
                            ) : (
                              <span
                                className="w-[6px] h-[6px] rounded-full shrink-0 flex items-center justify-center"
                                style={{
                                  border: `1.2px solid ${item.color}`,
                                  backgroundColor: item.completed ? item.color : 'transparent',
                                }}
                              />
                            )}
                            <span
                              className={`text-[0.55rem] truncate ${
                                item.completed
                                  ? 'line-through text-[#A1A1AA]/60'
                                  : 'text-[#E4E4E7]'
                              }`}
                            >
                              {item.title}
                            </span>
                          </div>
                        ))}
                        {overflow > 0 && (
                          <div className="text-[0.54rem] font-medium text-[#A1A1AA] tabular-nums pl-0.5">
                            +{overflow}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
