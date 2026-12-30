import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toBlob, toPng } from 'html-to-image';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Flashlight,
  Home,
  Lock,
  Maximize2,
  Moon,
  Share2,
  Smartphone,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  AppearanceSettings,
  CalendarEvent,
  HomeLayoutPositionId,
  ScreenDisplayPresetId,
  Task,
} from '../types';
import {
  formatFullViDate,
  getCurrentTimeHHmm,
  getTodayKey,
  parseDateKey,
} from '../utils/dateUtils';
import { getLunarDate } from '../utils/vietnameseLunar';
import { YearProgress } from './YearProgress';
import { MonthCalendar } from './MonthCalendar';
import { UpcomingCard } from './UpcomingCard';
import { WeekStrip } from './WeekStrip';
import { EisenhowerMatrix } from './EisenhowerMatrix';
import { DailyAgenda } from './DailyAgenda';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PhoneScreenStudioProps {
  isOpen: boolean;
  onClose: () => void;
  appearance: AppearanceSettings;
  backgroundStyle: React.CSSProperties;
  onUpdateAppearance: (patch: Partial<AppearanceSettings>) => void;
  tasks: Task[];
  events: CalendarEvent[];
  selectedDate: string;
  onToggleTask: (taskId: string) => void;
  onEnterStandBy: () => void;
}

const PRESETS: { id: ScreenDisplayPresetId; label: string; desc: string }[] = [
  { id: 'daily_agenda', label: 'Hôm nay', desc: 'Tuần + Lịch trình ngày' },
  { id: 'priority_matrix', label: 'Ma trận 2×2', desc: 'Sắp tới + 4 ô ưu tiên' },
  { id: 'month_overview', label: 'Năm & Tháng', desc: 'Tiến độ năm + Lịch tháng' },
];

const HOME_POSITIONS: { id: HomeLayoutPositionId; label: string; desc: string }[] = [
  { id: 'top_half', label: 'Nửa trên', desc: 'Trống nửa dưới đặt icon' },
  { id: 'full_page', label: 'Toàn trang', desc: 'Trang trống không icon' },
  { id: 'bottom_half', label: 'Nửa dưới', desc: 'Đặt trên thanh Dock' },
];

// Exact iPhone XS Max logical viewport (414 x 896 @3x = 1242 x 2688 px)
const XS_W = 414;
const XS_H = 896;

