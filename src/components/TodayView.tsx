import React, { useMemo } from 'react';
import { format, isSameDay, subDays } from 'date-fns';
import { Check, Edit3, Flame, Minus, Plus, RotateCcw, Sparkles } from 'lucide-react';
import {
  buildLogMap,
  computeHabitStreaks,
  dateKey,
  getWeeklyProgress,
  todayKey,
} from '../lib/habitEngine';
import { FREE_HABIT_LIMIT, type Habit, type HabitLog, type PlanTier } from '../types';

interface TodayViewProps {
  habits: Habit[];
  logs: HabitLog[];
  selectedDate: string;
  plan: PlanTier;
  onSelectDate: (date: string) => void;
  onToggleHabit: (habit: Habit, date: string) => void;
  onStepCount: (habit: Habit, date: string, delta: number) => void;
  onNewHabit: () => void;
  onEditHabit: (habit: Habit) => void;
  onLoadSampleYear: () => void;
  onUpgradeToPro: () => void;
  stats: {
    activeCount: number;
    completedToday: number;
    todayRate: number;
    currentStreak: number;
    bestStreak: number;
    totalPoints: number;
    weeklyRate: number;
    level: number;
  };
}

export const TodayView: React.FC<TodayViewProps> = ({
  habits,
  logs,
  selectedDate,
  plan,
  onSelectDate,
  onToggleHabit,
  onStepCount,
  onNewHabit,
  onEditHabit,
  onLoadSampleYear,
  onUpgradeToPro,
  stats,
}) => {
  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const logMap = useMemo(() => buildLogMap(logs), [logs]);
  const isToday = selectedDate === todayKey();

  const last7Days = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => subDays(today, 6 - i));
  }, []);

  const selectedCompleted = useMemo(
    () => activeHabits.filter((h) => logMap.get(`${selectedDate}_${h.id}`)?.completed).length,
    [activeHabits, logMap, selectedDate],
  );
  const selectedRate =
    activeHabits.length > 0 ? Math.round((selectedCompleted / activeHabits.length) * 100) : 0;

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (selectedRate / 100) * ringCircumference;

  const atFreeLimit = plan === 'free' && activeHabits.length >= FREE_HABIT_LIMIT;

  return (
    <div className="space-y-8">
      {/* Top heading + action */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            {isToday ? 'Today' : format(new Date(`${selectedDate}T12:00:00`), 'EEEE, MMM d')}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums">
            {format(new Date(), 'MMMM d, yyyy')}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {activeHabits.length} active habit{activeHabits.length === 1 ? '' : 's'}
            {plan === 'free' && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                {activeHabits.length}/{FREE_HABIT_LIMIT} Free slots
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {!isToday && (
            <button
              type="button"
              onClick={() => onSelectDate(todayKey())}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Back to today
            </button>
          )}
          <button
            type="button"
            onClick={atFreeLimit ? onUpgradeToPro : onNewHabit}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg accent-bg accent-bg-hover text-zinc-950 text-sm font-semibold transition cursor-pointer whitespace-nowrap min-h-[42px]"
          >
            <Plus className="w-4 h-4 stroke-[2.25]" />
            {atFreeLimit ? 'Unlock unlimited' : 'New habit'}
          </button>
        </div>
      </div>

      {/* Summary row: Progress ring + 4 clean tabular KPIs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 flex items-center gap-5">
          <div className="relative w-24 h-24 shrink-0">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
              <circle
                cx="48"
                cy="48"
                r={ringRadius}
                fill="none"
                strokeWidth="7"
                className="stroke-zinc-200 dark:stroke-zinc-800"
              />
              <circle
                cx="48"
                cy="48"
                r={ringRadius}
                fill="none"
                strokeWidth="7"
                strokeLinecap="round"
                style={{
                  stroke: 'var(--accent)',
                  strokeDasharray: ringCircumference,
                  strokeDashoffset: ringOffset,
                  transition: 'stroke-dashoffset 250ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-xl font-bold font-mono tabular-nums text-zinc-950 dark:text-zinc-50">
                {selectedRate}%
              </span>
            </div>
          </div>

          <div className="min-w-0">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {isToday ? "Today's progress" : 'Selected day'}
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-zinc-950 dark:text-zinc-50 mt-0.5">
              {selectedCompleted}
              <span className="text-zinc-400 dark:text-zinc-600 font-normal">/{activeHabits.length}</span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {activeHabits.length > 0 && selectedCompleted === activeHabits.length
                ? 'All habits complete for this day.'
                : `${Math.max(0, activeHabits.length - selectedCompleted)} remaining to close the ring.`}
            </p>
          </div>
        </div>

        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatTile label="Current streak" value={`${stats.currentStreak}d`} sub="Consecutive active days" />
          <StatTile label="Best streak" value={`${stats.bestStreak}d`} sub="Personal record" />
          <StatTile label="7-day rate" value={`${stats.weeklyRate}%`} sub="Rolling completion" />
          <StatTile label="Total points" value={`${stats.totalPoints.toLocaleString()}`} sub={`Level ${stats.level} XP`} />
        </div>
      </div>

      {/* Horizontal 7-day selector */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {last7Days.map((d) => {
          const key = dateKey(d);
          const active = key === selectedDate;
          const dayDone = activeHabits.filter((h) => logMap.get(`${key}_${h.id}`)?.completed).length;
          const allDone = activeHabits.length > 0 && dayDone === activeHabits.length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDate(key)}
              className={`flex flex-col items-center justify-center min-w-[60px] flex-1 py-2.5 px-2 rounded-xl border transition cursor-pointer ${
                active
                  ? 'bg-zinc-950 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-950 border-zinc-950 dark:border-zinc-100'
                  : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/70'
              }`}
            >
              <span className={`text-[11px] font-medium ${active ? 'opacity-80' : 'text-zinc-500 dark:text-zinc-400'}`}>
                {isSameDay(d, new Date()) ? 'Today' : format(d, 'EEE')}
              </span>
              <span className="text-base font-bold font-mono tabular-nums mt-0.5">
                {format(d, 'd')}
              </span>
              <span
                className="w-5 h-1 rounded-full mt-1.5"
                style={{
                  backgroundColor: allDone
                    ? 'var(--accent)'
                    : dayDone > 0
                      ? active
                        ? 'rgba(16,185,129,0.55)'
                        : 'var(--heat-2)'
                      : active
                        ? 'rgba(161,161,170,0.35)'
                        : 'var(--heat-0)',
                }}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      {/* Checklist rows */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Daily checklist
          </h2>
          {logs.length < 15 && activeHabits.length > 0 && (
            <button
              type="button"
              onClick={onLoadSampleYear}
              className="flex items-center gap-1.5 text-xs font-medium accent-text hover:underline cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Populate 365-day demo history
            </button>
          )}
        </div>

        {activeHabits.length === 0 ? (
          <div className="p-10 text-center space-y-4">
            <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Start your first routine
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
              Add a customizable daily or weekly habit to light up your contribution heatmap and build your streak.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onNewHabit}
                className="px-4 py-2.5 rounded-lg accent-bg accent-bg-hover text-zinc-950 text-sm font-semibold transition cursor-pointer"
              >
                Create first habit
              </button>
              <button
                type="button"
                onClick={onLoadSampleYear}
                className="px-4 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                Load starter habits + sample year
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {activeHabits.map((habit) => {
              const log = logMap.get(`${selectedDate}_${habit.id}`);
              const currentCount = log?.count ?? 0;
              const completed = Boolean(log?.completed);
              const streaks = computeHabitStreaks(habit, logMap);
              const weeklyDone = getWeeklyProgress(habit, new Date(`${selectedDate}T12:00:00`), logMap);
              const targetDays = habit.cadence === 'daily' ? 7 : habit.weeklyTargetDays;

              return (
                <div
                  key={habit.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 transition"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onToggleHabit(habit, selectedDate)}
                      aria-label={completed ? `Mark ${habit.name} incomplete` : `Complete ${habit.name}`}
                      className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition duration-150 cursor-pointer active:scale-95 ${
                        completed
                          ? 'accent-bg text-zinc-950'
                          : 'border border-zinc-300 dark:border-zinc-600 hover:border-zinc-500 dark:hover:border-zinc-400 bg-white dark:bg-zinc-950'
                      }`}
                    >
                      {completed && <Check className="w-4 h-4 stroke-[2.75]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onToggleHabit(habit, selectedDate)}
                        className={`text-left text-sm font-semibold transition cursor-pointer ${
                          completed
                            ? 'text-zinc-400 dark:text-zinc-500 line-through'
                            : 'text-zinc-950 dark:text-zinc-50'
                        }`}
                      >
                        {habit.name}
                      </button>

                      {/* Zero-pill unboxed metadata */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                        <span>{habit.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {habit.cadence === 'daily'
                            ? 'Daily'
                            : `${weeklyDone}/${targetDays} this week`}
                        </span>
                        {habit.reminderTime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{habit.reminderTime}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">+{habit.points} XP</span>
                      </div>

                      {/* Subtle weekly progress bar */}
                      <div className="mt-2 flex items-center gap-2 max-w-[220px]">
                        <div className="h-1 flex-1 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{
                              width: `${Math.min(100, Math.round((weeklyDone / targetDays) * 100))}%`,
                              backgroundColor: 'var(--accent)',
                            }}
                          />
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500">
                          {weeklyDone}/{targetDays}w
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pl-10 sm:pl-0 shrink-0">
                    {/* Optional multi-unit counter */}
                    {habit.targetCount > 1 && (
                      <div className="flex items-center gap-1.5 border border-zinc-200 dark:border-zinc-700 rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() => onStepCount(habit, selectedDate, -1)}
                          aria-label={`Decrease ${habit.name}`}
                          className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="min-w-[44px] text-center text-xs font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                          {currentCount}/{habit.targetCount}
                        </span>
                        <button
                          type="button"
                          onClick={() => onStepCount(habit, selectedDate, 1)}
                          aria-label={`Increase ${habit.name}`}
                          className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Per-habit streak readout */}
                    <div
                      className="flex items-center gap-1 text-xs font-mono tabular-nums text-zinc-600 dark:text-zinc-400 min-w-[48px] justify-end"
                      title={`Best streak: ${streaks.best} days`}
                    >
                      <Flame className={`w-3.5 h-3.5 ${streaks.current > 0 ? 'accent-text' : 'text-zinc-300 dark:text-zinc-700'}`} />
                      <span>{streaks.current}d</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onEditHabit(habit)}
                      aria-label={`Edit ${habit.name}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

const StatTile: React.FC<{ label: string; value: string; sub: string }> = ({
  label,
  value,
  sub,
}) => (
  <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 flex flex-col justify-between">
    <div className="text-xs text-zinc-500 dark:text-zinc-400">{label}</div>
    <div className="text-2xl font-bold font-mono tabular-nums text-zinc-950 dark:text-zinc-50 mt-2">
      {value}
    </div>
    <div className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-1">{sub}</div>
  </div>
);
