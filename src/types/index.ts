export type PriorityLevel = 'urgent_important' | 'important' | 'urgent' | 'later';

export type TabId = 'today' | 'matrix' | 'month';

export type FontFamilyId = 'be_vietnam' | 'plus_jakarta' | 'inter' | 'lexend' | 'system';
export type FontScaleId = 'compact' | 'comfortable' | 'large';
export type FontWeightStyleId = 'light' | 'regular' | 'medium';
export type ScreenDisplayPresetId = 'month_overview' | 'priority_matrix' | 'daily_agenda';
export type ScreenTargetModeId = 'lock_screen' | 'home_screen';
export type ScreenProfileId = 'iphone_xs_max' | 'auto' | 'android_tall' | 'compact';
export type HomeLayoutPositionId = 'top_half' | 'full_page' | 'bottom_half';
export type VoiceModeId = 'ai' | 'fast' | 'keyboard';

export interface GlossaryEntry {
  id: string;
  wrong: string;
  correct: string;
}

export interface Task {
  id: string;
  title: string;
  note: string;
  priority: PriorityLevel;
  dueDate: string; // YYYY-MM-DD or ''
  dueTime: string; // HH:mm or ''
  isAllDay: boolean;
  completed: boolean;
  completedAt: string | null; // e.g. '08:40'
  reminderMinutesBefore: number | null; // 0 | 10 | 30 | 60 | null
  isSeed?: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  note: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  isAllDay: boolean;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  color: string;
  reminderMinutesBefore: number | null;
  isSeed?: boolean;
}

export interface CustomWallpaperMeta {
  id: string;
  name: string;
  createdAt: string;
}

export interface AppearanceSettings {
  backgroundType: 'preset' | 'custom_image' | 'gradient';
  backgroundValue: string;
  customWallpapers: CustomWallpaperMeta[];
  bgDimOpacity: number; // 0.15 - 0.75, default 0.35
  bgBlur: number; // 0 - 20, default 2
  cardOpacity: number; // 0.35 - 0.85, default 0.55
  fontFamily: FontFamilyId;
  fontScale: FontScaleId;
  fontWeightStyle: FontWeightStyleId;
  showLunarCalendar: boolean;
  highlightLunarSpecialDays: boolean;
  screenDisplayPreset: ScreenDisplayPresetId;
  screenTargetMode: ScreenTargetModeId;
  screenProfile: ScreenProfileId;
  lockScreenOffsetY: number; // -60 to +60 px
  lockPreset: ScreenDisplayPresetId;
  homePreset: ScreenDisplayPresetId;
  homeLayoutPosition: HomeLayoutPositionId;
  hideCompletedOnScreen: boolean;
  showLastUpdatedOnScreen: boolean;
  showUpdateBanner: boolean;
  voiceMode: VoiceModeId;
  geminiApiKey: string;
  personalGlossary: GlossaryEntry[];
}

export const PRIORITY_CONFIG: Record<
  PriorityLevel,
  {
    label: string;
    shortLabel: string;
    color: string;
    bgTint: string;
    borderTint: string;
    order: number;
  }
> = {
  urgent_important: {
    label: 'Quan trọng & Gấp',
    shortLabel: 'QT & Gấp',
    color: '#FF5A5F',
    bgTint: 'rgba(255, 90, 95, 0.14)',
    borderTint: 'rgba(255, 90, 95, 0.28)',
    order: 0,
  },
  urgent: {
    label: 'Gấp',
    shortLabel: 'Gấp',
    color: '#F59E0B',
    bgTint: 'rgba(245, 158, 11, 0.14)',
    borderTint: 'rgba(245, 158, 11, 0.28)',
    order: 1,
  },
  important: {
    label: 'Quan trọng',
    shortLabel: 'Quan trọng',
    color: '#3B82F6',
    bgTint: 'rgba(59, 130, 246, 0.14)',
    borderTint: 'rgba(59, 130, 246, 0.28)',
    order: 2,
  },
  later: {
    label: 'Để sau',
    shortLabel: 'Để sau',
    color: '#9CA3AF',
    bgTint: 'rgba(156, 163, 175, 0.14)',
    borderTint: 'rgba(156, 163, 175, 0.24)',
    order: 3,
  },
};

export const EVENT_COLORS = [
  { id: 'coral', name: 'Hồng san hô', hex: '#FB7185' },
  { id: 'orange', name: 'Cam', hex: '#FB923C' },
  { id: 'purple', name: 'Tím', hex: '#A78BFA' },
  { id: 'green', name: 'Xanh lá', hex: '#34D399' },
  { id: 'blue', name: 'Xanh dương', hex: '#60A5FA' },
] as const;

export const REMINDER_OPTIONS = [
  { value: null, label: 'Không nhắc' },
  { value: 0, label: 'Đúng giờ' },
  { value: 10, label: 'Trước 10 phút' },
  { value: 15, label: 'Trước 15 phút' },
  { value: 30, label: 'Trước 30 phút' },
  { value: 60, label: 'Trước 1 giờ' },
] as const;

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  backgroundType: 'preset',
  backgroundValue: 'alpine-dusk',
  customWallpapers: [],
  bgDimOpacity: 0.35,
  bgBlur: 2,
  cardOpacity: 0.55,
  fontFamily: 'be_vietnam',
  fontScale: 'comfortable',
  fontWeightStyle: 'regular',
  showLunarCalendar: true,
  highlightLunarSpecialDays: true,
  screenDisplayPreset: 'month_overview',
  screenTargetMode: 'lock_screen',
  screenProfile: 'iphone_xs_max',
  lockScreenOffsetY: 0,
  lockPreset: 'daily_agenda',
  homePreset: 'month_overview',
  homeLayoutPosition: 'top_half',
  hideCompletedOnScreen: true,
  showLastUpdatedOnScreen: true,
  showUpdateBanner: true,
  voiceMode: 'fast',
  geminiApiKey: '',
  personalGlossary: [],
};
