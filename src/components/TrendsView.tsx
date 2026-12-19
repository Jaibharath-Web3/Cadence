import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Lock } from 'lucide-react';
import { HeatmapGrid } from './HeatmapGrid';
import {
  buildDayOfWeekAnalytics,
  buildTrendSeries,
  buildYearHeatmap,
  getHabitReliabilityList,
} from '../lib/habitEngine';
import type { Habit, HabitLog, HeatmapDay, PlanTier } from '../types';

interface TrendsViewProps {
  habits: Habit[];
  logs: HabitLog[];
  plan: PlanTier;
  darkMode: boolean;
  onSelectHeatmapDay: (day: HeatmapDay) => void;
  onUpgradeToPro: () => void;
}

const WINDOWS: Array<7 | 30 | 90 | 365> = [7, 30, 90, 365];

export const TrendsView: React.FC<TrendsViewProps> = ({
  habits,
  logs,
  plan,
  darkMode,
  onSelectHeatmapDay,
  onUpgradeToPro,
}) => {
  const [windowDays, setWindowDays] = useState<7 | 30 | 90 | 365>(30);

  const heatmapDays = useMemo(() => buildYearHeatmap(habits, logs), [habits, logs]);
  const trendData = useMemo(
    () => buildTrendSeries(habits, logs, windowDays),
    [habits, logs, windowDays],
  );
  const dowData = useMemo(() => buildDayOfWeekAnalytics(habits, logs), [habits, logs]);
  const reliability = useMemo(() => getHabitReliabilityList(habits, logs), [habits, logs]);

  const bestDay = useMemo(() => {
    if (dowData.length === 0) return null;
    return [...dowData].sort((a, b) => b.rate - a.rate)[0];
  }, [dowData]);

  const avgRate = useMemo(() => {
    if (trendData.length === 0) return 0;
    return Math.round(trendData.reduce((s, p) => s + p.rate, 0) / trendData.length);
  }, [trendData]);

  const axisColor = darkMode ? '#71717a' : '#71717a';
  const gridColor = darkMode ? '#27272a' : '#e4e4e7';
  const tooltipBg = darkMode ? '#09090b' : '#ffffff';
  const tooltipBorder = darkMode ? '#27272a' : '#e4e4e7';

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
          Trends & Heatmap
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Full-year consistency matrix and completion rate trajectory.
        </p>
      </div>

      {/* Full-year GitHub-style Heatmap */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6">
        <HeatmapGrid days={heatmapDays} onSelectDay={onSelectHeatmapDay} />
      </section>

      {/* Completion rate trend */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Completion rate trend
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
              Average <span className="font-mono text-zinc-900 dark:text-zinc-100">{avgRate}%</span> over {windowDays === 365 ? '12 months' : `${windowDays} days`}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800">
            {WINDOWS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWindowDays(w)}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition cursor-pointer ${
                  windowDays === w
                    ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {w === 365 ? '1Y' : `${w}D`}
              </button>
            ))}
          </div>
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="cadenceFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: axisColor }}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 11, fill: axisColor }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: tooltipBg,
                  border: `1px solid ${tooltipBorder}`,
                  borderRadius: 10,
                  fontSize: 12,
                }}
                formatter={(val: unknown, name: unknown) => [
                  `${val}%`,
                  name === 'movingAvg' ? 'Moving avg' : 'Completion',
                ]}
              />
              <Area
                type="monotone"
                dataKey="rate"
                stroke="var(--accent)"
                strokeWidth={2}
                fill="url(#cadenceFill)"
                activeDot={{ r: 4, fill: 'var(--accent)' }}
              />
              {plan === 'pro' && (
                <Line
                  type="monotone"
                  dataKey="movingAvg"
                  stroke={darkMode ? '#fafafa' : '#18181b'}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Pro Advanced Analytics */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Advanced analytics
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Pro plan · Day-of-week reliability, moving averages, and per-habit ranking
            </p>
          </div>
          {plan === 'free' && (
            <button
              type="button"
              onClick={onUpgradeToPro}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg accent-bg accent-bg-hover text-zinc-950 text-xs font-semibold transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Switch to Pro preview
            </button>
          )}
        </div>

        <div className="relative">
          <div
            className={`grid grid-cols-1 lg:grid-cols-2 gap-4 ${
              plan === 'free' ? 'blur-[3px] pointer-events-none select-none opacity-65' : ''
            }`}
          >
            {/* Day-of-week bar chart */}
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  Day-of-week consistency
                </h3>
                {bestDay && (
                  <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    Peak: {bestDay.day} ({bestDay.rate}%)
                  </span>
                )}
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dowData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 11, fill: axisColor }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: axisColor }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        border: `1px solid ${tooltipBorder}`,
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                      formatter={(val: unknown) => [`${val}%`, 'Avg rate']}
                    />
                    <Bar dataKey="rate" fill="var(--accent)" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Per-habit reliability table */}
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                30-day habit reliability
              </h3>
              {reliability.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Add habits to see reliability scores.
                </p>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {reliability.map((row) => (
                    <div key={row.habit.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {row.habit.name}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-300 shrink-0">
                          {row.rate}% · {row.done30} logs
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${row.rate}%`, backgroundColor: 'var(--accent)' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {plan === 'free' && (
            <div className="absolute inset-0 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-6 py-5 max-w-sm text-center space-y-3 shadow-lg">
                <Lock className="w-5 h-5 mx-auto text-zinc-500 dark:text-zinc-400" />
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  Unlock Advanced Analytics
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  See which days you perform best, overlay moving average lines, and rank habit reliability. Pro is $3/mo billed annually ($36/yr) — save up to 20% with 3/6/9/12-month streaks.
                </p>
                <button
                  type="button"
                  onClick={onUpgradeToPro}
                  className="px-4 py-2 rounded-lg accent-bg accent-bg-hover text-zinc-950 text-xs font-semibold transition cursor-pointer"
                >
                  Enable Pro Preview
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
