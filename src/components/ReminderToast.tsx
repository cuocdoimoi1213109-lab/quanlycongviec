import React from 'react';
import { BellRing, X } from 'lucide-react';
import { ActiveReminder } from '../hooks/useAppState';
import { formatTimeDisplay } from '../utils/dateUtils';

interface ReminderToastProps {
  reminder: ActiveReminder | null;
  onDismiss: (id: string) => void;
  notifPermission: NotificationPermission | 'unsupported';
  onRequestNotif: () => void;
}

export const ReminderToast: React.FC<ReminderToastProps> = ({
  reminder,
  onDismiss,
  notifPermission,
  onRequestNotif,
}) => {
  if (!reminder) return null;

  const timeStatus =
    reminder.minutesAway <= 0
      ? 'Đang diễn ra'
      : reminder.minutesAway === 1
        ? 'Còn 1 phút'
        : `Còn ${reminder.minutesAway} phút`;

  return (
    <div className="mb-3 animate-fade-in">
      <div className="glass-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 border-amber-400/30">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
            <BellRing className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[0.72rem] text-amber-200 font-medium tabular-nums">
              <span>{reminder.kind === 'event' ? 'Sự kiện sắp tới' : 'Việc sắp đến giờ'}</span>
              <span>·</span>
              <span>{formatTimeDisplay(reminder.timeText)}</span>
              <span className="text-[#A1A1AA]">({timeStatus})</span>
            </div>
            <div className="text-[0.82rem] font-medium text-[#F5F5F7] truncate">
              {reminder.title}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {notifPermission === 'default' && (
            <button
              type="button"
              onClick={onRequestNotif}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/18 text-[0.68rem] text-blue-200 font-medium transition"
            >
              Bật TB
            </button>
          )}
          <button
            type="button"
            onClick={() => onDismiss(reminder.id)}
            className="w-6 h-6 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
            aria-label="Ẩn nhắc nhở"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
