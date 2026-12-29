import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  Camera,
  Check,
  Download,
  Flashlight,
  Maximize2,
  Moon,
  Share2,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import {
  AppearanceSettings,
  CalendarEvent,
  ScreenDisplayPresetId,
  ScreenProfileId,
  ScreenTargetModeId,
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
  { id: 'month_overview', label: 'Năm & Tháng', desc: 'Tiến độ năm + Lịch tháng' },
  { id: 'priority_matrix', label: 'Ưu tiên 2×2', desc: 'Sắp tới + Ma trận' },
  { id: 'daily_agenda', label: 'Hôm nay', desc: 'Tuần + Lịch trình ngày' },
];

const PROFILES: { id: ScreenProfileId; label: string; w: number; h: number; pixelRatio: number; resText: string }[] = [
  { id: 'iphone_xs_max', label: 'XS Max', w: 414, h: 896, pixelRatio: 3, resText: '1242 × 2688 px' },
  { id: 'auto', label: 'Tự động', w: 414, h: 896, pixelRatio: 3, resText: 'Tự động @3x' },
  { id: 'android_tall', label: 'Android 20:9', w: 412, h: 915, pixelRatio: 3, resText: '1236 × 2745 px' },
  { id: 'compact', label: 'Gọn 16:9', w: 414, h: 736, pixelRatio: 3, resText: '1242 × 2208 px' },
];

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
  const [activeTab, setActiveTab] = useState<'wallpaper' | 'standby' | 'pwa'>('wallpaper');
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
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

  if (!isOpen) return null;

  const todayKey = getTodayKey();
  const todayDate = parseDateKey(todayKey);
  const lunarToday = getLunarDate(todayKey);
  const currentTime = getCurrentTimeHHmm();

  const profileObj = (() => {
    if (appearance.screenProfile === 'auto' && typeof window !== 'undefined') {
      const ratio = window.innerHeight / Math.max(window.innerWidth, 1);
      const clampedH = Math.round(414 * Math.min(2.3, Math.max(1.6, ratio)));
      return {
        w: 414,
        h: clampedH,
        pixelRatio: 3,
        resText: `${414 * 3} × ${clampedH * 3} px`,
      };
    }
    const found = PROFILES.find((p) => p.id === appearance.screenProfile) || PROFILES[0];
    return found;
  })();

  // Safe top position for iPhone XS Max:
  // Lock Screen reserves ~31% top (~278px on 896px = ~834px on 2688px) for Notch + iOS Clock
  // Home Screen reserves ~12% top (~108px on 896px)
  const baseTopPx =
    appearance.screenTargetMode === 'lock_screen'
      ? Math.round(profileObj.h * 0.31)
      : Math.round(profileObj.h * 0.12);
  const offsetY = appearance.lockScreenOffsetY ?? 0;
  const computedTopPx = Math.max(48, Math.min(Math.round(profileObj.h * 0.48), baseTopPx + offsetY));
  const noop = () => {};

  const renderPresetContent = () => {
    if (appearance.screenDisplayPreset === 'month_overview') {
      return (
        <div className="space-y-2.5">
          <YearProgress />
          <MonthCalendar
            year={todayDate.getFullYear()}
            monthIndex={todayDate.getMonth()}
            onChangeMonth={noop}
            events={events}
            tasks={tasks}
            onSelectDay={noop}
            showLunar={appearance.showLunarCalendar}
            highlightLunarSpecial={appearance.highlightLunarSpecialDays}
          />
        </div>
      );
    }
    if (appearance.screenDisplayPreset === 'priority_matrix') {
      return (
        <div className="space-y-2.5">
          <UpcomingCard
            tasks={tasks}
            events={events}
            selectedDate={selectedDate}
            showLunar={appearance.showLunarCalendar}
            highlightLunarSpecial={appearance.highlightLunarSpecialDays}
            onJumpToDate={noop}
            onToggleTask={noop}
            onEditTask={noop}
          />
          <WeekStrip
            selectedDate={selectedDate}
            onSelectDate={noop}
            events={events}
            tasks={tasks}
            mode="expanded"
            showLunar={appearance.showLunarCalendar}
            highlightLunarSpecial={appearance.highlightLunarSpecialDays}
          />
          <EisenhowerMatrix
            tasks={tasks}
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
  };

  const handleExportPng = async () => {
    if (!exportRef.current) return;
    setIsExporting(true);
    setExportStatus(null);
    try {
      const dataUrl = await toPng(exportRef.current, {
        pixelRatio: profileObj.pixelRatio,
        cacheBust: true,
        width: profileObj.w,
        height: profileObj.h,
      });

      const fileName = `lich-iphone-xs-max-${todayKey}.png`;

      // Try native share on mobile (allows direct "Save Image" to iOS Photos / Android Gallery)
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
            setExportStatus(`Đã mở hộp thoại lưu ảnh (${profileObj.resText})!`);
            setIsExporting(false);
            return;
          }
        } catch {
          // Fall back to direct download if user cancelled or share failed
        }
      }

      const link = document.createElement('a');
      link.download = fileName;
      link.href = dataUrl;
      link.click();
      setExportStatus(`Đã tải ảnh PNG siêu nét (${profileObj.resText}) về máy!`);
    } catch {
      setExportStatus('Không thể xuất ảnh lúc này. Hãy thử lại nhé.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-[4px]" onClick={onClose} />

      <div className="relative z-10 w-full max-w-[414px] glass-sheet safe-bottom-sheet rounded-t-[26px] max-h-[88vh] flex flex-col animate-sheet-up">
        {/* Header */}
        <div className="px-4 pt-2.5 pb-3 border-b border-white/10 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-400/35 flex items-center justify-center text-indigo-300">
                <Smartphone className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-[0.96rem] font-semibold text-[#F5F5F7] leading-tight">
                  Màn hình iPhone XS Max
                </h3>
                <p className="text-[0.72rem] text-[#A1A1AA] tabular-nums">
                  Chuẩn {profileObj.resText} · StandBy · PWA
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3 Mode Tabs */}
          <div className="grid grid-cols-3 gap-1.5 mt-3 p-1 rounded-xl bg-white/6 border border-white/8">
            <button
              type="button"
              onClick={() => setActiveTab('wallpaper')}
              className={`py-1.5 rounded-lg text-[0.74rem] font-medium transition ${
                activeTab === 'wallpaper'
                  ? 'bg-white/18 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Ảnh màn hình
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('standby')}
              className={`py-1.5 rounded-lg text-[0.74rem] font-medium transition ${
                activeTab === 'standby'
                  ? 'bg-white/18 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Màn hình chờ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pwa')}
              className={`py-1.5 rounded-lg text-[0.74rem] font-medium transition ${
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
        <div className="overflow-y-auto px-4 py-4 space-y-4 no-scrollbar">
          {activeTab === 'wallpaper' && (
            <>
              {/* 3 Preset Choices */}
              <div className="grid grid-cols-3 gap-1.5">
                {PRESETS.map((p) => {
                  const selected = appearance.screenDisplayPreset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onUpdateAppearance({ screenDisplayPreset: p.id })}
                      className={`p-2 rounded-xl border text-left transition ${
                        selected
                          ? 'bg-blue-500/20 border-blue-400/50 text-white'
                          : 'bg-white/5 border-white/10 text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      <div className="text-[0.74rem] font-semibold leading-tight">{p.label}</div>
                      <div className="text-[0.62rem] opacity-80 mt-0.5 leading-tight">{p.desc}</div>
                    </button>
                  );
                })}
              </div>

              {/* Target Mode: Lock Screen vs Home Screen */}
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'lock_screen', label: 'Màn hình khóa (chừa đồng hồ)' },
                    { id: 'home_screen', label: 'Màn hình chính' },
                  ] as { id: ScreenTargetModeId; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateAppearance({ screenTargetMode: m.id })}
                    className={`py-2 px-2.5 rounded-xl border text-[0.74rem] font-medium transition ${
                      appearance.screenTargetMode === m.id
                        ? 'bg-indigo-500/22 border-indigo-400/50 text-white'
                        : 'bg-white/5 border-white/10 text-[#A1A1AA]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Live iPhone XS Max Mockup Preview (with Notch, Clock, Flashlight/Camera & Home Bar) */}
              <div className="flex justify-center py-1">
                <div
                  className="relative rounded-[32px] border-[3px] border-white/25 overflow-hidden shadow-2xl bg-[#05070D]"
                  style={{
                    width: '216px',
                    height: `${Math.round((216 * profileObj.h) / profileObj.w)}px`,
                  }}
                >
                  {/* Scaled visual preview */}
                  <div
                    className="origin-top-left pointer-events-none"
                    style={{
                      width: `${profileObj.w}px`,
                      height: `${profileObj.h}px`,
                      transform: `scale(${216 / profileObj.w})`,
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

                      {/* Simulated iOS Lock Screen Clock (preview only, NOT in exported PNG) */}
                      {appearance.screenTargetMode === 'lock_screen' && (
                        <div className="relative z-10 pt-[76px] text-center select-none opacity-90">
                          <div className="text-[0.9rem] font-medium text-[#F5F5F7]/90 capitalize">
                            {formatFullViDate(todayKey)}
                            {appearance.showLunarCalendar && ` · ${lunarToday.shortLabel} ÂL`}
                          </div>
                          <div className="text-[4.6rem] font-bold tracking-tight text-white leading-none tabular-nums mt-1 drop-shadow">
                            {currentTime}
                          </div>
                        </div>
                      )}

                      {/* Calendar Content positioned in Safe Area */}
                      <div
                        className="absolute left-0 right-0 px-3.5 z-10"
                        style={{ top: `${computedTopPx}px` }}
                      >
                        <div className="origin-top scale-[0.88]">{renderPresetContent()}</div>
                      </div>

                      {/* Simulated Lock Screen Flashlight & Camera */}
                      {appearance.screenTargetMode === 'lock_screen' && (
                        <div className="absolute bottom-11 left-11 right-11 z-10 flex items-center justify-between opacity-75">
                          <span className="w-12 h-12 rounded-full bg-black/50 border border-white/15 flex items-center justify-center text-white">
                            <Flashlight className="w-5 h-5" />
                          </span>
                          <span className="w-12 h-12 rounded-full bg-black/50 border border-white/15 flex items-center justify-center text-white">
                            <Camera className="w-5 h-5" />
                          </span>
                        </div>
                      )}

                      {/* Simulated iPhone XS Max Home Indicator (34px safe bottom) */}
                      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 w-[144px] h-[5px] rounded-full bg-white/75" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Hidden full-res export node (414x896 @3x = 1242x2688px, NO simulated notch/clock/buttons) */}
              <div className="fixed -left-[9999px] top-0 pointer-events-none" aria-hidden="true">
                <div
                  ref={exportRef}
                  className="relative overflow-hidden"
                  style={{
                    width: `${profileObj.w}px`,
                    height: `${profileObj.h}px`,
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
                      opacity: appearance.bgDimOpacity,
                    }}
                  />
                  <div
                    className="absolute left-0 right-0 px-3.5 z-10"
                    style={{ top: `${computedTopPx}px` }}
                  >
                    <div className="origin-top scale-[0.9]">{renderPresetContent()}</div>
                  </div>
                </div>
              </div>

              {/* Vertical Offset Slider & Screen Profile */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-[0.74rem]">
                    <span className="text-[#A1A1AA]">Căn chỉnh cao / thấp (Safe Area)</span>
                    <span className="text-[#F5F5F7] font-medium tabular-nums">
                      {offsetY > 0 ? `+${offsetY}px` : `${offsetY}px`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-80}
                    max={80}
                    step={4}
                    value={offsetY}
                    onChange={(e) =>
                      onUpdateAppearance({ lockScreenOffsetY: Number(e.target.value) })
                    }
                    className="glass-slider"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[0.72rem]">
                    <span className="text-[#A1A1AA]">Chuẩn màn hình xuất ảnh</span>
                    <span className="text-blue-200 font-medium tabular-nums">{profileObj.resText}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {PROFILES.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onUpdateAppearance({ screenProfile: p.id })}
                        className={`py-1.5 px-1 rounded-xl border text-[0.66rem] font-medium transition ${
                          appearance.screenProfile === p.id
                            ? 'bg-blue-500/22 border-blue-400/50 text-white'
                            : 'bg-white/5 border-white/10 text-[#A1A1AA]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Export CTA + 3-step guide */}
              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportPng}
                className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-400 hover:to-indigo-400 text-white text-[0.88rem] font-semibold shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>
                  {isExporting
                    ? `Đang kết xuất ${profileObj.resText}...`
                    : `Lưu ảnh Lịch (${profileObj.resText})`}
                </span>
              </button>

              {exportStatus && (
                <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-3 py-2 text-[0.76rem] text-emerald-200 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{exportStatus}</span>
                </div>
              )}

              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 text-[0.74rem] text-[#A1A1AA] space-y-1">
                <div className="font-semibold text-[#F5F5F7]">Hướng dẫn đặt làm hình nền (3 bước):</div>
                <p>1. Bấm nút <strong className="text-[#F5F5F7]">Lưu ảnh Lịch về máy</strong> ở trên.</p>
                <p>2. Mở ứng dụng <strong className="text-[#F5F5F7]">Ảnh (Photos / Bộ sưu tập)</strong> trên điện thoại.</p>
                <p>3. Chọn <strong className="text-[#F5F5F7]">Dùng làm Hình nền</strong> → Màn hình khóa hoặc Màn hình chính.</p>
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
                      Chế độ Màn hình chờ (Live StandBy)
                    </h4>
                    <p className="text-[0.74rem] text-[#A1A1AA]">
                      Biến điện thoại trên bàn làm việc thành bảng lịch điện tử
                    </p>
                  </div>
                </div>
                <ul className="text-[0.76rem] text-[#E4E4E7]/85 space-y-1.5 pl-1 pt-1">
                  <li>• Ẩn toàn bộ thanh điều hướng, hiện đồng hồ số lớn chuẩn iOS + ngày dương & lịch âm.</li>
                  <li>• Vẫn chạm trực tiếp nút ○ để đánh dấu hoàn thành công việc ngay trên màn hình chờ.</li>
                  <li>• Tích hợp nút <strong>Giữ sáng màn hình</strong> (Wake Lock) và chạm 2 lần để thoát.</li>
                </ul>
              </div>

              <div className="space-y-1.5">
                <span className="text-[0.76rem] font-medium text-[#A1A1AA] block">
                  Chọn mẫu hiển thị trong StandBy
                </span>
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
                className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 text-white text-[0.88rem] font-semibold shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 transition"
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
                  Cài đặt để mở ứng dụng toàn màn hình không thanh địa chỉ trình duyệt, mượt như app gốc trên cả iPhone và Android.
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
                      1. Bấm biểu tượng <strong className="text-white">Chia sẻ (↑)</strong> ở cạnh dưới Safari.
                      <br />
                      2. Cuộn xuống chọn <strong className="text-white">Thêm vào MH chính (Add to Home Screen)</strong>.
                      <br />
                      3. Bấm <strong className="text-white">Thêm</strong> ở góc trên bên phải.
                    </p>
                  </div>

                  <div
                    className={`rounded-xl p-3 border ${
                      !isIOS ? 'bg-blue-500/15 border-blue-400/40' : 'bg-white/4 border-white/10'
                    }`}
                  >
                    <div className="font-semibold text-[#F5F5F7] mb-1">
                      Trên Android (Chrome)
                    </div>
                    <p className="text-[#A1A1AA]">
                      1. Bấm biểu tượng menu <strong className="text-white">⋮</strong> ở góc trên bên phải.
                      <br />
                      2. Chọn <strong className="text-white">Cài đặt ứng dụng</strong> hoặc{' '}
                      <strong className="text-white">Thêm vào màn hình chính</strong>.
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
      {/* Fullscreen Wallpaper */}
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

      {/* Minimal Top Corner Controls (Notch Safe Area) */}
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

      {/* Large iOS-style Real-time Clock */}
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

      {/* Live Interactive Calendar Body */}
      <div className="relative z-10 w-full max-w-[414px] px-4 safe-bottom-sheet pb-10 space-y-3">
        {appearance.screenDisplayPreset === 'month_overview' && (
          <>
            <YearProgress />
            <MonthCalendar
              year={todayDate.getFullYear()}
              monthIndex={todayDate.getMonth()}
              onChangeMonth={noop}
              events={events}
              tasks={tasks}
              onSelectDay={noop}
              showLunar={appearance.showLunarCalendar}
              highlightLunarSpecial={appearance.highlightLunarSpecialDays}
            />
          </>
        )}
        {appearance.screenDisplayPreset === 'priority_matrix' && (
          <>
            <UpcomingCard
              tasks={tasks}
              events={events}
              selectedDate={selectedDate}
              showLunar={appearance.showLunarCalendar}
              highlightLunarSpecial={appearance.highlightLunarSpecialDays}
              onJumpToDate={noop}
              onToggleTask={onToggleTask}
              onEditTask={noop}
            />
            <EisenhowerMatrix
              tasks={tasks}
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
            tasks={tasks}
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
