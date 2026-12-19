import React from 'react';
import { format, parseISO } from 'date-fns';
import { Check, X } from 'lucide-react';
import type { Habit, HabitLog, HeatmapDay } from '../types';

interface DayInspectorProps {
  day: HeatmapDay | null;
  habits: Habit[];
  logMap: Map<string, HabitLog>;
  onClose: () => void;
  onToggleHabitOnDate: (habit: Habit, date: string) => void;
}

export const DayInspectorModal: React.FC<DayInspectorProps> = ({
  day,
  habits,
  logMap,
  onClose,
  onToggleHabitOnDate,
}) => {
  if (!day) return null;
  const activeHabits = habits.filter((h) => !h.archived);
  const completedCount = activeHabits.filter((h) => logMap.get(`${day.date}_${h.id}`)?.completed).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              {format(parseISO(day.date), 'EEEE, MMM d, yyyy')}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
              {completedCount} of {activeHabits.length} completed · toggle to backfill
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close day inspector"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {activeHabits.length === 0 ? (
            <div className="p-6 text-sm text-zinc-500 dark:text-zinc-400 text-center">
              No active habits yet. Add a habit on Today to start logging.
            </div>
          ) : (
            activeHabits.map((h) => {
              const done = Boolean(logMap.get(`${day.date}_${h.id}`)?.completed);
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onToggleHabitOnDate(h, day.date)}
                  className="w-full flex items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition cursor-pointer min-h-[56px]"
                >
                  <div className="min-w-0">
                    <div className={`text-sm font-medium truncate ${done ? 'text-zinc-500 dark:text-zinc-400 line-through' : 'text-zinc-950 dark:text-zinc-50'}`}>
                      {h.name}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {h.category} · +{h.points} XP
                    </div>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition ${
                      done
                        ? 'accent-bg text-zinc-950'
                        : 'border border-zinc-300 dark:border-zinc-700'
                    }`}
                  >
                    {done && <Check className="w-4 h-4 stroke-[2.5]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="p-4 border-t border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-950 text-sm font-medium hover:opacity-90 transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
