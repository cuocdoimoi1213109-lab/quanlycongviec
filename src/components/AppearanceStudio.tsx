import React, { useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  BookA,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import {
  AppearanceSettings,
  FontFamilyId,
  FontScaleId,
  FontWeightStyleId,
} from '../types';
import { WALLPAPER_PRESETS } from '../utils/wallpaperStorage';
import { testGeminiApiKey } from '../utils/aiVoiceService';

interface AppearanceStudioProps {
  isOpen: boolean;
  onClose: () => void;
  appearance: AppearanceSettings;
  customWallpaperUrls: Record<string, string>;
  onUpdate: (patch: Partial<AppearanceSettings>) => void;
  onReset: () => void;
  onUploadWallpapers: (files: FileList) => Promise<void>;
  onRemoveWallpaper: (id: string) => Promise<void>;
  hasSeedData: boolean;
  onClearSeedData: () => void;
  onRestoreSeedData: () => void;
  notifPermission: NotificationPermission | 'unsupported';
  onRequestNotif: () => void;
}

const FONT_OPTIONS: { id: FontFamilyId; name: string; desc: string; cssFamily: string }[] = [
  {
    id: 'be_vietnam',
    name: 'Be Vietnam Pro',
    desc: 'Mặc định · Tối ưu dấu tiếng Việt',
    cssFamily: "'Be Vietnam Pro', sans-serif",
  },
  {
    id: 'plus_jakarta',
    name: 'Plus Jakarta Sans',
    desc: 'Trẻ trung · Mềm mại hiện đại',
    cssFamily: "'Plus Jakarta Sans', sans-serif",
  },
  {
    id: 'inter',
    name: 'Inter',
    desc: 'Tối giản · Sắc nét ở cỡ chữ nhỏ',
    cssFamily: "'Inter', sans-serif",
  },
  {
    id: 'lexend',
    name: 'Lexend',
    desc: 'Đọc lướt nhanh · Giảm mỏi mắt',
    cssFamily: "'Lexend', sans-serif",
  },
  {
    id: 'system',
    name: 'Hệ thống (SF Pro)',
    desc: 'Đồng bộ tự nhiên iOS / macOS',
    cssFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif",
  },
];

const SCALE_OPTIONS: { id: FontScaleId; label: string; pct: string }[] = [
  { id: 'compact', label: 'Gọn gàng', pct: '92%' },
  { id: 'comfortable', label: 'Vừa mắt', pct: '100%' },
  { id: 'large', label: 'Lớn dễ đọc', pct: '110%' },
];

const WEIGHT_OPTIONS: { id: FontWeightStyleId; label: string }[] = [
  { id: 'light', label: 'Mảnh hiện đại' },
  { id: 'regular', label: 'Tiêu chuẩn' },
  { id: 'medium', label: 'Đậm rõ nét' },
];

export const AppearanceStudio: React.FC<AppearanceStudioProps> = ({
  isOpen,
  onClose,
  appearance,
  customWallpaperUrls,
  onUpdate,
  onReset,
  onUploadWallpapers,
  onRemoveWallpaper,
  hasSeedData,
  onClearSeedData,
  onRestoreSeedData,
  notifPermission,
  onRequestNotif,
}) => {
  const [activeSection, setActiveSection] = useState<'wallpaper' | 'typography' | 'data'>('wallpaper');
  const [isPeeking, setIsPeeking] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [keyTestResult, setKeyTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [glossaryWrong, setGlossaryWrong] = useState('');
  const [glossaryCorrect, setGlossaryCorrect] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleTestKey = async () => {
    setTestingKey(true);
    setKeyTestResult(null);
    const res = await testGeminiApiKey(appearance.geminiApiKey);
    setKeyTestResult(res);
    setTestingKey(false);
  };

  const handleAddGlossary = (e: React.FormEvent) => {
    e.preventDefault();
    const w = glossaryWrong.trim();
    const c = glossaryCorrect.trim();
    if (!w || !c) return;
    const entry = {
      id: `gl-${Date.now()}`,
      wrong: w,
      correct: c,
    };
    onUpdate({
      personalGlossary: [entry, ...(appearance.personalGlossary || [])],
    });
    setGlossaryWrong('');
    setGlossaryCorrect('');
  };

  const handleRemoveGlossary = (id: string) => {
    onUpdate({
      personalGlossary: (appearance.personalGlossary || []).filter((g) => g.id !== id),
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    setIsUploading(true);
    try {
      await onUploadWallpapers(e.target.files);
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center pointer-events-none">
      {/* Subtle click-away backdrop (light so user sees Live Preview behind!) */}
      <div
        onClick={onClose}
        className={`fixed inset-0 transition-opacity duration-200 pointer-events-auto ${
          isPeeking ? 'bg-black/5' : 'bg-black/30'
        }`}
      />

      <div
        className={`relative z-10 w-full max-w-[414px] glass-sheet safe-bottom-sheet rounded-t-[24px] pointer-events-auto transition-all duration-300 flex flex-col animate-sheet-up ${
          isPeeking ? 'max-h-[24vh]' : 'max-h-[70vh]'
        }`}
      >
        {/* Drag handle & Header */}
        <div className="px-4 pt-2.5 pb-3 border-b border-white/10 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
                <Palette className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[0.95rem] font-semibold text-[#F5F5F7] leading-tight">
                  Studio Giao Diện
                </h2>
                <p className="text-[0.72rem] text-[#A1A1AA]">Xem trước trực tiếp trên nền ứng dụng</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPeeking((p) => !p)}
                className="px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-[0.72rem] text-[#F5F5F7] flex items-center gap-1 transition"
                title={isPeeking ? 'Mở rộng bảng điều khiển' : 'Thu gọn để xem trước'}
              >
                {isPeeking ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Mở rộng</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Xem nền</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
                aria-label="Đóng Studio Giao diện"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Section Pills */}
          <div className="grid grid-cols-3 gap-1.5 mt-3 p-1 rounded-xl bg-white/6 border border-white/8">
            <button
              type="button"
              onClick={() => {
                setActiveSection('wallpaper');
                setIsPeeking(false);
              }}
              className={`py-1.5 rounded-lg text-[0.78rem] font-medium flex items-center justify-center gap-1.5 transition ${
                activeSection === 'wallpaper'
                  ? 'bg-white/18 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hình nền</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSection('typography');
                setIsPeeking(false);
              }}
              className={`py-1.5 rounded-lg text-[0.78rem] font-medium flex items-center justify-center gap-1.5 transition ${
                activeSection === 'typography'
                  ? 'bg-white/18 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>Phông chữ</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSection('data');
                setIsPeeking(false);
              }}
              className={`py-1.5 rounded-lg text-[0.78rem] font-medium flex items-center justify-center gap-1.5 transition ${
                activeSection === 'data'
                  ? 'bg-white/18 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Tiện ích</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-4 py-4 space-y-5 no-scrollbar">
          {activeSection === 'wallpaper' && (
            <>
              {/* Upload custom images */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[0.8rem] font-semibold text-[#F5F5F7]">
                    Ảnh nền của bạn
                  </span>
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/35 text-blue-200 text-[0.76rem] font-medium flex items-center gap-1.5 transition disabled:opacity-50"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{isUploading ? 'Đang nén ảnh...' : '+ Thêm ảnh từ thiết bị'}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>

                {appearance.customWallpapers.length > 0 ? (
                  <div className="grid grid-cols-4 gap-2">
                    {appearance.customWallpapers.map((wp) => {
                      const isSelected =
                        appearance.backgroundType === 'custom_image' &&
                        appearance.backgroundValue === wp.id;
                      const url = customWallpaperUrls[wp.id];
                      return (
                        <div
                          key={wp.id}
                          className={`relative aspect-[3/4] rounded-xl overflow-hidden border transition group ${
                            isSelected
                              ? 'border-white ring-2 ring-blue-400/70'
                              : 'border-white/15 hover:border-white/35'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onUpdate({
                                backgroundType: 'custom_image',
                                backgroundValue: wp.id,
                              })
                            }
                            className="w-full h-full block bg-slate-800"
                            style={
                              url
                                ? {
                                    backgroundImage: `url(${url})`,
                                    backgroundSize: 'cover',
                                    backgroundPosition: 'center',
                                  }
                                : undefined
                            }
                            title={wp.name}
                          />
                          {isSelected && (
                            <span className="absolute bottom-1.5 left-1.5 w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center shadow">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveWallpaper(wp.id);
                            }}
                            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 hover:bg-red-500/90 text-white flex items-center justify-center transition"
                            aria-label={`Xóa ${wp.name}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-white/4 px-3.5 py-3 text-[0.76rem] text-[#A1A1AA]">
                    Hỗ trợ JPG, PNG, WebP. Ảnh được tự động tối ưu dung lượng (tối đa 1920px) và lưu bền vững vào IndexedDB.
                  </div>
                )}
              </div>

              {/* Curated Presets */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[0.8rem] font-semibold text-[#F5F5F7]">
                    Bộ hình nền dịu mắt (8 mẫu)
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {WALLPAPER_PRESETS.map((preset) => {
                    const isSelected =
                      appearance.backgroundType !== 'custom_image' &&
                      appearance.backgroundValue === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onUpdate({
                            backgroundType: preset.category === 'gradient' ? 'gradient' : 'preset',
                            backgroundValue: preset.id,
                          })
                        }
                        className={`relative aspect-[3/4] rounded-xl overflow-hidden border text-left transition flex flex-col justify-end p-1.5 ${
                          isSelected
                            ? 'border-white ring-2 ring-blue-400/75 scale-[1.01]'
                            : 'border-white/15 hover:border-white/35'
                        }`}
                        style={{
                          backgroundImage: preset.thumbnailBg,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                        {isSelected && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center shadow">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                        <span className="relative z-10 text-[0.65rem] font-medium text-[#F5F5F7] leading-tight line-clamp-2">
                          {preset.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Eye-Comfort Controls */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[0.8rem] font-semibold text-[#F5F5F7]">
                    Tinh chỉnh Dễ chịu cho mắt
                  </span>
                  <button
                    type="button"
                    onClick={onReset}
                    className="text-[0.72rem] text-blue-300 hover:text-blue-200 flex items-center gap-1 transition"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Khôi phục mặc định</span>
                  </button>
                </div>

                {/* Dim Opacity */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[0.76rem]">
                    <span className="text-[#A1A1AA]">Độ phủ tối hình nền</span>
                    <span className="text-[#F5F5F7] font-medium tabular-nums">
                      {Math.round(appearance.bgDimOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.15}
                    max={0.75}
                    step={0.01}
                    value={appearance.bgDimOpacity}
                    onChange={(e) => onUpdate({ bgDimOpacity: Number(e.target.value) })}
                    className="glass-slider"
                  />
                </div>

                {/* Blur */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[0.76rem]">
                    <span className="text-[#A1A1AA]">Độ mờ hậu cảnh</span>
                    <span className="text-[#F5F5F7] font-medium tabular-nums">
                      {appearance.bgBlur}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={appearance.bgBlur}
                    onChange={(e) => onUpdate({ bgBlur: Number(e.target.value) })}
                    className="glass-slider"
                  />
                </div>

                {/* Card Opacity */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[0.76rem]">
                    <span className="text-[#A1A1AA]">Độ đục thẻ kính mờ</span>
                    <span className="text-[#F5F5F7] font-medium tabular-nums">
                      {Math.round(appearance.cardOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.35}
                    max={0.85}
                    step={0.01}
                    value={appearance.cardOpacity}
                    onChange={(e) => onUpdate({ cardOpacity: Number(e.target.value) })}
                    className="glass-slider"
                  />
                </div>
              </div>
            </>
          )}

          {activeSection === 'typography' && (
            <>
              {/* Font family selection */}
              <div className="space-y-2">
                <span className="text-[0.8rem] font-semibold text-[#F5F5F7] block">
                  Phông chữ tiếng Việt hiện đại
                </span>
                <div className="space-y-2">
                  {FONT_OPTIONS.map((font) => {
                    const isSelected = appearance.fontFamily === font.id;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => onUpdate({ fontFamily: font.id })}
                        className={`w-full text-left rounded-2xl p-3 border transition ${
                          isSelected
                            ? 'bg-blue-500/18 border-blue-400/50'
                            : 'bg-white/5 border-white/10 hover:bg-white/9'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div>
                            <span
                              className="text-[0.86rem] font-semibold text-[#F5F5F7]"
                              style={{ fontFamily: font.cssFamily }}
                            >
                              {font.name}
                            </span>
                            <span className="ml-2 text-[0.7rem] text-[#A1A1AA]">{font.desc}</span>
                          </div>
                          {isSelected && (
                            <span className="w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <p
                          className="text-[0.78rem] text-[#E4E4E7] tabular-nums"
                          style={{ fontFamily: font.cssFamily }}
                        >
                          Thứ Ba, 15 thg 12 · 14:00 — Hoàn thành kế hoạch
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Font Scale */}
              <div className="space-y-2">
                <span className="text-[0.8rem] font-semibold text-[#F5F5F7] block">
                  Cỡ chữ hiển thị
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {SCALE_OPTIONS.map((opt) => {
                    const isSelected = appearance.fontScale === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdate({ fontScale: opt.id })}
                        className={`py-2.5 px-2 rounded-xl border text-center transition ${
                          isSelected
                            ? 'bg-blue-500/22 border-blue-400/55 text-white'
                            : 'bg-white/5 border-white/10 text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        <div className="text-[0.8rem] font-medium">{opt.label}</div>
                        <div className="text-[0.68rem] opacity-75 tabular-nums">{opt.pct}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Font Weight */}
              <div className="space-y-2">
                <span className="text-[0.8rem] font-semibold text-[#F5F5F7] block">
                  Độ dày nét chữ
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {WEIGHT_OPTIONS.map((opt) => {
                    const isSelected = appearance.fontWeightStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdate({ fontWeightStyle: opt.id })}
                        className={`py-2.5 px-2 rounded-xl border text-[0.78rem] transition ${
                          isSelected
                            ? 'bg-blue-500/22 border-blue-400/55 text-white font-medium'
                            : 'bg-white/5 border-white/10 text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeSection === 'data' && (
            <div className="space-y-3">
              {/* Lunar Calendar Settings */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-300 shrink-0">
                    <Moon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[0.84rem] font-semibold text-[#F5F5F7]">
                      Lịch Âm Việt Nam (UTC+7)
                    </div>
                    <p className="text-[0.72rem] text-[#A1A1AA]">
                      Chuẩn thiên văn Hồ Ngọc Đức kèm Can Chi & Lễ Tết
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[0.8rem] text-[#F5F5F7]">Hiển thị Lịch Âm toàn app</span>
                  <button
                    type="button"
                    onClick={() => onUpdate({ showLunarCalendar: !appearance.showLunarCalendar })}
                    className={`w-11 h-6 rounded-full p-0.5 transition ${
                      appearance.showLunarCalendar ? 'bg-blue-500' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        appearance.showLunarCalendar ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {appearance.showLunarCalendar && (
                  <div className="flex items-center justify-between pt-1 border-t border-white/8">
                    <span className="text-[0.78rem] text-[#A1A1AA]">
                      Nổi bật ngày Mùng 1, Rằm & Lễ Tết
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate({
                          highlightLunarSpecialDays: !appearance.highlightLunarSpecialDays,
                        })
                      }
                      className={`w-11 h-6 rounded-full p-0.5 transition ${
                        appearance.highlightLunarSpecialDays ? 'bg-amber-500' : 'bg-white/15'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          appearance.highlightLunarSpecialDays ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                )}
              </div>

              {/* Screen Update Pill Banner Toggle */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/15 border border-indigo-400/25 flex items-center justify-center text-indigo-300 shrink-0 mt-0.5">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[0.84rem] font-semibold text-[#F5F5F7]">
                      Nhắc “Cập nhật màn hình”
                    </div>
                    <p className="text-[0.72rem] text-[#A1A1AA] mt-0.5">
                      Hiện nút pill nhỏ 5 giây sau khi thêm/sửa/tick việc để xuất nhanh ảnh màn hình mới.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdate({ showUpdateBanner: !appearance.showUpdateBanner })}
                  className={`w-11 h-6 rounded-full p-0.5 transition shrink-0 ${
                    appearance.showUpdateBanner ? 'bg-blue-500' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      appearance.showUpdateBanner ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Gemini API Key for Smart AI Voice */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-blue-500/18 border border-blue-400/30 flex items-center justify-center text-blue-300 shrink-0">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[0.84rem] font-semibold text-[#F5F5F7]">
                      Khóa Gemini API (Ghi âm AI siêu chuẩn)
                    </div>
                    <p className="text-[0.7rem] text-[#A1A1AA]">
                      Lưu cục bộ trên máy. Lấy miễn phí tại{' '}
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-300 underline"
                      >
                        Google AI Studio
                      </a>{' '}
                      → Create API key.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type={showApiKey ? 'text' : 'password'}
                      value={appearance.geminiApiKey || ''}
                      onChange={(e) => {
                        onUpdate({ geminiApiKey: e.target.value });
                        setKeyTestResult(null);
                      }}
                      placeholder="AIzaSy..."
                      className="w-full rounded-xl bg-white/8 border border-white/12 pl-3 pr-9 py-2 text-[16px] text-[#F5F5F7] placeholder-[#A1A1AA]/60 focus:outline-none focus:border-blue-400/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowApiKey((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white p-1"
                      aria-label="Hiện/ẩn khóa API"
                    >
                      {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={testingKey || !appearance.geminiApiKey?.trim()}
                    onClick={handleTestKey}
                    className="px-3 py-2.5 rounded-xl bg-blue-500/25 hover:bg-blue-500/35 border border-blue-400/40 text-blue-100 text-[0.74rem] font-medium shrink-0 transition disabled:opacity-45"
                  >
                    {testingKey ? 'Đang thử...' : 'Kiểm tra'}
                  </button>
                </div>

                {keyTestResult && (
                  <p
                    className={`text-[0.72rem] ${
                      keyTestResult.ok ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {keyTestResult.message}
                  </p>
                )}
              </div>

              {/* Personal Glossary */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center text-emerald-300 shrink-0">
                    <BookA className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[0.84rem] font-semibold text-[#F5F5F7]">
                      Từ điển sửa lỗi giọng nói cá nhân
                    </div>
                    <p className="text-[0.7rem] text-[#A1A1AA]">
                      Tự động thay thế tên riêng, địa điểm hay từ chuyên ngành bị nghe nhầm.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleAddGlossary} className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
                  <input
                    type="text"
                    value={glossaryWrong}
                    onChange={(e) => setGlossaryWrong(e.target.value)}
                    placeholder="Nghe nhầm"
                    className="rounded-xl bg-white/8 border border-white/12 px-2.5 py-1.5 text-[16px] text-[#F5F5F7] placeholder-[#A1A1AA]/60 focus:outline-none focus:border-blue-400/60 min-w-0"
                  />
                  <input
                    type="text"
                    value={glossaryCorrect}
                    onChange={(e) => setGlossaryCorrect(e.target.value)}
                    placeholder="Từ đúng"
                    className="rounded-xl bg-white/8 border border-white/12 px-2.5 py-1.5 text-[16px] text-[#F5F5F7] placeholder-[#A1A1AA]/60 focus:outline-none focus:border-blue-400/60 min-w-0"
                  />
                  <button
                    type="submit"
                    className="w-10 h-10 rounded-xl bg-blue-500/25 hover:bg-blue-500/35 border border-blue-400/40 text-blue-100 flex items-center justify-center shrink-0 transition"
                    aria-label="Thêm cặp từ"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>

                {(appearance.personalGlossary || []).length > 0 && (
                  <div className="space-y-1.5 pt-1 max-h-32 overflow-y-auto no-scrollbar">
                    {appearance.personalGlossary.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/8 text-[0.74rem]"
                      >
                        <span className="truncate text-[#E4E4E7]">
                          <span className="text-rose-300/90 line-through">{g.wrong}</span>
                          <span className="mx-1.5 text-[#A1A1AA]">→</span>
                          <span className="text-emerald-300 font-medium">{g.correct}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveGlossary(g.id)}
                          className="text-[#A1A1AA] hover:text-rose-300 p-0.5 shrink-0"
                          aria-label="Xóa từ điển"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Web Notifications */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-300 shrink-0 mt-0.5">
                    {notifPermission === 'granted' ? (
                      <Bell className="w-4 h-4" />
                    ) : (
                      <BellOff className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div className="text-[0.84rem] font-semibold text-[#F5F5F7]">
                      Thông báo trình duyệt
                    </div>
                    <p className="text-[0.74rem] text-[#A1A1AA] mt-0.5">
                      {notifPermission === 'granted'
                        ? 'Đã bật nhắc nhở khi có việc sắp đến giờ.'
                        : notifPermission === 'denied'
                          ? 'Trình duyệt đang chặn thông báo. Hãy bật lại trong cài đặt trình duyệt.'
                          : notifPermission === 'unsupported'
                            ? 'Thiết bị này không hỗ trợ Web Notification.'
                            : 'Nhận thông báo nhẹ nhàng khi sắp đến giờ công việc hoặc sự kiện.'}
                    </p>
                  </div>
                </div>
                {notifPermission === 'default' && (
                  <button
                    type="button"
                    onClick={onRequestNotif}
                    className="px-3 py-1.5 rounded-xl bg-blue-500/25 hover:bg-blue-500/35 border border-blue-400/40 text-blue-100 text-[0.76rem] font-medium shrink-0 transition"
                  >
                    Bật ngay
                  </button>
                )}
              </div>

              {/* Seed Data Management */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-2.5">
                <div className="text-[0.84rem] font-semibold text-[#F5F5F7]">
                  Quản lý dữ liệu mẫu
                </div>
                <p className="text-[0.74rem] text-[#A1A1AA]">
                  Ứng dụng đi kèm bộ công việc và sự kiện mẫu để bạn trải nghiệm ngay. Bạn có thể xóa sạch dữ liệu mẫu khi bắt đầu sử dụng thực tế.
                </p>
                <div className="flex gap-2 pt-1">
                  {hasSeedData ? (
                    <button
                      type="button"
                      onClick={onClearSeedData}
                      className="flex-1 py-2 px-3 rounded-xl bg-rose-500/18 hover:bg-rose-500/28 border border-rose-400/35 text-rose-200 text-[0.78rem] font-medium flex items-center justify-center gap-1.5 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa dữ liệu mẫu</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onRestoreSeedData}
                      className="flex-1 py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-[#F5F5F7] text-[0.78rem] font-medium flex items-center justify-center gap-1.5 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Tạo lại dữ liệu mẫu</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
