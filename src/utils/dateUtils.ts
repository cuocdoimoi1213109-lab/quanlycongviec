import { CalendarEvent, PRIORITY_CONFIG, Task } from '../types';

export const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

const WEEKDAY_FULL_BY_JS_DAY = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function getCurrentTimeHHmm(): string {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export function formatTimeDisplay(time?: string | null): string {
  if (!time) return '';
  const [h, m] = time.split(':');
  return `${Number(h)}:${m}`;
}

export function formatShortDate(dateKey: string): string {
  if (!dateKey) return '';
  const [, m, d] = dateKey.split('-').map(Number);
  return `${d}/${m}`;
}

export function formatFullViDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const weekday = WEEKDAY_FULL_BY_JS_DAY[d.getDay()];
  return `${weekday}, ${d.getDate()} thg ${d.getMonth() + 1}`;
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return `Tháng ${pad2(monthIndex + 1)}, ${year}`;
}

/** Monday = 0 ... Sunday = 6 */
export function getMondayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function getWeekStartKey(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const offset = getMondayIndex(d);
  d.setDate(d.getDate() - offset);
  return toDateKey(d);
}

export function getWeekDays(weekStartKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStartKey, i));
}

/** 3 weeks centered around the week containing `centerDateKey` (prev, current, next) */
export function getThreeWeekGrid(centerDateKey: string): string[][] {
  const currentMonday = getWeekStartKey(centerDateKey);
  const startMonday = addDays(currentMonday, -7);
  return [0, 1, 2].map((w) => getWeekDays(addDays(startMonday, w * 7)));
}

/** Full month calendar grid (always 5 or 6 weeks, Monday -> Sunday) */
export function getMonthGrid(year: number, monthIndex: number): string[][] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const lastOfMonth = new Date(year, monthIndex + 1, 0);
  const startOffset = getMondayIndex(firstOfMonth);
  const gridStart = new Date(year, monthIndex, 1 - startOffset);

  const totalDaysInMonth = lastOfMonth.getDate();
  const totalCells = Math.ceil((startOffset + totalDaysInMonth) / 7) * 7;
  const numWeeks = totalCells / 7;

  const weeks: string[][] = [];
  for (let w = 0; w < numWeeks; w++) {
    const week: string[] = [];
    for (let d = 0; d < 7; d++) {
      const cellDate = new Date(gridStart);
      cellDate.setDate(gridStart.getDate() + w * 7 + d);
      week.push(toDateKey(cellDate));
    }
    weeks.push(week);
  }
  return weeks;
}

export function isEventOnDate(event: CalendarEvent, dateKey: string): boolean {
  return event.startDate <= dateKey && dateKey <= event.endDate;
}

export function isMultiDayEvent(event: CalendarEvent): boolean {
  return event.startDate !== event.endDate;
}

export function isTaskOverdue(task: Task, now: Date = new Date()): boolean {
  if (task.completed || !task.dueDate) return false;
  const todayKey = toDateKey(now);
  if (task.dueDate < todayKey) return true;
  if (task.dueDate === todayKey && !task.isAllDay && task.dueTime) {
    const currentHHmm = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    return task.dueTime < currentHHmm;
  }
  return false;
}

export function getYearProgress(now: Date = new Date()) {
  const year = now.getFullYear();
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const totalDays = isLeap ? 366 : 365;
  const startOfYear = new Date(year, 0, 1);
  const todayStart = new Date(year, now.getMonth(), now.getDate());
  const dayOfYear = Math.floor((todayStart.getTime() - startOfYear.getTime()) / 86400000) + 1;
  const remainingDays = Math.max(0, totalDays - dayOfYear);
  const percent = Math.min(100, Math.round((dayOfYear / totalDays) * 100));

  const currentMonth = now.getMonth(); // 0-11
  const daysInCurrentMonth = new Date(year, currentMonth + 1, 0).getDate();
  const currentMonthFill = Math.min(1, now.getDate() / daysInCurrentMonth);

  const months = Array.from({ length: 12 }, (_, idx) => {
    let fill = 0;
    if (idx < currentMonth) fill = 1;
    else if (idx === currentMonth) fill = currentMonthFill;
    return {
      month: idx + 1,
      fill,
      isPast: idx < currentMonth,
      isCurrent: idx === currentMonth,
    };
  });

  return {
    year,
    totalDays,
    dayOfYear,
    remainingDays,
    percent,
    months,
  };
}

export function compareTasksForMatrix(a: Task, b: Task, now: Date = new Date()): number {
  if (a.completed !== b.completed) return a.completed ? 1 : -1;
  const aOverdue = isTaskOverdue(a, now);
  const bOverdue = isTaskOverdue(b, now);
  if (aOverdue !== bOverdue) return aOverdue ? -1 : 1;

  if (a.dueDate && b.dueDate) {
    if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    const aTime = a.isAllDay ? '00:00' : a.dueTime || '23:59';
    const bTime = b.isAllDay ? '00:00' : b.dueTime || '23:59';
    if (aTime !== bTime) return aTime.localeCompare(bTime);
  } else if (a.dueDate && !b.dueDate) {
    return -1;
  } else if (!a.dueDate && b.dueDate) {
    return 1;
  }

  return PRIORITY_CONFIG[a.priority].order - PRIORITY_CONFIG[b.priority].order;
}

export function compareUntimedTasks(a: Task, b: Task): number {
  if (a.completed !== b.completed) return a.completed ? 1 : -1;
  const prioDiff = PRIORITY_CONFIG[a.priority].order - PRIORITY_CONFIG[b.priority].order;
  if (prioDiff !== 0) return prioDiff;
  return a.title.localeCompare(b.title, 'vi');
}

export function getFirstTimeOfDay(
  dateKey: string,
  events: CalendarEvent[],
  tasks: Task[]
): string | null {
  const times: string[] = [];
  for (const ev of events) {
    if (isEventOnDate(ev, dateKey) && !ev.isAllDay && ev.startTime) {
      times.push(ev.startTime);
    }
  }
  for (const t of tasks) {
    if (!t.completed && t.dueDate === dateKey && !t.isAllDay && t.dueTime) {
      times.push(t.dueTime);
    }
  }
  if (times.length === 0) return null;
  times.sort();
  return formatTimeDisplay(times[0]);
}
