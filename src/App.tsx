import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  LayoutGrid,
  Mic,
  Palette,
  Plus,
} from 'lucide-react';
import { CalendarEvent, PriorityLevel, TabId, Task } from './types';
import { useAppState } from './hooks/useAppState';
import { WALLPAPER_PRESETS } from './utils/wallpaperStorage';
import { formatFullViDate, getTodayKey, parseDateKey } from './utils/dateUtils';
import { ParsedVoiceResult } from './utils/vietnameseVoiceParser';
import { WeekStrip } from './components/WeekStrip';
import { DailyAgenda } from './components/DailyAgenda';
import { UpcomingCard } from './components/UpcomingCard';
import { EisenhowerMatrix } from './components/EisenhowerMatrix';
import { YearProgress } from './components/YearProgress';
import { MonthCalendar } from './components/MonthCalendar';
import { AppearanceStudio } from './components/AppearanceStudio';
import { ItemModal } from './components/ItemModal';
import { VoiceInputSheet } from './components/VoiceInputSheet';
import { DayDetailSheet } from './components/DayDetailSheet';
import { QuadrantSheet } from './components/QuadrantSheet';
import { ReminderToast } from './components/ReminderToast';

export default function App() {
  const {
    tasks,
    events,
    appearance,
    customWallpaperUrls,
    activeReminder,
    notifPermission,
    hasSeedData,
    toggleTask,
    addTask,
    updateTask,
    deleteTask,
    addEvent,
    updateEvent,
    deleteEvent,
    updateAppearance,
    resetAppearance,
    uploadCustomWallpapers,
    removeCustomWallpaper,
    clearSeedData,
    restoreSeedData,
    dismissReminder,
    requestNotificationPermission,
  } = useAppState();

  const todayKey = getTodayKey();
  const todayDate = parseDateKey(todayKey);

  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [calendarYear, setCalendarYear] = useState<number>(todayDate.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(todayDate.getMonth());

  // Modals & Sheets
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [modalDefaultDate, setModalDefaultDate] = useState<string>(todayKey);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [voicePrefill, setVoicePrefill] = useState<ParsedVoiceResult | null>(null);
  const [monthDetailDate, setMonthDetailDate] = useState<string | null>(null);
  const [activeQuadrant, setActiveQuadrant] = useState<PriorityLevel | null>(null);

  // Resolve active background style
  const backgroundStyle = useMemo<React.CSSProperties>(() => {
    if (appearance.backgroundType === 'custom_image') {
      const dataUrl = customWallpaperUrls[appearance.backgroundValue];
      if (dataUrl) {
        return {
          backgroundImage: `url(${dataUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        };
      }
    }
    const preset =
      WALLPAPER_PRESETS.find((p) => p.id === appearance.backgroundValue) ||
      WALLPAPER_PRESETS[0];
    return {
      backgroundImage: preset.backgroundImage,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }, [appearance.backgroundType, appearance.backgroundValue, customWallpaperUrls]);

  const openAddModal = (dateKey: string = selectedDate) => {
    setEditingTask(null);
    setEditingEvent(null);
    setVoicePrefill(null);
    setModalDefaultDate(dateKey);
    setIsItemModalOpen(true);
  };

  const openDetailedModalFromVoice = (parsed: ParsedVoiceResult) => {
    setEditingTask(null);
    setEditingEvent(null);
    setVoicePrefill(parsed);
    setModalDefaultDate(parsed.startDate || selectedDate);
    setIsItemModalOpen(true);
  };

  const openEditTask = (task: Task) => {
    setEditingEvent(null);
    setVoicePrefill(null);
    setEditingTask(task);
    setModalDefaultDate(task.dueDate || selectedDate);
    setIsItemModalOpen(true);
  };

  const openEditEvent = (event: CalendarEvent) => {
    setEditingTask(null);
    setVoicePrefill(null);
    setEditingEvent(event);
    setModalDefaultDate(event.startDate);
    setIsItemModalOpen(true);
  };

  const handleSaveTask = (taskData: Omit<Task, 'id'>, existingId?: string) => {
    if (existingId && editingTask) {
      updateTask({ ...editingTask, ...taskData, id: existingId });
    } else {
      addTask(taskData);
    }
  };

  const handleSaveEvent = (eventData: Omit<CalendarEvent, 'id'>, existingId?: string) => {
    if (existingId && editingEvent) {
      updateEvent({ ...editingEvent, ...eventData, id: existingId });
    } else {
      addEvent(eventData);
    }
  };

  const handleJumpToDate = (dateKey: string) => {
    setSelectedDate(dateKey);
    setActiveTab('today');
  };

  const handleQuickAddQuadrantTask = (title: string, priority: PriorityLevel) => {
    addTask({
      title,
      note: '',
      priority,
      dueDate: priority === 'later' ? '' : todayKey,
      dueTime: '',
      isAllDay: false,
      completed: false,
      completedAt: null,
      reminderMinutesBefore: null,
    });
  };

  const incompleteTotal = tasks.filter((t) => !t.completed).length;

  const headerTitle =
    activeTab === 'today'
      ? 'Hôm nay'
      : activeTab === 'matrix'
        ? 'Ưu tiên & Sắp tới'
        : 'Lịch tháng';

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden flex justify-center">
      {/* Fullscreen Live Wallpaper Layer */}
      <div
        className="fixed inset-0 z-0 scale-105 transition-all duration-300"
        style={{
          ...backgroundStyle,
          filter: `blur(var(--bg-blur))`,
        }}
      />

      {/* Eye-Comfort Dim Overlay */}
      <div
        className="fixed inset-0 z-0 transition-opacity duration-200 pointer-events-none"
        style={{
          backgroundColor: '#05070D',
          opacity: 'var(--bg-dim)' as unknown as number,
        }}
      />

      {/* Mobile-First Container (iPhone-proportioned on Desktop, edge-to-edge on Mobile) */}
      <div className="relative z-10 w-full max-w-[460px] min-h-dvh flex flex-col px-3.5 pt-3 pb-28 sm:my-4 sm:min-h-[calc(100dvh-2rem)] sm:rounded-[34px] sm:border sm:border-white/12 sm:bg-black/10 sm:shadow-2xl">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-2 pb-3 px-0.5">
          <div className="min-w-0">
            <h1 className="text-[1.28rem] font-bold tracking-tight text-[#F5F5F7] text-legible leading-tight">
              {headerTitle}
            </h1>
            <p className="text-[0.74rem] text-[#E4E4E7]/80 text-legible capitalize tabular-nums mt-0.5">
              {formatFullViDate(todayKey)} · {incompleteTotal} việc chưa xong
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsAppearanceOpen(true)}
            className="w-10 h-10 rounded-2xl glass-card flex items-center justify-center text-[#F5F5F7] hover:bg-white/15 active:scale-95 transition shrink-0"
            title="Studio Giao diện (Hình nền & Phông chữ)"
            aria-label="Mở Studio Giao diện"
          >
            <Palette className="w-[18px] h-[18px]" />
          </button>
        </header>

        {/* Smart Reminder Banner */}
        <ReminderToast
          reminder={activeReminder}
          onDismiss={dismissReminder}
          notifPermission={notifPermission}
          onRequestNotif={requestNotificationPermission}
        />

        {/* Active Tab Content */}
        <main className="flex-1 space-y-3">
          {activeTab === 'today' && (
            <>
              <WeekStrip
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                events={events}
                tasks={tasks}
                mode="agenda"
              />
              <DailyAgenda
                selectedDate={selectedDate}
                events={events}
                tasks={tasks}
                onToggleTask={toggleTask}
                onEditTask={openEditTask}
                onEditEvent={openEditEvent}
                onQuickAddForDate={openAddModal}
              />
            </>
          )}

          {activeTab === 'matrix' && (
            <>
              <UpcomingCard
                tasks={tasks}
                events={events}
                selectedDate={selectedDate}
                onJumpToDate={handleJumpToDate}
                onToggleTask={toggleTask}
                onEditTask={openEditTask}
              />
              <WeekStrip
                selectedDate={selectedDate}
                onSelectDate={handleJumpToDate}
                events={events}
                tasks={tasks}
                mode="expanded"
              />
              <EisenhowerMatrix
                tasks={tasks}
                onToggleTask={toggleTask}
                onEditTask={openEditTask}
                onOpenQuadrant={setActiveQuadrant}
              />
            </>
          )}

          {activeTab === 'month' && (
            <>
              <YearProgress />
              <MonthCalendar
                year={calendarYear}
                monthIndex={calendarMonth}
                onChangeMonth={(y, m) => {
                  setCalendarYear(y);
                  setCalendarMonth(m);
                }}
                events={events}
                tasks={tasks}
                onSelectDay={setMonthDetailDate}
              />
            </>
          )}
        </main>
      </div>

      {/* Floating Glassmorphism Bottom Navigation */}
      <nav
        aria-label="Điều hướng chính"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-[436px] flex items-center gap-2"
      >
        <div className="flex-1 glass-nav rounded-[24px] p-1.5 grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className={`py-2 px-1.5 rounded-[18px] flex flex-col items-center justify-center gap-0.5 transition ${
              activeTab === 'today'
                ? 'bg-white/16 text-[#F5F5F7] shadow-sm'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <CalendarDays className="w-[18px] h-[18px]" />
            <span className="text-[0.66rem] font-medium leading-none">Hôm nay</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('matrix')}
            className={`py-2 px-1.5 rounded-[18px] flex flex-col items-center justify-center gap-0.5 transition ${
              activeTab === 'matrix'
                ? 'bg-white/16 text-[#F5F5F7] shadow-sm'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <LayoutGrid className="w-[18px] h-[18px]" />
            <span className="text-[0.66rem] font-medium leading-none">Ưu tiên</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('month')}
            className={`py-2 px-1.5 rounded-[18px] flex flex-col items-center justify-center gap-0.5 transition ${
              activeTab === 'month'
                ? 'bg-white/16 text-[#F5F5F7] shadow-sm'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <CalendarRange className="w-[18px] h-[18px]" />
            <span className="text-[0.66rem] font-medium leading-none">Lịch tháng</span>
          </button>
        </div>

        {/* Right Quick Action Cluster: Voice Mic + Add (+) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsVoiceOpen(true)}
            className="w-12 h-14 rounded-[20px] glass-nav hover:bg-white/18 active:scale-95 text-blue-300 hover:text-white border border-blue-400/35 flex items-center justify-center transition"
            aria-label="Nhập nhanh bằng giọng nói"
            title="Nhập bằng giọng nói"
          >
            <Mic className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => openAddModal(selectedDate)}
            className="w-14 h-14 rounded-[22px] bg-gradient-to-br from-blue-500 to-indigo-500 hover:from-blue-400 hover:to-indigo-400 active:scale-95 text-white shadow-xl shadow-blue-600/35 border border-white/25 flex items-center justify-center transition"
            aria-label="Thêm công việc hoặc sự kiện mới"
            title="Thêm mới"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
        </div>
      </nav>

      {/* Voice Input Bottom Sheet */}
      <VoiceInputSheet
        isOpen={isVoiceOpen}
        onClose={() => setIsVoiceOpen(false)}
        onSaveTask={addTask}
        onSaveEvent={addEvent}
        onOpenDetailedModal={openDetailedModalFromVoice}
      />

      {/* Appearance Studio Bottom Sheet */}
      <AppearanceStudio
        isOpen={isAppearanceOpen}
        onClose={() => setIsAppearanceOpen(false)}
        appearance={appearance}
        customWallpaperUrls={customWallpaperUrls}
        onUpdate={updateAppearance}
        onReset={resetAppearance}
        onUploadWallpapers={uploadCustomWallpapers}
        onRemoveWallpaper={removeCustomWallpaper}
        hasSeedData={hasSeedData}
        onClearSeedData={clearSeedData}
        onRestoreSeedData={restoreSeedData}
        notifPermission={notifPermission}
        onRequestNotif={requestNotificationPermission}
      />

      {/* Add / Edit Modal */}
      <ItemModal
        isOpen={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        defaultDate={modalDefaultDate}
        editingTask={editingTask}
        editingEvent={editingEvent}
        voicePrefill={voicePrefill}
        onSaveTask={handleSaveTask}
        onDeleteTask={deleteTask}
        onSaveEvent={handleSaveEvent}
        onDeleteEvent={deleteEvent}
      />

      {/* Month Calendar Day Detail Bottom Sheet */}
      <DayDetailSheet
        dateKey={monthDetailDate}
        events={events}
        tasks={tasks}
        onClose={() => setMonthDetailDate(null)}
        onToggleTask={toggleTask}
        onEditTask={openEditTask}
        onEditEvent={openEditEvent}
        onAddForDate={openAddModal}
      />

      {/* Eisenhower Quadrant Full List & Quick Add Sheet */}
      <QuadrantSheet
        priority={activeQuadrant}
        tasks={tasks}
        onClose={() => setActiveQuadrant(null)}
        onToggleTask={toggleTask}
        onEditTask={openEditTask}
        onQuickAddTask={handleQuickAddQuadrantTask}
      />
    </div>
  );
}