export const PhoneScreenStudio: React.FC<PhoneScreenStudioProps> = ({
  isOpen,
  onClose,
  appearance,
  backgroundStyle,
  onUpdateAppearance,
  tasks,
  events,
  selectedDate,
  onToggleTask,
  onEnterStandBy,
}) => {
  const [activeTab, setActiveTab] = useState<'lock' | 'home' | 'standby' | 'pwa'>('lock');
  const [isExporting, setIsExporting] = useState<'copy' | 'save' | null>(null);
  const [exportStatus, setExportStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [showShortcutGuide, setShowShortcutGuide] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const isIOS = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /iPad|iPhone|iPod/.test(navigator.userAgent);
  }, []);

  const filteredTasks = useMemo(() => {
    if (appearance.hideCompletedOnScreen) {
      return tasks.filter((t) => !t.completed);
    }
    return tasks;
  }, [tasks, appearance.hideCompletedOnScreen]);

  if (!isOpen) return null;

  const todayKey = getTodayKey();
  const todayDate = parseDateKey(todayKey);
  const lunarToday = getLunarDate(todayKey);
  const currentTime = getCurrentTimeHHmm();

  const isLockTab = activeTab === 'lock';
  const activePreset: ScreenDisplayPresetId = isLockTab
    ? appearance.lockPreset || 'daily_agenda'
    : appearance.homePreset || 'month_overview';

  const setActivePreset = (preset: ScreenDisplayPresetId) => {
    if (isLockTab) {
      onUpdateAppearance({ lockPreset: preset, screenDisplayPreset: preset });
    } else {
      onUpdateAppearance({ homePreset: preset, screenDisplayPreset: preset });
    }
  };

  // Safe positioning on 414x896 iPhone XS Max canvas
  const lockOffsetY = Math.max(-60, Math.min(60, appearance.lockScreenOffsetY ?? 0));
  const homePos: HomeLayoutPositionId = appearance.homeLayoutPosition || 'top_half';

  const contentPositionStyle: React.CSSProperties = (() => {
    if (isLockTab) {
      // Reserve ~31% top (278px) for Notch + iOS Clock; ~12% bottom (108px) for Flashlight/Camera
      const topPx = Math.max(190, Math.min(360, Math.round(XS_H * 0.31) + lockOffsetY));
      return { top: `${topPx}px` };
    }
    if (homePos === 'top_half') {
      // Below Notch status bar (58px)
      return { top: '60px' };
    }
    if (homePos === 'full_page') {
      return { top: '76px' };
    }
    // bottom_half: sit cleanly above iOS Dock (~115px)
    return { bottom: '120px' };
  })();

  const noop = () => {};

  const renderPresetContent = (preset: ScreenDisplayPresetId) => {
    const inner = (() => {
      if (preset === 'month_overview') {
        return (
          <div className="space-y-2.5">
            <YearProgress />
            <MonthCalendar
              year={todayDate.getFullYear()}
              monthIndex={todayDate.getMonth()}
              onChangeMonth={noop}
              events={events}
              tasks={filteredTasks}
              onSelectDay={noop}
              showLunar={appearance.showLunarCalendar}
              highlightLunarSpecial={appearance.highlightLunarSpecialDays}
            />
          </div>
        );
      }
      if (preset === 'priority_matrix') {
        return (
          <div className="space-y-2.5">
            <UpcomingCard
              tasks={filteredTasks}
              events={events}
              selectedDate={selectedDate}
              showLunar={appearance.showLunarCalendar}
              highlightLunarSpecial={appearance.highlightLunarSpecialDays}
              onJumpToDate={noop}
              onToggleTask={noop}
              onEditTask={noop}
            />
            <EisenhowerMatrix
              tasks={filteredTasks}
              onToggleTask={noop}
              onEditTask={noop}
              onOpenQuadrant={noop}
            />
          </div>
        );
      }
      return (
        <div className="space-y-2.5">
          <WeekStrip
            selectedDate={selectedDate}
            onSelectDate={noop}
            events={events}
            tasks={filteredTasks}
            mode="agenda"
            showLunar={appearance.showLunarCalendar}
            highlightLunarSpecial={appearance.highlightLunarSpecialDays}
          />
          <DailyAgenda
            selectedDate={selectedDate}
            events={events}
            tasks={filteredTasks}
            showLunar={appearance.showLunarCalendar}
            onToggleTask={onToggleTask}
            onEditTask={noop}
            onEditEvent={noop}
            onDeleteTask={noop}
            onDeleteEvent={noop}
            onDeleteMany={noop}
            onQuickAddForDate={noop}
            readOnlyMode
          />
        </div>
      );
    })();

    return (
      <div>
        {inner}
        {appearance.showLastUpdatedOnScreen && (
          <div className="text-right text-[0.64rem] text-white/65 tabular-nums mt-1.5 pr-1 text-legible">
            Cập nhật {currentTime}
          </div>
        )}
      </div>
    );
  };

  const waitFontsReady = async () => {
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await document.fonts.ready;
    }
  };

  // Primary Button 1: Copy PNG (1242 x 2688 px) directly to Clipboard for iPhone Shortcuts
  const handleCopyPngForShortcuts = async () => {
    if (!exportRef.current) return;
    setIsExporting('copy');
    setExportStatus(null);
    try {
      await waitFontsReady();
      const blob = await toBlob(exportRef.current, {
        pixelRatio: 3,
        cacheBust: true,
        width: XS_W,
        height: XS_H,
      });
      if (!blob) throw new Error('Không thể tạo ảnh PNG');

      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof ClipboardItem !== 'undefined'
      ) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setExportStatus({
          ok: true,
          text: 'Đã sao chép ảnh 1242×2688 vào Bộ nhớ tạm! Bấm Phím tắt iPhone để đổi hình nền ngay.',
        });
      } else {
        setExportStatus({
          ok: false,
          text: 'Trình duyệt không hỗ trợ sao chép ảnh. Hãy bấm "Lưu ảnh về máy / Chia sẻ" bên cạnh.',
        });
      }
    } catch {
      setExportStatus({
        ok: false,
        text: 'Safari yêu cầu thao tác trực tiếp để sao chép ảnh — hãy thử bấm lại hoặc dùng nút Lưu ảnh.',
      });
    } finally {
      setIsExporting(null);
    }
  };

  // Primary Button 2: Save / Share PNG (1242 x 2688 px)
  const handleSaveOrSharePng = async () => {
    if (!exportRef.current) return;
    setIsExporting('save');
    setExportStatus(null);
    try {
      await waitFontsReady();
      const dataUrl = await toPng(exportRef.current, {
        pixelRatio: 3,
        cacheBust: true,
        width: XS_W,
        height: XS_H,
      });
      const fileName = `lich-${isLockTab ? 'man-hinh-khoa' : 'man-hinh-chinh'}-xsmax-${todayKey}.png`;

      if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
        try {
          const res = await fetch(dataUrl);
          const blob = await res.blob();
          const file = new File([blob], fileName, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: 'Hình nền Lịch iPhone XS Max',
            });
            setExportStatus({ ok: true, text: 'Đã mở hộp thoại lưu ảnh 1242×2688!' });
            setIsExporting(null);
            return;
          }
        } catch {
          // Fallback to download
        }
      }

      const link = document.createElement('a');
      link.download = fileName;
      link.href = dataUrl;
      link.click();
      setExportStatus({ ok: true, text: 'Đã tải ảnh PNG siêu nét (1242 × 2688 px) về máy!' });
    } catch {
      setExportStatus({ ok: false, text: 'Không thể xuất ảnh lúc này. Hãy thử lại.' });
    } finally {
      setIsExporting(null);
    }
  };

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  const renderSimulatedAppIcons = (rows: number) => (
    <div className="grid grid-cols-4 gap-5 px-7 opacity-40">
      {Array.from({ length: rows * 4 }).map((_, idx) => (
        <div key={idx} className="flex flex-col items-center gap-1.5">
          <div className="w-[58px] h-[58px] rounded-[14px] bg-white/15 border border-white/20" />
          <div className="w-9 h-1.5 rounded-full bg-white/20" />
        </div>
      ))}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-[4px]" onClick={onClose} />

      <div className="relative z-10 w-full max-w-[414px] glass-sheet safe-bottom-sheet rounded-t-[26px] max-h-[90vh] flex flex-col animate-sheet-up">
        {/* Header */}
        <div className="px-4 pt-2.5 pb-3 border-b border-white/10 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-400/35 flex items-center justify-center text-indigo-300">
                <Smartphone className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-[0.95rem] font-semibold text-[#F5F5F7] leading-tight">
                  Hiển thị Màn hình iPhone XS Max
                </h3>
                <p className="text-[0.7rem] text-[#A1A1AA] tabular-nums">
                  Xuất PNG 1242 × 2688 px (@3x) · Phím tắt 1 chạm
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 4 Mode Tabs: Lock Screen | Home Screen | StandBy | PWA */}
          <div className="grid grid-cols-4 gap-1 mt-3 p-1 rounded-xl bg-white/6 border border-white/8">
            <button
              type="button"
              onClick={() => {
                setActiveTab('lock');
                setExportStatus(null);
              }}
              className={`py-1.5 px-1 rounded-lg text-[0.7rem] font-medium flex items-center justify-center gap-1 transition ${
                activeTab === 'lock'
                  ? 'bg-blue-500/28 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>MH Khóa</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setExportStatus(null);
              }}
              className={`py-1.5 px-1 rounded-lg text-[0.7rem] font-medium flex items-center justify-center gap-1 transition ${
                activeTab === 'home'
                  ? 'bg-blue-500/28 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Home className="w-3 h-3" />
              <span>MH Chính</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('standby')}
              className={`py-1.5 px-1 rounded-lg text-[0.7rem] font-medium transition ${
                activeTab === 'standby'
                  ? 'bg-white/18 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              StandBy
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pwa')}
              className={`py-1.5 px-1 rounded-lg text-[0.7rem] font-medium transition ${
                activeTab === 'pwa'
                  ? 'bg-white/18 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Ghim App
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-4 py-3.5 space-y-3.5 no-scrollbar">
          {(activeTab === 'lock' || activeTab === 'home') && (
            <>
              {/* 3 Content Presets (saved independently for Lock vs Home) */}
              <div className="space-y-1.5">
                <span className="text-[0.72rem] text-[#A1A1AA] block">
                  Nội dung trên {isLockTab ? 'Màn hình khóa' : 'Màn hình chính'}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {PRESETS.map((p) => {
                    const selected = activePreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setActivePreset(p.id)}
                        className={`p-2 rounded-xl border text-left transition ${
                          selected
                            ? 'bg-blue-500/22 border-blue-400/50 text-white'
                            : 'bg-white/5 border-white/10 text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        <div className="text-[0.73rem] font-semibold leading-tight">{p.label}</div>
                        <div className="text-[0.61rem] opacity-80 mt-0.5 leading-tight">{p.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Home Screen Position Selector (only on Home tab) */}
              {activeTab === 'home' && (
                <div className="space-y-1.5">
                  <span className="text-[0.72rem] text-[#A1A1AA] block">
                    Vị trí đặt bảng lịch (tránh đè icon ứng dụng)
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {HOME_POSITIONS.map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => onUpdateAppearance({ homeLayoutPosition: pos.id })}
                        className={`p-2 rounded-xl border text-left transition ${
                          homePos === pos.id
                            ? 'bg-indigo-500/24 border-indigo-400/50 text-white'
                            : 'bg-white/5 border-white/10 text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        <div className="text-[0.72rem] font-semibold leading-tight">{pos.label}</div>
                        <div className="text-[0.6rem] opacity-80 mt-0.5 leading-tight">{pos.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Live iPhone XS Max 19.5:9 Preview Frame */}
              <div className="flex justify-center py-0.5">
                <div
                  className="relative rounded-[32px] border-[3px] border-white/25 overflow-hidden shadow-2xl bg-[#05070D]"
                  style={{
                    width: '206px',
                    height: `${Math.round((206 * XS_H) / XS_W)}px`,
                  }}
                >
                  <div
                    className="origin-top-left pointer-events-none"
                    style={{
                      width: `${XS_W}px`,
                      height: `${XS_H}px`,
                      transform: `scale(${206 / XS_W})`,
                    }}
                  >
                    <div className="relative w-full h-full overflow-hidden">
                      <div
                        className="absolute inset-0 scale-105"
                        style={{
                          ...backgroundStyle,
                          filter: `blur(${appearance.bgBlur}px)`,
                        }}
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundColor: '#05070D',
                          opacity: appearance.bgDimOpacity,
                        }}
                      />

                      {/* Simulated iPhone XS Max Notch */}
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 w-[184px] h-[30px] rounded-b-[20px] bg-black flex items-center justify-center gap-2.5">
                        <span className="w-12 h-1.5 rounded-full bg-white/15" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#152038] border border-white/10" />
                      </div>

                      {/* Lock Screen overlays (preview only) */}
                      {isLockTab && (
                        <>
                          <div className="relative z-10 pt-[76px] text-center select-none opacity-90">
                            <div className="text-[0.9rem] font-medium text-[#F5F5F7]/90 capitalize">
                              {formatFullViDate(todayKey)}
                              {appearance.showLunarCalendar && ` · ${lunarToday.shortLabel} ÂL`}
                            </div>
                            <div className="text-[4.6rem] font-bold tracking-tight text-white leading-none tabular-nums mt-1 drop-shadow">
                              {currentTime}
                            </div>
                          </div>

                          <div className="absolute bottom-11 left-11 right-11 z-10 flex items-center justify-between opacity-75">
                            <span className="w-12 h-12 rounded-full bg-black/50 border border-white/15 flex items-center justify-center text-white">
                              <Flashlight className="w-5 h-5" />
                            </span>
                            <span className="w-12 h-12 rounded-full bg-black/50 border border-white/15 flex items-center justify-center text-white">
                              <Camera className="w-5 h-5" />
                            </span>
                          </div>
                        </>
                      )}

                      {/* Home Screen overlays (simulated app icon grid + Dock) */}
                      {!isLockTab && (
                        <>
                          {homePos === 'top_half' && (
                            <div className="absolute bottom-[134px] left-0 right-0 z-0">
                              {renderSimulatedAppIcons(3)}
                            </div>
                          )}
                          {homePos === 'bottom_half' && (
                            <div className="absolute top-[74px] left-0 right-0 z-0">
                              {renderSimulatedAppIcons(3)}
                            </div>
                          )}
                          {/* Simulated iOS Dock (~105px height at bottom) */}
                          <div className="absolute bottom-6 left-4 right-4 z-10 h-[86px] rounded-[28px] bg-white/15 border border-white/20 flex items-center justify-around px-4 opacity-75">
                            {[0, 1, 2, 3].map((k) => (
                              <span key={k} className="w-[56px] h-[56px] rounded-[14px] bg-white/20" />
                            ))}
                          </div>
                        </>
                      )}

                      {/* Calendar Content inside Safe Area */}
                      <div className="absolute left-0 right-0 px-3.5 z-10" style={contentPositionStyle}>
                        <div className="origin-top scale-[0.87]">{renderPresetContent(activePreset)}</div>
                      </div>

                      {/* Simulated Home Indicator */}
                      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 w-[144px] h-[5px] rounded-full bg-white/75" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Hidden Full-Res Export Canvas (414x896 @3x = 1242x2688 px, NO simulated OS chrome) */}
              <div className="fixed -left-[9999px] top-0 pointer-events-none" aria-hidden="true">
                <div
                  ref={exportRef}
                  className="relative overflow-hidden bg-[#05070D]"
                  style={{
                    width: `${XS_W}px`,
                    height: `${XS_H}px`,
                    fontFamily: 'var(--app-font)',
                  }}
                >
                  <div
                    className="absolute inset-0 scale-105"
                    style={{
                      ...backgroundStyle,
                      filter: `blur(${appearance.bgBlur}px)`,
                    }}
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      backgroundColor: '#05070D',
                      opacity: Math.max(appearance.bgDimOpacity, 0.22),
                    }}
                  />
                  <div className="absolute left-0 right-0 px-3.5 z-10" style={contentPositionStyle}>
                    <div className="origin-top scale-[0.89]">{renderPresetContent(activePreset)}</div>
                  </div>
                </div>
              </div>

              {/* Controls: Lock Offset Y + Display Toggles */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2.5">
                {isLockTab && (
                  <div className="space-y-1 pb-2 border-b border-white/8">
                    <div className="flex justify-between text-[0.74rem]">
                      <span className="text-[#A1A1AA]">Căn cao / thấp tránh đồng hồ</span>
                      <span className="text-[#F5F5F7] font-medium tabular-nums">
                        {lockOffsetY > 0 ? `+${lockOffsetY}px` : `${lockOffsetY}px`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      step={4}
                      value={lockOffsetY}
                      onChange={(e) =>
                        onUpdateAppearance({ lockScreenOffsetY: Number(e.target.value) })
                      }
                      className="glass-slider"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between text-[0.76rem]">
                  <span className="text-[#F5F5F7]">Chỉ hiện việc chưa xong</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAppearance({
                        hideCompletedOnScreen: !appearance.hideCompletedOnScreen,
                      })
                    }
                    className={`w-10 h-5.5 rounded-full p-0.5 transition ${
                      appearance.hideCompletedOnScreen ? 'bg-blue-500' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                        appearance.hideCompletedOnScreen ? 'translate-x-4.5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between text-[0.76rem]">
                  <span className="text-[#F5F5F7]">Hiện giờ cập nhật cuối ({currentTime})</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAppearance({
                        showLastUpdatedOnScreen: !appearance.showLastUpdatedOnScreen,
                      })
                    }
                    className={`w-10 h-5.5 rounded-full p-0.5 transition ${
                      appearance.showLastUpdatedOnScreen ? 'bg-blue-500' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                        appearance.showLastUpdatedOnScreen ? 'translate-x-4.5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* 2 Primary Export Actions */}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isExporting !== null}
                  onClick={handleCopyPngForShortcuts}
                  className="w-full min-h-[46px] py-2.5 px-4 rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-400 hover:to-indigo-400 text-white text-[0.84rem] font-semibold shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  <Copy className="w-4 h-4 shrink-0" />
                  <span>
                    {isExporting === 'copy'
                      ? 'Đang tạo ảnh 1242×2688...'
                      : 'Sao chép ảnh cho Phím tắt iPhone'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isExporting !== null}
                  onClick={handleSaveOrSharePng}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/15 text-[#F5F5F7] text-[0.82rem] font-medium flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>
                    {isExporting === 'save'
                      ? 'Đang xuất file PNG...'
                      : 'Lưu ảnh về máy / Chia sẻ (1242×2688)'}
                  </span>
                </button>
              </div>

              {exportStatus && (
                <div
                  className={`rounded-xl px-3 py-2 text-[0.74rem] flex items-start gap-2 border ${
                    exportStatus.ok
                      ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                      : 'bg-amber-500/15 border-amber-400/30 text-amber-200'
                  }`}
                >
                  <Check className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{exportStatus.text}</span>
                </div>
              )}

              {/* Collapsible 1-Tap iPhone Shortcuts Guide */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowShortcutGuide((v) => !v)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-[0.76rem] font-medium text-[#F5F5F7] hover:bg-white/5 transition"
                >
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Hướng dẫn cài Phím tắt iPhone 1 chạm (không rác Thư viện ảnh)</span>
                  </span>
                  {showShortcutGuide ? (
                    <ChevronUp className="w-4 h-4 text-[#A1A1AA] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] shrink-0" />
                  )}
                </button>
                {showShortcutGuide && (
                  <div className="px-3.5 pb-3 pt-1 text-[0.73rem] text-[#A1A1AA] space-y-1.5 border-t border-white/8">
                    <p>
                      1. Mở ứng dụng <strong className="text-[#F5F5F7]">Phím tắt (Shortcuts)</strong> trên iPhone XS Max → bấm <strong className="text-[#F5F5F7]">+</strong> tạo phím tắt mới tên <em>“Đổi lịch màn hình”</em>.
                    </p>
                    <p>
                      2. Thêm tác vụ 1: <strong className="text-[#F5F5F7]">Lấy bảng nhớ tạm (Get Clipboard)</strong>.
                    </p>
                    <p>
                      3. Thêm tác vụ 2: <strong className="text-[#F5F5F7]">Đặt hình nền (Set Wallpaper Photo)</strong> → chọn <em>Màn hình khóa</em> (hoặc <em>Màn hình chính</em>), tắt <em>Hiện bản xem trước</em>.
                    </p>
                    <p className="text-blue-200/90">
                      → Từ giờ chỉ cần bấm <strong>Sao chép ảnh</strong> ở trên rồi chạm phím tắt là màn hình tự cập nhật ngay!
                    </p>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'standby' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-10 h-10 rounded-2xl bg-amber-500/18 border border-amber-400/30 flex items-center justify-center text-amber-300">
                    <Sun className="w-5 h-5" />
                  </span>
                  <div>
                    <h4 className="text-[0.92rem] font-semibold text-[#F5F5F7]">
                      Chế độ Màn hình chờ (StandBy Live)
                    </h4>
                    <p className="text-[0.74rem] text-[#A1A1AA]">
                      Biến iPhone trên bàn làm việc thành bảng lịch điện tử trực tiếp
                    </p>
                  </div>
                </div>
                <ul className="text-[0.76rem] text-[#E4E4E7]/85 space-y-1.5 pl-1 pt-1">
                  <li>• Ẩn toàn bộ thanh điều hướng, hiện đồng hồ số lớn chuẩn iOS + ngày dương & lịch âm.</li>
                  <li>• Chạm trực tiếp nút ○ để tick hoàn thành công việc ngay trên màn hình chờ.</li>
                  <li>• Hỗ trợ nút <strong>Giữ sáng màn hình</strong> (Wake Lock), chạm đúp để thoát.</li>
                </ul>
              </div>

              <div className="space-y-1.5">
                <span className="text-[0.74rem] text-[#A1A1AA] block">Mẫu lịch trong StandBy</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onUpdateAppearance({ screenDisplayPreset: p.id })}
                      className={`p-2 rounded-xl border text-left transition ${
                        appearance.screenDisplayPreset === p.id
                          ? 'bg-blue-500/20 border-blue-400/50 text-white'
                          : 'bg-white/5 border-white/10 text-[#A1A1AA]'
                      }`}
                    >
                      <div className="text-[0.74rem] font-semibold">{p.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEnterStandBy();
                }}
                className="w-full min-h-[46px] py-3 px-4 rounded-2xl bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 text-white text-[0.86rem] font-semibold shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 transition"
              >
                <Maximize2 className="w-4 h-4" />
                <span>Mở chế độ Màn hình chờ trực tiếp</span>
              </button>
            </div>
          )}

          {activeTab === 'pwa' && (
            <div className="space-y-3.5">
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-blue-300" />
                  <h4 className="text-[0.9rem] font-semibold text-[#F5F5F7]">
                    Ghim App ra Màn hình chính (PWA)
                  </h4>
                </div>
                <p className="text-[0.76rem] text-[#A1A1AA] leading-relaxed">
                  Mở ứng dụng toàn màn hình tràn viền tai thỏ trên iPhone XS Max không thanh địa chỉ Safari.
                </p>

                {deferredPrompt && (
                  <button
                    type="button"
                    onClick={handleInstallPwa}
                    className="w-full py-2.5 px-4 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-[0.84rem] font-semibold transition"
                  >
                    Cài đặt ứng dụng ngay
                  </button>
                )}

                <div className="space-y-2 pt-1 text-[0.76rem] text-[#E4E4E7]">
                  <div
                    className={`rounded-xl p-3 border ${
                      isIOS ? 'bg-blue-500/15 border-blue-400/40' : 'bg-white/4 border-white/10'
                    }`}
                  >
                    <div className="font-semibold text-[#F5F5F7] mb-1">
                      Trên iPhone (Safari) {isIOS ? '· Thiết bị của bạn' : ''}
                    </div>
                    <p className="text-[#A1A1AA]">
                      1. Bấm <strong className="text-white">Chia sẻ (↑)</strong> ở cạnh dưới Safari.
                      <br />
                      2. Chọn <strong className="text-white">Thêm vào MH chính (Add to Home Screen)</strong>.
                      <br />
                      3. Bấm <strong className="text-white">Thêm</strong> ở góc trên bên phải.
                    </p>
                  </div>

                  <div
                    className={`rounded-xl p-3 border ${
                      !isIOS ? 'bg-blue-500/15 border-blue-400/40' : 'bg-white/4 border-white/10'
                    }`}
                  >
                    <div className="font-semibold text-[#F5F5F7] mb-1">Trên Android (Chrome)</div>
                    <p className="text-[#A1A1AA]">
                      1. Bấm menu <strong className="text-white">⋮</strong> ở góc trên bên phải.
                      <br />
                      2. Chọn <strong className="text-white">Cài đặt ứng dụng / Thêm vào màn hình chính</strong>.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/** Fullscreen Live StandBy Overlay */
interface LiveStandByOverlayProps {
  isOpen: boolean;
  onExit: () => void;
  appearance: AppearanceSettings;
  backgroundStyle: React.CSSProperties;
  tasks: Task[];
  events: CalendarEvent[];
  selectedDate: string;
  onToggleTask: (taskId: string) => void;
}

export const LiveStandByOverlay: React.FC<LiveStandByOverlayProps> = ({
  isOpen,
  onExit,
  appearance,
  backgroundStyle,
  tasks,
  events,
  selectedDate,
  onToggleTask,
}) => {
  const [clock, setClock] = useState(getCurrentTimeHHmm());
  const [wakeLocked, setWakeLocked] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const t = window.setInterval(() => setClock(getCurrentTimeHHmm()), 10000);
    setClock(getCurrentTimeHHmm());
    return () => {
      window.clearInterval(t);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
        setWakeLocked(false);
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const todayKey = getTodayKey();
  const todayDate = parseDateKey(todayKey);
  const lunar = getLunarDate(todayKey);
  const noop = () => {};
  const displayTasks = appearance.hideCompletedOnScreen
    ? tasks.filter((t) => !t.completed)
    : tasks;

  const toggleWakeLock = async () => {
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock) return;
    if (wakeLocked && wakeLockRef.current) {
      await wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
      setWakeLocked(false);
    } else {
      try {
        wakeLockRef.current = await nav.wakeLock.request('screen');
        setWakeLocked(true);
      } catch {
        setWakeLocked(false);
      }
    }
  };

  return (
    <div
      onDoubleClick={onExit}
      className="fixed inset-0 z-[60] flex flex-col items-center overflow-y-auto no-scrollbar"
    >
      <div
        className="fixed inset-0 z-0 scale-105"
        style={{
          ...backgroundStyle,
          filter: `blur(var(--bg-blur))`,
        }}
      />
      <div
        className="fixed inset-0 z-0"
        style={{
          backgroundColor: '#05070D',
          opacity: 'var(--bg-dim)' as unknown as number,
        }}
      />

      <div className="relative z-10 w-full max-w-[414px] flex items-center justify-between px-4 safe-top">
        <button
          type="button"
          onClick={toggleWakeLock}
          className={`px-3 py-1.5 rounded-full text-[0.72rem] font-medium border flex items-center gap-1.5 transition ${
            wakeLocked
              ? 'bg-amber-500/25 border-amber-400/50 text-amber-200'
              : 'bg-black/35 border-white/15 text-[#A1A1AA] hover:text-white'
          }`}
        >
          <Sun className="w-3.5 h-3.5" />
          <span>{wakeLocked ? 'Đang giữ sáng' : 'Giữ sáng màn hình'}</span>
        </button>

        <button
          type="button"
          onClick={onExit}
          className="px-3 py-1.5 rounded-full bg-black/35 hover:bg-black/55 border border-white/15 text-[0.72rem] text-[#F5F5F7] flex items-center gap-1 transition"
        >
          <X className="w-3.5 h-3.5" />
          <span>Thoát</span>
        </button>
      </div>

      <div className="relative z-10 text-center pt-5 pb-4 px-4 select-none">
        <div className="text-[0.88rem] font-medium text-[#F5F5F7]/90 text-legible capitalize">
          {formatFullViDate(todayKey)}
        </div>
        {appearance.showLunarCalendar && (
          <div className="text-[0.76rem] text-amber-200/90 text-legible flex items-center justify-center gap-1 mt-0.5 tabular-nums">
            <Moon className="w-3.5 h-3.5" />
            <span>
              ÂL: {lunar.lunarDay} tháng {lunar.lunarMonth}
              {lunar.isLeapMonth ? ' nhuận' : ''} · Năm {lunar.canChiYear}
            </span>
          </div>
        )}
        <div className="text-[4.6rem] font-bold tracking-tight text-[#F5F5F7] leading-none tabular-nums mt-1 drop-shadow-lg">
          {clock}
        </div>
      </div>

      <div className="relative z-10 w-full max-w-[414px] px-4 safe-bottom-sheet pb-10 space-y-3">
        {appearance.screenDisplayPreset === 'month_overview' && (
          <>
            <YearProgress />
            <MonthCalendar
              year={todayDate.getFullYear()}
              monthIndex={todayDate.getMonth()}
              onChangeMonth={noop}
              events={events}
              tasks={displayTasks}
              onSelectDay={noop}
              showLunar={appearance.showLunarCalendar}
              highlightLunarSpecial={appearance.highlightLunarSpecialDays}
            />
          </>
        )}
        {appearance.screenDisplayPreset === 'priority_matrix' && (
          <>
            <UpcomingCard
              tasks={displayTasks}
              events={events}
              selectedDate={selectedDate}
              showLunar={appearance.showLunarCalendar}
              highlightLunarSpecial={appearance.highlightLunarSpecialDays}
              onJumpToDate={noop}
              onToggleTask={onToggleTask}
              onEditTask={noop}
            />
            <EisenhowerMatrix
              tasks={displayTasks}
              onToggleTask={onToggleTask}
              onEditTask={noop}
              onOpenQuadrant={noop}
            />
          </>
        )}
        {appearance.screenDisplayPreset === 'daily_agenda' && (
          <DailyAgenda
            selectedDate={selectedDate}
            events={events}
            tasks={displayTasks}
            showLunar={appearance.showLunarCalendar}
            onToggleTask={onToggleTask}
            onEditTask={noop}
            onEditEvent={noop}
            onDeleteTask={noop}
            onDeleteEvent={noop}
            onDeleteMany={noop}
            onQuickAddForDate={noop}
            readOnlyMode
          />
        )}
        <p className="text-center text-[0.68rem] text-[#A1A1AA]/75 pt-2">
          Chạm 2 lần vào màn hình hoặc bấm Thoát ở góc trên để quay lại ứng dụng
        </p>
      </div>
    </div>
  );
};
