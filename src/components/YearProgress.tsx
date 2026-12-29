import React from 'react';
import { getYearProgress } from '../utils/dateUtils';

export const YearProgress: React.FC = () => {
  const { year, percent, remainingDays, months } = getYearProgress();

  return (
    <div className="glass-card rounded-[20px] p-3.5 space-y-2.5">
      {/* Header */}
      <div className="flex items-baseline justify-between">
        <div className="flex items-baseline gap-2">
          <span className="text-[1.05rem] font-bold text-[#F5F5F7] tabular-nums">{year}</span>
          <span className="text-[0.74rem] text-[#A1A1AA]">Tiến độ năm</span>
        </div>
        <span className="text-[0.95rem] font-bold text-blue-300 tabular-nums">{percent}%</span>
      </div>

      {/* 12 pill bars */}
      <div className="grid grid-cols-12 gap-1.5 items-end">
        {months.map((m) => (
          <div key={m.month} className="flex flex-col items-center gap-1">
            <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden relative border border-white/8">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  m.isCurrent
                    ? 'bg-gradient-to-r from-blue-400 to-indigo-400'
                    : m.isPast
                      ? 'bg-[#F5F5F7]/80'
                      : 'bg-transparent'
                }`}
                style={{ width: `${Math.round(m.fill * 100)}%` }}
              />
            </div>
            <span
              className={`text-[0.62rem] tabular-nums leading-none ${
                m.isCurrent
                  ? 'text-blue-300 font-bold'
                  : m.isPast
                    ? 'text-[#E4E4E7]/85'
                    : 'text-[#A1A1AA]/45'
              }`}
            >
              {m.month}
            </span>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-[0.72rem] text-[#A1A1AA] tabular-nums pt-0.5">
        <span>{percent}% năm đã trôi qua</span>
        <span>còn {remainingDays} ngày</span>
      </div>
    </div>
  );
};
