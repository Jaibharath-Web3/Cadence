import React, { useMemo, useState } from 'react';
import { format, parseISO, getDay } from 'date-fns';
import type { HeatmapDay } from '../types';

interface HeatmapGridProps {
  days: HeatmapDay[];
  onSelectDay: (day: HeatmapDay) => void;
  selectedDate?: string | null;
}

const WEEKDAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];

export const HeatmapGrid: React.FC<HeatmapGridProps> = ({
  days,
  onSelectDay,
  selectedDate,
}) => {
  const [hovered, setHovered] = useState<{ day: HeatmapDay; x: number; y: number } | null>(null);

  const { weeks, monthLabels } = useMemo(() => {
    if (days.length === 0) return { weeks: [] as (HeatmapDay | null)[][], monthLabels: [] as { col: number; label: string }[] };

    const firstDate = parseISO(days[0].date);
    const startPad = getDay(firstDate); // 0=Sun..6=Sat
    const padded: (HeatmapDay | null)[] = Array(startPad).fill(null).concat(days);

    const cols: (HeatmapDay | null)[][] = [];
    for (let i = 0; i < padded.length; i += 7) {
      const col = padded.slice(i, i + 7);
      while (col.length < 7) col.push(null);
      cols.push(col);
    }

    const labels: { col: number; label: string }[] = [];
    let lastMonth = -1;
    cols.forEach((col, colIdx) => {
      const valid = col.find((c): c is HeatmapDay => c !== null);
      if (!valid) return;
      const dt = parseISO(valid.date);
      const m = dt.getMonth();
      if (m !== lastMonth) {
        if (labels.length === 0 || colIdx - labels[labels.length - 1].col >= 3) {
          labels.push({ col: colIdx, label: format(dt, 'MMM') });
        }
        lastMonth = m;
      }
    });

    return { weeks: cols, monthLabels: labels };
  }, [days]);

  const totalCompleted = useMemo(
    () => days.reduce((sum, d) => sum + d.completedCount, 0),
    [days],
  );
  const activeDays = useMemo(
    () => days.filter((d) => d.completedCount > 0).length,
    [days],
  );

  const getCellColor = (level: HeatmapDay['level']) => `var(--heat-${level})`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Yearly contribution heatmap
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
            <span className="font-mono text-zinc-800 dark:text-zinc-200">{totalCompleted}</span> check-ins
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="font-mono text-zinc-800 dark:text-zinc-200">{activeDays}</span> active days in the last 12 months
            <span className="mx-1.5" aria-hidden="true">·</span>
            Click any square to inspect or backfill
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className="w-3 h-3 rounded-[3px]"
              style={{ backgroundColor: getCellColor(lvl) }}
              aria-hidden="true"
            />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="relative heatmap-scroll overflow-x-auto pb-2">
        <div className="inline-flex flex-col min-w-max">
          {/* Month labels */}
          <div className="flex pl-8 mb-1.5 relative h-4">
            {monthLabels.map((m) => (
              <span
                key={`${m.col}-${m.label}`}
                className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono absolute"
                style={{ left: `${32 + m.col * 15}px` }}
              >
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex gap-1.5">
            {/* Weekday axis */}
            <div className="flex flex-col gap-[3px] pr-1 w-6 shrink-0">
              {WEEKDAY_LABELS.map((lbl, idx) => (
                <div
                  key={idx}
                  className="h-[12px] leading-[12px] text-[10px] font-mono text-zinc-400 dark:text-zinc-500"
                >
                  {lbl}
                </div>
              ))}
            </div>

            {/* 53-week grid */}
            <div className="flex gap-[3px]">
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-[3px]">
                  {week.map((day, dIdx) => {
                    if (!day) {
                      return <div key={dIdx} className="w-[12px] h-[12px]" aria-hidden="true" />;
                    }
                    const isSelected = selectedDate === day.date;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        aria-label={`${day.date}: ${day.completedCount} of ${day.totalScheduled} habits completed`}
                        onClick={() => onSelectDay(day)}
                        onMouseEnter={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHovered({ day, x: rect.left + rect.width / 2, y: rect.top });
                        }}
                        onMouseLeave={() => setHovered(null)}
                        onFocus={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHovered({ day, x: rect.left + rect.width / 2, y: rect.top });
                        }}
                        onBlur={() => setHovered(null)}
                        className={`w-[12px] h-[12px] rounded-[2.5px] transition-transform duration-100 hover:scale-125 focus-visible:scale-125 focus-visible:outline-none cursor-pointer ${
                          isSelected ? 'ring-2 ring-zinc-950 dark:ring-zinc-50 ring-offset-1 ring-offset-white dark:ring-offset-zinc-900' : ''
                        }`}
                        style={{ backgroundColor: getCellColor(day.level) }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Fixed tooltip anchored to hovered cell */}
      {hovered && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-full px-2.5 py-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-950 text-xs shadow-lg whitespace-nowrap"
          style={{ left: hovered.x, top: hovered.y - 8 }}
        >
          <div className="font-semibold font-mono tabular-nums">
            {format(parseISO(hovered.day.date), 'EEE, MMM d, yyyy')}
          </div>
          <div className="opacity-85 tabular-nums">
            {hovered.day.completedCount}/{hovered.day.totalScheduled} completed ({hovered.day.percentage}%)
          </div>
        </div>
      )}
    </div>
  );
};
