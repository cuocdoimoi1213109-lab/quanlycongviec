import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  LayoutGrid,
  Mic,
  Palette,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { CalendarEvent, PriorityLevel, TabId, Task } from './types';
import { useAppState } from './hooks/useAppState';
import { WALLPAPER_PRESETS } from './utils/wallpaperStorage';
import { formatFullViDate, getTodayKey, parseDateKey } from './utils/dateUtils';
import { getLunarDate } from './utils/vietnameseLunar';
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
import { BulkDeleteModal } from './components/BulkDeleteModal';
import { UndoToast } from './components/UndoToast';
import { LiveStandByOverlay, PhoneScreenStudio } from './components/PhoneScreenStudio';

export default function App() {
  const {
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
  } = useAppState();

  const todayKey = getTodayKey();
  const todayDate = parseDateKey(todayKey);
  const lunarToday = getLunarDate(todayKey);

  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [calendarYear, setCalendarYear] = useState<number>(todayDate.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(todayDate.getMonth());

  // Desktop iPhone XS Max Simulator Frame toggle
  const [desktopFrame, setDesktopFrame] = useState(false);
  const [showScreenUpdatePill, setShowScreenUpdatePill] = useState(false);
  const screenPillTimerRef = useRef<number | null>(null);

  const triggerScreenUpdatePill = useCallback(() => {
    if (!appearance.showUpdateBanner) return;
    if (screenPillTimerRef.current) {
      window.clearTimeout(screenPillTimerRef.current);
    }
    setShowScreenUpdatePill(true);
    screenPillTimerRef.current = window.setTimeout(() => {
      setShowScreenUpdatePill(false);
      screenPillTimerRef.current = null;
    }, 5000);
  }, [appearance.showUpdateBanner]);

  const handleToggleTask = useCallback(
    (taskId: string) => {
      toggleTask(taskId);
      triggerScreenUpdatePill();
    },
    [toggleTask, triggerScreenUpdatePill]
  );

  const handleAddTask = useCallback(
    (task: Omit<Task, 'id'>) => {
      addTask(task);
      triggerScreenUpdatePill();
    },
    [addTask, triggerScreenUpdatePill]
  );

  const handleAddEvent = useCallback(
    (event: Omit<CalendarEvent, 'id'>) => {
      addEvent(event);
      triggerScreenUpdatePill();
    },
    [addEvent, triggerScreenUpdatePill]
  );

  const handleDeleteTask = useCallback(
    (taskId: string) => {
      deleteTask(taskId);
      triggerScreenUpdatePill();
    },
    [deleteTask, triggerScreenUpdatePill]
  );

  const handleDeleteEvent = useCallback(
    (eventId: string) => {
      deleteEvent(eventId);
      triggerScreenUpdatePill();
    },
    [deleteEvent, triggerScreenUpdatePill]
  );

  const handleDeleteMany = useCallback(
    (taskIds: string[], eventIds: string[], label?: string) => {
      deleteManyItems(taskIds, eventIds, label);
      triggerScreenUpdatePill();
    },
    [deleteManyItems, triggerScreenUpdatePill]
  );

  // Modals & Sheets
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [isPhoneStudioOpen, setIsPhoneStudioOpen] = useState(false);
  const [isStandByOpen, setIsStandByOpen] = useState(false);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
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
      triggerScreenUpdatePill();
    } else {
      handleAddTask(taskData);
    }
  };

  const handleSaveEvent = (eventData: Omit<CalendarEvent, 'id'>, existingId?: string) => {
    if (existingId && editingEvent) {
      updateEvent({ ...editingEvent, ...eventData, id: existingId });
      triggerScreenUpdatePill();
    } else {
      handleAddEvent(eventData);
    }
  };

  const handleJumpToDate = (dateKey: string) => {
    setSelectedDate(dateKey);
    setActiveTab('today');
  };

  const handleQuickAddQuadrantTask = (title: string, priority: PriorityLevel) => {
    handleAddTask({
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

  const bulkDeleteAnchor =
    activeTab === 'month'
      ? `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-01`
      : selectedDate;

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

      {/* Desktop-only iPhone XS Max Frame Toggle */}
      <button
        type="button"
        onClick={() => setDesktopFrame((v) => !v)}
        className="hidden sm:flex fixed top-4 right-4 z-50 px-3 py-1.5 rounded-full glass-nav text-[0.72rem] font-medium text-[#E4E4E7] hover:text-white items-center gap-1.5 transition"
        title="Bật/tắt khung mô phỏng iPhone XS Max (414×896)"
      >
        <Smartphone className="w-3.5 h-3.5 text-blue-300" />
        <span>{desktopFrame ? 'Tắt khung XS Max' : 'Khung iPhone XS Max'}</span>
      </button>

      {/* Mobile-First Container (Exact 414px logical width for iPhone XS Max) */}
      <div
        className={`relative z-10 w-full max-w-[414px] min-h-dvh flex flex-col px-4 safe-top safe-page-bottom transition-all ${
          desktopFrame
            ? 'sm:my-6 sm:min-h-[896px] sm:rounded-[48px] sm:border-[6px] sm:border-[#222631] sm:bg-black/15 sm:shadow-[0_24px_80px_rgba(0,0,0,0.85)]'
            : 'sm:my-4 sm:min-h-[calc(100dvh-2rem)] sm:rounded-[34px] sm:border sm:border-white/12 sm:bg-black/10 sm:shadow-2xl'
        }`}
      >
        {/* Optional Desktop iPhone XS Max Notch Preview */}
        {desktopFrame && (
          <div className="hidden sm:flex justify-center -mt-1 mb-2 pointer-events-none">
            <div className="w-[156px] h-[26px] rounded-b-[18px] bg-[#05070D] border-x border-b border-white/10 flex items-center justify-center gap-2">
              <span className="w-10 h-1 rounded-full bg-white/15" />
              <span className="w-2 h-2 rounded-full bg-[#1a2238] border border-white/10" />
            </div>
          </div>
        )}

        {/* Top Header with Brand Logo + 3 Utility Buttons (40x40px): Phone Screen, Bulk Delete, Appearance */}
        <header className="flex items-center justify-between gap-2 pb-3 px-0.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./icon.svg"
              alt="Logo Lịch Trình"
              className="w-9 h-9 rounded-[11px] shadow-md shadow-blue-950/50 border border-white/15 shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-[1.18rem] font-bold tracking-tight text-[#F5F5F7] text-legible leading-tight truncate">
                {headerTitle}
              </h1>
              <p className="text-[0.7rem] text-[#E4E4E7]/85 text-legible capitalize tabular-nums mt-0.5 truncate">
                {formatFullViDate(todayKey)}
                {appearance.showLunarCalendar ? ` · ${lunarToday.shortLabel} ÂL` : ''} · {incompleteTotal} việc
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsPhoneStudioOpen(true)}
              className="w-10 h-10 rounded-2xl glass-card flex items-center justify-center text-indigo-200 hover:bg-white/15 active:scale-95 transition"
              title="Hiển thị ra Màn hình iPhone XS Max (Ảnh 1242×2688 / StandBy / PWA)"
              aria-label="Hiển thị ra Màn hình điện thoại"
            >
              <Smartphone className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setIsBulkDeleteOpen(true)}
              className="w-10 h-10 rounded-2xl glass-card flex items-center justify-center text-rose-200/90 hover:bg-white/15 active:scale-95 transition"
              title="Dọn dẹp / Xóa theo Ngày, Tuần, Tháng, Năm"
              aria-label="Dọn dẹp theo thời gian"
            >
              <Trash2 className="w-[17px] h-[17px]" />
            </button>
            <button
              type="button"
              onClick={() => setIsAppearanceOpen(true)}
              className="w-10 h-10 rounded-2xl glass-card flex items-center justify-center text-[#F5F5F7] hover:bg-white/15 active:scale-95 transition"
              title="Studio Giao diện (Hình nền, Phông chữ & Lịch Âm)"
              aria-label="Mở Studio Giao diện"
            >
              <Palette className="w-[18px] h-[18px]" />
            </button>
          </div>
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
                showLunar={appearance.showLunarCalendar}
                highlightLunarSpecial={appearance.highlightLunarSpecialDays}
              />
              <DailyAgenda
                selectedDate={selectedDate}
                events={events}
                tasks={tasks}
                showLunar={appearance.showLunarCalendar}
                onToggleTask={handleToggleTask}
                onEditTask={openEditTask}
                onEditEvent={openEditEvent}
                onDeleteTask={handleDeleteTask}
                onDeleteEvent={handleDeleteEvent}
                onDeleteMany={handleDeleteMany}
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
                showLunar={appearance.showLunarCalendar}
                highlightLunarSpecial={appearance.highlightLunarSpecialDays}
                onJumpToDate={handleJumpToDate}
                onToggleTask={handleToggleTask}
                onEditTask={openEditTask}
              />
              <WeekStrip
                selectedDate={selectedDate}
                onSelectDate={handleJumpToDate}
                events={events}
                tasks={tasks}
                mode="expanded"
                showLunar={appearance.showLunarCalendar}
                highlightLunarSpecial={appearance.highlightLunarSpecialDays}
              />
              <EisenhowerMatrix
                tasks={tasks}
                onToggleTask={handleToggleTask}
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
                showLunar={appearance.showLunarCalendar}
                highlightLunarSpecial={appearance.highlightLunarSpecialDays}
              />
            </>
          )}
        </main>
      </div>

      {/* Subtle 5s "Cập nhật màn hình" Pill Banner (hidden when UndoToast is showing) */}
      {showScreenUpdatePill && !undoSnapshot && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 animate-sheet-up">
          <button
            type="button"
            onClick={() => {
              setShowScreenUpdatePill(false);
              setIsPhoneStudioOpen(true);
            }}
            className="glass-nav rounded-full px-3.5 py-2 border border-indigo-400/40 text-[0.76rem] font-medium text-indigo-100 hover:bg-white/18 flex items-center gap-1.5 shadow-lg transition active:scale-95"
          >
            <Smartphone className="w-3.5 h-3.5 text-indigo-300" />
            <span>Cập nhật màn hình</span>
          </button>
        </div>
      )}

      {/* Undo Toast (6s snapshot restore) */}
      <UndoToast snapshot={undoSnapshot} onUndo={performUndo} onDismiss={dismissUndo} />

      {/* Floating Glassmorphism Bottom Navigation (Thumb Zone + Home Indicator Safe Area) */}
      <nav
        aria-label="Điều hướng chính"
        className="fixed left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-[386px] flex items-center gap-2 safe-bottom-nav"
      >
        <div className="flex-1 glass-nav rounded-[24px] p-1 grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className={`min-h-[46px] py-1.5 px-1 rounded-[19px] flex flex-col items-center justify-center gap-0.5 transition ${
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
            className={`min-h-[46px] py-1.5 px-1 rounded-[19px] flex flex-col items-center justify-center gap-0.5 transition ${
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
            className={`min-h-[46px] py-1.5 px-1 rounded-[19px] flex flex-col items-center justify-center gap-0.5 transition ${
              activeTab === 'month'
                ? 'bg-white/16 text-[#F5F5F7] shadow-sm'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <CalendarRange className="w-[18px] h-[18px]" />
            <span className="text-[0.66rem] font-medium leading-none">Lịch tháng</span>
          </button>
        </div>

        {/* Right Quick Action Cluster: Voice Mic (48x54) + Add (+) (54x54) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsVoiceOpen(true)}
            className="w-12 h-[54px] rounded-[20px] glass-nav hover:bg-white/18 active:scale-95 text-blue-300 hover:text-white border border-blue-400/35 flex items-center justify-center transition"
            aria-label="Nhập nhanh bằng giọng nói"
            title="Nhập bằng giọng nói"
          >
            <Mic className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => openAddModal(selectedDate)}
            className="w-[54px] h-[54px] rounded-[22px] bg-gradient-to-br from-blue-500 to-indigo-500 hover:from-blue-400 hover:to-indigo-400 active:scale-95 text-white shadow-xl shadow-blue-600/35 border border-white/25 flex items-center justify-center transition"
            aria-label="Thêm công việc hoặc sự kiện mới"
            title="Thêm mới"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
        </div>
      </nav>

      {/* Phone Screen Studio (PNG Export + StandBy + PWA) */}
      <PhoneScreenStudio
        isOpen={isPhoneStudioOpen}
        onClose={() => setIsPhoneStudioOpen(false)}
        appearance={appearance}
        backgroundStyle={backgroundStyle}
        onUpdateAppearance={updateAppearance}
        tasks={tasks}
        events={events}
        selectedDate={selectedDate}
        onToggleTask={toggleTask}
        onEnterStandBy={() => setIsStandByOpen(true)}
      />

      {/* Fullscreen Live StandBy Mode */}
      <LiveStandByOverlay
        isOpen={isStandByOpen}
        onExit={() => setIsStandByOpen(false)}
        appearance={appearance}
        backgroundStyle={backgroundStyle}
        tasks={tasks}
        events={events}
        selectedDate={selectedDate}
        onToggleTask={toggleTask}
      />

      {/* Bulk Delete Modal (Day / Week / Month / Year) */}
      <BulkDeleteModal
        isOpen={isBulkDeleteOpen}
        onClose={() => setIsBulkDeleteOpen(false)}
        anchorDate={bulkDeleteAnchor}
        tasks={tasks}
        events={events}
        onConfirmDelete={handleDeleteMany}
      />

      {/* Voice Input Bottom Sheet (3 Modes: AI + Fast + Keyboard) */}
      <VoiceInputSheet
        isOpen={isVoiceOpen}
        onClose={() => setIsVoiceOpen(false)}
        showLunar={appearance.showLunarCalendar}
        voiceMode={appearance.voiceMode || 'fast'}
        onChangeVoiceMode={(m) => updateAppearance({ voiceMode: m })}
        geminiApiKey={appearance.geminiApiKey || ''}
        personalGlossary={appearance.personalGlossary || []}
        onOpenApiKeySettings={() => setIsAppearanceOpen(true)}
        onSaveTask={handleAddTask}
        onSaveEvent={handleAddEvent}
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
        onDeleteTask={handleDeleteTask}
        onSaveEvent={handleSaveEvent}
        onDeleteEvent={handleDeleteEvent}
        onConvertTaskToEvent={convertTaskToEvent}
        onConvertEventToTask={convertEventToTask}
      />

      {/* Month Calendar Day Detail Bottom Sheet */}
      <DayDetailSheet
        dateKey={monthDetailDate}
        events={events}
        tasks={tasks}
        showLunar={appearance.showLunarCalendar}
        onClose={() => setMonthDetailDate(null)}
        onToggleTask={handleToggleTask}
        onEditTask={openEditTask}
        onEditEvent={openEditEvent}
        onDeleteTask={handleDeleteTask}
        onDeleteEvent={handleDeleteEvent}
        onAddForDate={openAddModal}
      />

      {/* Eisenhower Quadrant Full List & Quick Add Sheet */}
      <QuadrantSheet
        priority={activeQuadrant}
        tasks={tasks}
        onClose={() => setActiveQuadrant(null)}
        onToggleTask={handleToggleTask}
        onEditTask={openEditTask}
        onDeleteTask={handleDeleteTask}
        onDeleteMany={handleDeleteMany}
        onQuickAddTask={handleQuickAddQuadrantTask}
      />
    </div>
  );
}
