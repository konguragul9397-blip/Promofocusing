import React, { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { AnalyticsBarPoint } from '../types/study';
import { formatMinutesReadable } from '../utils/analytics';

interface FocusBarChartProps {
  data: AnalyticsBarPoint[];
  heightClass?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

export const FocusBarChart: React.FC<FocusBarChartProps> = ({
  data,
  heightClass = 'h-64',
  emptyActionLabel,
  onEmptyAction,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const maxMinutes = Math.max(...data.map((d) => d.minutes), 0);
  const hasAnyMinutes = maxMinutes > 0;
  // Round nice ceiling to nearest 30m or 60m
  const yCeiling = hasAnyMinutes
    ? Math.max(30, Math.ceil(maxMinutes / 30) * 30)
    : 60;

  const gridTicks = [1, 0.5, 0];

  if (!hasAnyMinutes) {
    return (
      <div
        className={`${heightClass} flex flex-col items-center justify-center text-center px-6 rounded-xl border border-dashed border-white/10 bg-white/[0.015]`}
      >
        <BarChart3 className="w-8 h-8 text-slate-500 mb-3" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-200">
          No recorded focus minutes in this period yet
        </p>
        <p className="text-xs text-slate-400 mt-1 max-w-sm">
          Complete a locked focus session and your real study minutes will appear
          here automatically.
        </p>
        {emptyActionLabel && onEmptyAction && (
          <button
            type="button"
            onClick={onEmptyAction}
            className="mt-4 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors"
          >
            {emptyActionLabel}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="w-full select-none">
      <div className={`relative ${heightClass} flex gap-3 pt-6 pb-2`}>
        {/* Y-Axis Labels */}
        <div className="flex flex-col justify-between text-[11px] text-slate-400 tabular-nums pb-7 pr-1 text-right shrink-0 w-12">
          {gridTicks.map((ratio) => (
            <span key={ratio}>{formatMinutesReadable(yCeiling * ratio)}</span>
          ))}
        </div>

        {/* Plot Area */}
        <div className="relative flex-1 flex flex-col">
          {/* Horizontal Gridlines */}
          <div className="absolute inset-x-0 top-0 bottom-7 flex flex-col justify-between pointer-events-none">
            {gridTicks.map((ratio) => (
              <div
                key={ratio}
                className="w-full border-t border-white/[0.07]"
              />
            ))}
          </div>

          {/* Bars */}
          <div className="relative z-10 flex-1 flex items-end gap-2 sm:gap-4 pb-7">
            {data.map((point) => {
              const heightPct =
                point.minutes > 0
                  ? Math.max(4, Math.round((point.minutes / yCeiling) * 100))
                  : 0;
              const isHovered = hoveredKey === point.key;

              return (
                <div
                  key={point.key}
                  onMouseEnter={() => setHoveredKey(point.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  onFocus={() => setHoveredKey(point.key)}
                  onBlur={() => setHoveredKey(null)}
                  tabIndex={0}
                  aria-label={`${point.subLabel}: ${point.minutes} minutes across ${point.sessions} sessions`}
                  className="group relative flex-1 h-full flex flex-col justify-end items-center focus:outline-none"
                >
                  {/* Tooltip */}
                  {isHovered && (
                    <div className="absolute -top-12 z-20 rounded-lg border border-white/15 bg-[#0f1422] px-2.5 py-1.5 shadow-xl pointer-events-none whitespace-nowrap text-center">
                      <div className="text-[11px] font-semibold text-white tabular-nums">
                        {formatMinutesReadable(point.minutes)}
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {point.subLabel} · {point.sessions}{' '}
                        {point.sessions === 1 ? 'session' : 'sessions'}
                      </div>
                    </div>
                  )}

                  {/* Bar Column */}
                  <div className="w-full max-w-[44px] h-full flex items-end justify-center">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-md transition-all duration-200 ${
                        point.minutes === 0
                          ? 'bg-white/[0.04] min-h-[2px]'
                          : point.isCurrent
                          ? 'bg-gradient-to-t from-indigo-600 to-sky-400'
                          : isHovered
                          ? 'bg-indigo-400'
                          : 'bg-indigo-500/75'
                      }`}
                    />
                  </div>

                  {/* X-Axis Label */}
                  <span
                    className={`absolute -bottom-6 text-[11px] truncate max-w-full ${
                      point.isCurrent
                        ? 'text-indigo-300 font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    {point.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
