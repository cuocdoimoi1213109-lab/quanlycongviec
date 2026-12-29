import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Trash2, X } from 'lucide-react';
import { CalendarEvent, Task } from '../types';
import {
  addDays,
  formatFullViDate,
  formatShortDate,
  getWeekStartKey,
  pad2,
  parseDateKey,
  toDateKey,
} from '../utils/dateUtils';

type DeleteScope = 'day' | 'week' | 'month' | 'year';

interface BulkDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  anchorDate: string;
  tasks: Task[];
  events: CalendarEvent[];
  onConfirmDelete: (taskIds: string[], eventIds: string[], label: string) => void;
}

export const BulkDeleteModal: React.FC<BulkDeleteModalProps> = ({
  isOpen,
  onClose,
  anchorDate,
  tasks,
  events,
  onConfirmDelete,
}) => {
  const [scope, setScope] = useState<DeleteScope>('day');
  const [currentDate, setCurrentDate] = useState<string>(anchorDate);
  const [includeEvents, setIncludeEvents] = useState(false);
  const [completedOnly, setCompletedOnly] = useState(false);
  const [step2Confirm, setStep2Confirm] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCurrentDate(anchorDate);
      setStep2Confirm(false);
    }
  }, [isOpen, anchorDate]);

  useEffect(() => {
    setStep2Confirm(false);
  }, [scope, currentDate, includeEvents, completedOnly]);

  const { startKey, endKey, rangeLabel } = useMemo(() => {
    const d = parseDateKey(currentDate);
    if (scope === 'day') {
      return {
        startKey: currentDate,
        endKey: currentDate,
        rangeLabel: `${formatFullViDate(currentDate)}/${d.getFullYear()}`,
      };
    }
    if (scope === 'week') {
      const mon = getWeekStartKey(currentDate);
      const sun = addDays(mon, 6);
      const sunD = parseDateKey(sun);
      return {
        startKey: mon,
        endKey: sun,
        rangeLabel: `${formatShortDate(mon)} – ${formatShortDate(sun)}/${sunD.getFullYear()}`,
      };
    }
    if (scope === 'month') {
      const y = d.getFullYear();
      const m = d.getMonth();
      const first = toDateKey(new Date(y, m, 1));
      const last = toDateKey(new Date(y, m + 1, 0));
      return {
        startKey: first,
        endKey: last,
        rangeLabel: `Tháng ${pad2(m + 1)}/${y}`,
      };
    }
    const y = d.getFullYear();
    return {
      startKey: `${y}-01-01`,
      endKey: `${y}-12-31`,
      rangeLabel: `Năm ${y}`,
    };
  }, [scope, currentDate]);

  const matchedTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (!t.dueDate) return false; // Never delete undated "Để sau" tasks accidentally
      if (t.dueDate < startKey || t.dueDate > endKey) return false;
      if (completedOnly && !t.completed) return false;
      return true;
    });
  }, [tasks, startKey, endKey, completedOnly]);

  const matchedEvents = useMemo(() => {
    if (!includeEvents) return [];
    return events.filter((ev) => ev.startDate >= startKey && ev.startDate <= endKey);
  }, [events, startKey, endKey, includeEvents]);

  if (!isOpen) return null;

  const totalCount = matchedTasks.length + matchedEvents.length;

  const shiftAnchor = (dir: -1 | 1) => {
    const d = parseDateKey(currentDate);
    if (scope === 'day') {
      setCurrentDate(addDays(currentDate, dir));
    } else if (scope === 'week') {
      setCurrentDate(addDays(currentDate, dir * 7));
    } else if (scope === 'month') {
      d.setMonth(d.getMonth() + dir);
      setCurrentDate(toDateKey(d));
    } else {
      d.setFullYear(d.getFullYear() + dir);
      setCurrentDate(toDateKey(d));
    }
  };

  const handleDeleteClick = () => {
    if (totalCount === 0) return;
    if (!step2Confirm) {
      setStep2Confirm(true);
      return;
    }
    onConfirmDelete(
      matchedTasks.map((t) => t.id),
      matchedEvents.map((e) => e.id),
      `Đã xóa ${totalCount} mục (${rangeLabel})`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-[3px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-[414px] glass-sheet safe-bottom-sheet rounded-t-[26px] max-h-[84vh] flex flex-col animate-sheet-up">
        {/* Header */}
        <div className="px-4 pt-2.5 pb-3 border-b border-white/10">
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-400/35 flex items-center justify-center text-rose-300">
                <Trash2 className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-[0.96rem] font-semibold text-[#F5F5F7]">
                  Dọn dẹp theo thời gian
                </h3>
                <p className="text-[0.72rem] text-[#A1A1AA]">
                  Xóa nhanh theo Ngày / Tuần / Tháng / Năm (có Hoàn tác)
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
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-4 py-4 space-y-4 no-scrollbar">
          {/* 4 Scope Tabs */}
          <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-white/6 border border-white/8">
            {(
              [
                { id: 'day', label: 'Ngày' },
                { id: 'week', label: 'Tuần' },
                { id: 'month', label: 'Tháng' },
                { id: 'year', label: 'Năm' },
              ] as { id: DeleteScope; label: string }[]
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setScope(s.id)}
                className={`py-1.5 rounded-lg text-[0.78rem] font-medium transition ${
                  scope === s.id
                    ? 'bg-white/18 text-white shadow-sm'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Anchor navigator */}
          <div className="rounded-2xl bg-white/6 border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => shiftAnchor(-1)}
              className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#F5F5F7] transition"
              aria-label="Khoảng trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-center">
              <div className="text-[0.88rem] font-semibold text-[#F5F5F7] capitalize tabular-nums">
                {rangeLabel}
              </div>
              <div className="text-[0.68rem] text-[#A1A1AA] tabular-nums">
                {formatShortDate(startKey)} → {formatShortDate(endKey)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => shiftAnchor(1)}
              className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#F5F5F7] transition"
              aria-label="Khoảng sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Filters */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <span className="text-[0.74rem] font-medium text-[#A1A1AA] block">Loại mục cần xóa</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIncludeEvents(false)}
                  className={`py-2 px-3 rounded-xl border text-[0.78rem] font-medium transition ${
                    !includeEvents
                      ? 'bg-blue-500/20 border-blue-400/45 text-white'
                      : 'bg-white/5 border-white/10 text-[#A1A1AA]'
                  }`}
                >
                  Chỉ Công việc
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeEvents(true)}
                  className={`py-2 px-3 rounded-xl border text-[0.78rem] font-medium transition ${
                    includeEvents
                      ? 'bg-blue-500/20 border-blue-400/45 text-white'
                      : 'bg-white/5 border-white/10 text-[#A1A1AA]'
                  }`}
                >
                  Công việc & Sự kiện
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[0.74rem] font-medium text-[#A1A1AA] block">Trạng thái công việc</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCompletedOnly(false)}
                  className={`py-2 px-3 rounded-xl border text-[0.78rem] font-medium transition ${
                    !completedOnly
                      ? 'bg-blue-500/20 border-blue-400/45 text-white'
                      : 'bg-white/5 border-white/10 text-[#A1A1AA]'
                  }`}
                >
                  Tất cả trong khoảng
                </button>
                <button
                  type="button"
                  onClick={() => setCompletedOnly(true)}
                  className={`py-2 px-3 rounded-xl border text-[0.78rem] font-medium transition ${
                    completedOnly
                      ? 'bg-blue-500/20 border-blue-400/45 text-white'
                      : 'bg-white/5 border-white/10 text-[#A1A1AA]'
                  }`}
                >
                  Chỉ việc đã xong
                </button>
              </div>
            </div>
          </div>

          {/* Live Preview Count */}
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 text-center space-y-1">
            <div className="text-[0.74rem] text-[#A1A1AA]">Số mục khớp điều kiện sẽ bị xóa</div>
            <div className="text-[1.4rem] font-bold text-[#F5F5F7] tabular-nums">
              {totalCount} mục
            </div>
            <div className="text-[0.72rem] text-[#A1A1AA] tabular-nums">
              {matchedTasks.length} công việc
              {includeEvents ? ` · ${matchedEvents.length} sự kiện` : ''}
            </div>
            <p className="text-[0.68rem] text-[#A1A1AA]/80 pt-1">
              * Các công việc không gắn ngày (“Để sau”) luôn được giữ an toàn.
            </p>
          </div>

          {/* Step 2 Warning Box */}
          {step2Confirm && totalCount > 0 && (
            <div className="rounded-2xl bg-rose-500/18 border border-rose-400/45 p-3 flex items-start gap-2.5 animate-fade-in">
              <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <div className="text-[0.76rem] text-rose-100 leading-relaxed">
                Bạn chắc chắn muốn xóa <strong>{totalCount} mục</strong> trong{' '}
                <strong>{rangeLabel}</strong>? Bạn vẫn có 6 giây để bấm <strong>Hoàn tác</strong> sau khi xóa.
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-white/10 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-2xl bg-white/8 hover:bg-white/14 text-[0.82rem] font-medium text-[#F5F5F7] transition"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={totalCount === 0}
            onClick={handleDeleteClick}
            className={`flex-1 py-2.5 px-4 rounded-2xl text-[0.84rem] font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-40 ${
              step2Confirm
                ? 'bg-rose-500 hover:bg-rose-400 text-white shadow-lg shadow-rose-500/30'
                : 'bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100'
            }`}
          >
            <Trash2 className="w-4 h-4" />
            <span>
              {step2Confirm
                ? `Xác nhận xóa ${totalCount} mục`
                : totalCount > 0
                  ? `Xóa ${totalCount} mục`
                  : 'Không có mục nào'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
