import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppearanceSettings,
  CalendarEvent,
  DEFAULT_APPEARANCE,
  Task,
} from '../types';
import { createSeedData } from '../data/seedData';
import { getCurrentTimeHHmm, getTodayKey } from '../utils/dateUtils';
import {
  compressImageFile,
  deleteWallpaperData,
  loadWallpaperData,
  saveWallpaperData,
} from '../utils/wallpaperStorage';

const TASKS_KEY = 'qlcv_tasks_v1';
const EVENTS_KEY = 'qlcv_events_v1';
const APPEARANCE_KEY = 'qlcv_appearance_v1';
const INITIALIZED_KEY = 'qlcv_initialized_v1';

export interface ActiveReminder {
  id: string;
  kind: 'task' | 'event';
  title: string;
  timeText: string;
  minutesAway: number;
}

export interface UndoSnapshot {
  message: string;
  prevTasks: Task[];
  prevEvents: CalendarEvent[];
}

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function useAppState() {
  const [tasks, setTasks] = useState<Task[]>(() => {
    const initialized = localStorage.getItem(INITIALIZED_KEY);
    if (!initialized) {
      const seed = createSeedData();
      localStorage.setItem(TASKS_KEY, JSON.stringify(seed.tasks));
      localStorage.setItem(EVENTS_KEY, JSON.stringify(seed.events));
      localStorage.setItem(INITIALIZED_KEY, '1');
      return seed.tasks;
    }
    return loadJSON<Task[]>(TASKS_KEY, []);
  });

  const [events, setEvents] = useState<CalendarEvent[]>(() => {
    return loadJSON<CalendarEvent[]>(EVENTS_KEY, []);
  });

  const [appearance, setAppearance] = useState<AppearanceSettings>(() => {
    const saved = loadJSON<Partial<AppearanceSettings>>(APPEARANCE_KEY, {});
    return { ...DEFAULT_APPEARANCE, ...saved };
  });

  const [customWallpaperUrls, setCustomWallpaperUrls] = useState<Record<string, string>>({});
  const [activeReminder, setActiveReminder] = useState<ActiveReminder | null>(null);
  const [dismissedReminders, setDismissedReminders] = useState<Set<string>>(() => new Set());
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const pushUndoSnapshot = useCallback(
    (message: string, prevTasks: Task[], prevEvents: CalendarEvent[]) => {
      if (undoTimerRef.current) {
        window.clearTimeout(undoTimerRef.current);
      }
      setUndoSnapshot({ message, prevTasks, prevEvents });
      undoTimerRef.current = window.setTimeout(() => {
        setUndoSnapshot(null);
        undoTimerRef.current = null;
      }, 6000);
    },
    []
  );

  const performUndo = useCallback(() => {
    if (!undoSnapshot) return;
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setTasks(undoSnapshot.prevTasks);
    setEvents(undoSnapshot.prevEvents);
    setUndoSnapshot(null);
  }, [undoSnapshot]);

  const dismissUndo = useCallback(() => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoSnapshot(null);
  }, []);

  // Persist tasks
  useEffect(() => {
    try {
      localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore quota errors
    }
  }, [tasks]);

  // Persist events
  useEffect(() => {
    try {
      localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
    } catch {
      // Ignore quota errors
    }
  }, [events]);

  // Persist appearance
  useEffect(() => {
    try {
      localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance));
    } catch {
      // Ignore quota errors
    }
  }, [appearance]);

  // Load custom wallpaper dataURLs from IndexedDB
  useEffect(() => {
    let cancelled = false;
    async function loadAll() {
      const entries: Record<string, string> = {};
      for (const wp of appearance.customWallpapers) {
        const data = await loadWallpaperData(wp.id);
        if (data && !cancelled) {
          entries[wp.id] = data;
        }
      }
      if (!cancelled) {
        setCustomWallpaperUrls(entries);
      }
    }
    loadAll();
    return () => {
      cancelled = true;
    };
  }, [appearance.customWallpapers]);

  // Apply CSS variables to :root immediately (60fps live preview)
  useEffect(() => {
    const root = document.documentElement;
    const fontMap: Record<AppearanceSettings['fontFamily'], string> = {
      be_vietnam: "'Be Vietnam Pro', system-ui, -apple-system, sans-serif",
      plus_jakarta: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
      inter: "'Inter', system-ui, -apple-system, sans-serif",
      lexend: "'Lexend', system-ui, -apple-system, sans-serif",
      system: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, sans-serif",
    };
    const scaleMap: Record<AppearanceSettings['fontScale'], string> = {
      compact: '0.92',
      comfortable: '1',
      large: '1.1',
    };
    const weightMap: Record<AppearanceSettings['fontWeightStyle'], string> = {
      light: '300',
      regular: '400',
      medium: '500',
    };

    root.style.setProperty('--app-font', fontMap[appearance.fontFamily]);
    root.style.setProperty('--font-scale', scaleMap[appearance.fontScale]);
    root.style.setProperty('--font-weight-base', weightMap[appearance.fontWeightStyle]);
    root.style.setProperty('--bg-dim', String(appearance.bgDimOpacity));
    root.style.setProperty('--bg-blur', `${appearance.bgBlur}px`);
    root.style.setProperty('--card-bg-opacity', String(appearance.cardOpacity));
    root.style.fontSize = `${Number(scaleMap[appearance.fontScale]) * 16}px`;
  }, [appearance]);

  // Smart reminder checker (runs on mount & every 60s)
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const todayKey = getTodayKey();
      const nowMinutes = now.getHours() * 60 + now.getMinutes();

      const candidates: ActiveReminder[] = [];

      for (const t of tasks) {
        if (t.completed || t.dueDate !== todayKey || t.isAllDay || !t.dueTime) continue;
        const [h, m] = t.dueTime.split(':').map(Number);
        const targetMin = h * 60 + m;
        const diff = targetMin - nowMinutes;
        const lead = t.reminderMinutesBefore ?? 30;
        if (diff >= -5 && diff <= Math.max(lead, 60)) {
          const remId = `task-${t.id}-${t.dueTime}`;
          if (!dismissedReminders.has(remId)) {
            candidates.push({
              id: remId,
              kind: 'task',
              title: t.title,
              timeText: t.dueTime,
              minutesAway: diff,
            });
          }
        }
      }

      for (const ev of events) {
        if (ev.startDate > todayKey || ev.endDate < todayKey || ev.isAllDay || !ev.startTime) continue;
        const [h, m] = ev.startTime.split(':').map(Number);
        const targetMin = h * 60 + m;
        const diff = targetMin - nowMinutes;
        const lead = ev.reminderMinutesBefore ?? 30;
        if (diff >= -5 && diff <= Math.max(lead, 60)) {
          const remId = `event-${ev.id}-${ev.startTime}`;
          if (!dismissedReminders.has(remId)) {
            candidates.push({
              id: remId,
              kind: 'event',
              title: ev.title,
              timeText: ev.startTime,
              minutesAway: diff,
            });
          }
        }
      }

      candidates.sort((a, b) => a.minutesAway - b.minutesAway);
      if (candidates.length > 0) {
        const next = candidates[0];
        setActiveReminder(next);
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted' &&
          next.minutesAway <= 15 &&
          next.minutesAway >= 0
        ) {
          try {
            new Notification('Nhắc lịch trình', {
              body: `${next.title} (${next.timeText})`,
            });
          } catch {
            // Ignore notification errors in restricted contexts
          }
        }
      } else {
        setActiveReminder(null);
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 60000);
    return () => window.clearInterval(timer);
  }, [tasks, events, dismissedReminders]);

  const dismissReminder = useCallback((id: string) => {
    setDismissedReminders((prev) => new Set(prev).add(id));
    setActiveReminder((curr) => (curr?.id === id ? null : curr));
  }, []);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const res = await Notification.requestPermission();
      setNotifPermission(res);
    } catch {
      // Ignore
    }
  }, []);

  // Task CRUD
  const toggleTask = useCallback((taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const nextCompleted = !t.completed;
        return {
          ...t,
          completed: nextCompleted,
          completedAt: nextCompleted ? getCurrentTimeHHmm() : null,
        };
      })
    );
  }, []);

  const addTask = useCallback((task: Omit<Task, 'id'>) => {
    const newTask: Task = {
      ...task,
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    setTasks((prev) => [newTask, ...prev]);
  }, []);

  const updateTask = useCallback((updated: Task) => {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  }, []);

  const deleteTask = useCallback(
    (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      pushUndoSnapshot(`Đã xóa “${target.title}”`, tasks, events);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    },
    [tasks, events, pushUndoSnapshot]
  );

  // Event CRUD
  const addEvent = useCallback((event: Omit<CalendarEvent, 'id'>) => {
    const newEvent: CalendarEvent = {
      ...event,
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    setEvents((prev) => [newEvent, ...prev]);
  }, []);

  const updateEvent = useCallback((updated: CalendarEvent) => {
    setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
  }, []);

  const deleteEvent = useCallback(
    (eventId: string) => {
      const target = events.find((e) => e.id === eventId);
      if (!target) return;
      pushUndoSnapshot(`Đã xóa sự kiện “${target.title}”`, tasks, events);
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
    },
    [tasks, events, pushUndoSnapshot]
  );

  const deleteManyItems = useCallback(
    (taskIds: string[], eventIds: string[], label?: string) => {
      const total = taskIds.length + eventIds.length;
      if (total === 0) return;
      const taskSet = new Set(taskIds);
      const eventSet = new Set(eventIds);
      pushUndoSnapshot(label || `Đã xóa ${total} mục`, tasks, events);
      if (taskSet.size > 0) {
        setTasks((prev) => prev.filter((t) => !taskSet.has(t.id)));
      }
      if (eventSet.size > 0) {
        setEvents((prev) => prev.filter((e) => !eventSet.has(e.id)));
      }
    },
    [tasks, events, pushUndoSnapshot]
  );

  const convertTaskToEvent = useCallback(
    (taskId: string, eventData: Omit<CalendarEvent, 'id'>) => {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      const newEvent: CalendarEvent = {
        ...eventData,
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      };
      setEvents((prev) => [newEvent, ...prev]);
    },
    []
  );

  const convertEventToTask = useCallback(
    (eventId: string, taskData: Omit<Task, 'id'>) => {
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
      const newTask: Task = {
        ...taskData,
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      };
      setTasks((prev) => [newTask, ...prev]);
    },
    []
  );

  // Appearance & Wallpapers
  const updateAppearance = useCallback((patch: Partial<AppearanceSettings>) => {
    setAppearance((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetAppearance = useCallback(() => {
    setAppearance((prev) => ({
      ...DEFAULT_APPEARANCE,
      customWallpapers: prev.customWallpapers,
    }));
  }, []);

  const uploadCustomWallpapers = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const addedMetas: AppearanceSettings['customWallpapers'] = [];
    const addedUrls: Record<string, string> = {};

    for (const file of fileArray) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const compressed = await compressImageFile(file, 2688, 0.84);
        const id = `wp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        await saveWallpaperData(id, compressed);
        addedMetas.push({
          id,
          name: file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Ảnh nền',
          createdAt: new Date().toISOString(),
        });
        addedUrls[id] = compressed;
      } catch {
        // Skip invalid image
      }
    }

    if (addedMetas.length > 0) {
      setCustomWallpaperUrls((prev) => ({ ...prev, ...addedUrls }));
      setAppearance((prev) => ({
        ...prev,
        backgroundType: 'custom_image',
        backgroundValue: addedMetas[addedMetas.length - 1].id,
        customWallpapers: [...addedMetas, ...prev.customWallpapers],
      }));
    }
  }, []);

  const removeCustomWallpaper = useCallback(async (id: string) => {
    await deleteWallpaperData(id);
    setCustomWallpaperUrls((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setAppearance((prev) => {
      const remaining = prev.customWallpapers.filter((w) => w.id !== id);
      const isCurrent = prev.backgroundType === 'custom_image' && prev.backgroundValue === id;
      return {
        ...prev,
        customWallpapers: remaining,
        backgroundType: isCurrent ? 'preset' : prev.backgroundType,
        backgroundValue: isCurrent ? DEFAULT_APPEARANCE.backgroundValue : prev.backgroundValue,
      };
    });
  }, []);

  // Seed data management
  const hasSeedData =
    tasks.some((t) => t.isSeed) || events.some((e) => e.isSeed);

  const clearSeedData = useCallback(() => {
    setTasks((prev) => prev.filter((t) => !t.isSeed));
    setEvents((prev) => prev.filter((e) => !e.isSeed));
  }, []);

  const restoreSeedData = useCallback(() => {
    const seed = createSeedData();
    setTasks((prev) => [...prev.filter((t) => !t.isSeed), ...seed.tasks]);
    setEvents((prev) => [...prev.filter((e) => !e.isSeed), ...seed.events]);
  }, []);

  return {
    tasks,
    events,
    appearance,
    customWallpaperUrls,
    activeReminder,
    undoSnapshot,
    notifPermission,
    hasSeedData,
    toggleTask,
    addTask,
    updateTask,
    deleteTask,
    addEvent,
    updateEvent,
    deleteEvent,
    deleteManyItems,
    convertTaskToEvent,
    convertEventToTask,
    performUndo,
    dismissUndo,
    updateAppearance,
    resetAppearance,
    uploadCustomWallpapers,
    removeCustomWallpaper,
    clearSeedData,
    restoreSeedData,
    dismissReminder,
    requestNotificationPermission,
  };
}
