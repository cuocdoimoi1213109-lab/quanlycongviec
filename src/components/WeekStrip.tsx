import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CalendarEvent, PRIORITY_CONFIG, Task } from '../types';
import {
  WEEKDAY_SHORT,
  addDays,
  getFirstTimeOfDay,
  getTodayKey,
  getWeekDays,
  getWeekStartKey,
  isEventOnDate,
  isMultiDayEvent,
  parseDateKey,
} from '../utils/dateUtils';
import { getLunarDate } from '../utils/vietnameseLunar';

interface WeekStripProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  events: CalendarEvent[];
  tasks: Task[];
  mode?: 'agenda' | 'expanded';
  showLunar?: boolean;
  highlightLunarSpecial?: boolean;
}

export const WeekStrip: React.FC<WeekStripProps> = ({
  selectedDate,
  onSelectDate,
  events,
  tasks,
  mode = 'agenda',
  showLunar = true,
  highlightLunarSpecial = true,
}) => {
  const todayKey = getTodayKey();
  const weekStart = getWeekStartKey(selectedDate);
  const weekDays = getWeekDays(weekStart);
  const weekEnd = weekDays[6];

  const handleShiftWeek = (deltaWeeks: number) => {
    onSelectDate(addDays(selectedDate, deltaWeeks * 7));
  };

  // Multi-day events intersecting this week (for continuous bar preview in agenda mode)
  const multiDayEvents = events.filter(
    (ev) => isMultiDayEvent(ev) && ev.startDate <= weekEnd && ev.endDate >= weekStart
  );

  const monthLabel = (() => {
    const startD = parseDateKey(weekStart);
    const endD = parseDateKey(weekEnd);
    if (startD.getMonth() === endD.getMonth()) {
      return `Tháng ${startD.getMonth() + 1}, ${startD.getFullYear()}`;
    }
    return `Thg ${startD.getMonth() + 1} – Thg ${endD.getMonth() + 1}, ${endD.getFullYear()}`;
  })();

  return (
    <div className="glass-card rounded-[20px] p-3">
      {/* Top week header */}
      <div className="flex items-center justify-between mb-2.5 px-0.5">
        <span className="text-[0.78rem] font-medium text-[#A1A1AA]">{monthLabel}</span>
        <div className="flex items-center gap-1">
          {selectedDate !== todayKey && (
            <button
              type="button"
              onClick={() => onSelectDate(todayKey)}
              className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/16 text-[0.7rem] text-[#F5F5F7] font-medium mr-1 transition"
            >
              Hôm nay
            </button>
          )}
          <button
            type="button"
            onClick={() => handleShiftWeek(-1)}
            className="w-7 h-7 rounded-xl hover:bg-white/10 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
            aria-label="Tuần trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleShiftWeek(1)}
            className="w-7 h-7 rounded-xl hover:bg-white/10 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
            aria-label="Tuần sau"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 7-day strip */}
      <div className="grid grid-cols-7 gap-1">
        {weekDays.map((dateKey, idx) => {
          const d = parseDateKey(dateKey);
          const isSelected = dateKey === selectedDate;
          const isToday = dateKey === todayKey;
          const lunar = showLunar ? getLunarDate(dateKey) : null;
          const isLunarSpecial = Boolean(lunar && highlightLunarSpecial && lunar.isSpecialDay);

          const daySingleEvents = events.filter(
            (ev) => !isMultiDayEvent(ev) && isEventOnDate(ev, dateKey)
          );
          const dayTasks = tasks.filter((t) => t.dueDate === dateKey);
          const totalCompactItems = daySingleEvents.length + dayTasks.length;
          const firstTime = mode === 'expanded' ? getFirstTimeOfDay(dateKey, events, tasks) : null;

          // Preview dots/mini lines for agenda mode
          const previewDots: { color: string; isEvent: boolean; completed?: boolean }[] = [
            ...daySingleEvents.slice(0, 2).map((ev) => ({ color: ev.color, isEvent: true })),
            ...dayTasks.slice(0, 3).map((t) => ({
              color: PRIORITY_CONFIG[t.priority].color,
              isEvent: false,
              completed: t.completed,
            })),
          ].slice(0, 3);

          const overflowCount = Math.max(0, totalCompactItems - 3);

          return (
            <button
              key={dateKey}
              type="button"
              onClick={() => onSelectDate(dateKey)}
              className={`flex flex-col items-center py-1.5 px-0.5 rounded-2xl transition ${
                isSelected
                  ? 'bg-white/12 border border-white/20'
                  : 'border border-transparent hover:bg-white/6'
              }`}
            >
              <span
                className={`text-[0.66rem] font-medium mb-1 ${
                  idx === 6 ? 'text-rose-300/90' : 'text-[#A1A1AA]'
                }`}
              >
                {WEEKDAY_SHORT[idx]}
              </span>

              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-[0.82rem] font-semibold tabular-nums transition ${
                  isSelected
                    ? 'bg-[#F5F5F7] text-[#0B0F19] shadow-sm'
                    : isToday
                      ? 'bg-blue-500/25 text-blue-200 ring-1 ring-blue-400/50'
                      : 'text-[#F5F5F7]'
                }`}
              >
                {d.getDate()}
              </span>

              {lunar && (
                <span
                  className={`text-[0.58rem] tabular-nums leading-none mt-0.5 ${
                    isLunarSpecial
                      ? 'text-amber-300 font-semibold'
                      : 'text-[#A1A1AA]/85'
                  }`}
                >
                  {lunar.lunarDay === 1 ? `${lunar.lunarDay}/${lunar.lunarMonth}` : lunar.lunarDay}
                </span>
              )}

              {mode === 'expanded' ? (
                <div className="mt-1.5 min-h-[18px] flex flex-col items-center justify-center">
                  {firstTime ? (
                    <span className="text-[0.62rem] font-medium text-blue-200/90 tabular-nums leading-none">
                      {firstTime}
                    </span>
                  ) : totalCompactItems > 0 ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-white/40" />
                  ) : (
                    <span className="text-[0.62rem] text-white/20">—</span>
                  )}
                </div>
              ) : (
                <div className="mt-1.5 min-h-[16px] flex items-center justify-center gap-0.5">
                  {previewDots.map((dot, i) =>
                    dot.isEvent ? (
                      <span
                        key={i}
                        className="w-[3px] h-2.5 rounded-full"
                        style={{ backgroundColor: dot.color }}
                      />
                    ) : (
                      <span
                        key={i}
                        className={`w-1.5 h-1.5 rounded-full ${dot.completed ? 'opacity-35' : ''}`}
                        style={{ backgroundColor: dot.color }}
                      />
                    )
                  )}
                  {overflowCount > 0 && (
                    <span className="text-[0.58rem] text-[#A1A1AA] tabular-nums ml-0.5">
                      +{overflowCount}
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Multi-day event continuous bar preview */}
      {multiDayEvents.length > 0 && (
        <div className="mt-2 pt-2 border-t border-white/8 space-y-1">
          {multiDayEvents.slice(0, 2).map((ev) => {
            const startIdx = Math.max(
              0,
              weekDays.findIndex((d) => d >= ev.startDate)
            );
            let endIdx = weekDays.findIndex((d) => d > ev.endDate) - 1;
            if (endIdx < 0) {
              endIdx = ev.endDate >= weekEnd ? 6 : 0;
            }
            const span = Math.max(1, endIdx - startIdx + 1);
            return (
              <div key={ev.id} className="grid grid-cols-7 gap-1">
                <div
                  style={{
                    gridColumn: `${startIdx + 1} / span ${span}`,
                    backgroundColor: `${ev.color}28`,
                    borderLeft: `3px solid ${ev.color}`,
                  }}
                  className="rounded-md px-2 py-0.5 text-[0.68rem] font-medium text-[#F5F5F7] truncate"
                >
                  {ev.title}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
