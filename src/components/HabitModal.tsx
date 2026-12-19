import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  HABIT_CATEGORIES,
  type Habit,
  type HabitCadence,
  type HabitCategory,
} from '../types';

interface HabitModalProps {
  open: boolean;
  editingHabit: Habit | null;
  onClose: () => void;
  onSave: (data: Omit<Habit, 'id' | 'archived' | 'createdAt' | 'updatedAt'>, existingId?: string) => void;
  onDelete?: (habitId: string) => void;
}

export const HabitModal: React.FC<HabitModalProps> = ({
  open,
  editingHabit,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<HabitCategory>('Focus');
  const [cadence, setCadence] = useState<HabitCadence>('daily');
  const [targetCount, setTargetCount] = useState(1);
  const [unit, setUnit] = useState('');
  const [weeklyTargetDays, setWeeklyTargetDays] = useState(7);
  const [points, setPoints] = useState(15);
  const [reminderTime, setReminderTime] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingHabit) {
      setName(editingHabit.name);
      setCategory(editingHabit.category);
      setCadence(editingHabit.cadence);
      setTargetCount(editingHabit.targetCount);
      setUnit(editingHabit.unit ?? '');
      setWeeklyTargetDays(editingHabit.weeklyTargetDays);
      setPoints(editingHabit.points);
      setReminderTime(editingHabit.reminderTime ?? '');
    } else {
      setName('');
      setCategory('Focus');
      setCadence('daily');
      setTargetCount(1);
      setUnit('');
      setWeeklyTargetDays(7);
      setPoints(15);
      setReminderTime('');
    }
    setError('');
  }, [open, editingHabit]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a habit name.');
      return;
    }
    if (trimmed.length > 80) {
      setError('Habit name must be 80 characters or fewer.');
      return;
    }
    onSave(
      {
        name: trimmed,
        category,
        cadence,
        targetCount: Math.max(1, Math.min(100, Math.round(targetCount))),
        unit: unit.trim().slice(0, 24) || undefined,
        weeklyTargetDays: cadence === 'daily' ? 7 : Math.max(1, Math.min(7, weeklyTargetDays)),
        points: Math.max(5, Math.min(200, Math.round(points))),
        reminderTime: reminderTime ? reminderTime : undefined,
      },
      editingHabit?.id,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 max-h-[92vh] overflow-y-auto">
        <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <h2 id="habit-modal-title" className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            {editingHabit ? 'Edit habit' : 'New habit'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label htmlFor="habit-name" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Habit name
            </label>
            <input
              id="habit-name"
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Read 20 pages, Run 5km, Hydrate"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            {error && <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="habit-category" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Category
              </label>
              <select
                id="habit-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as HabitCategory)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                {HABIT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Goal cadence
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800">
                {(['daily', 'weekly'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setCadence(mode)}
                    className={`py-1.5 text-xs font-medium rounded-md transition cursor-pointer capitalize ${
                      cadence === mode
                        ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {cadence === 'weekly' && (
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="weekly-days" className="font-medium text-zinc-700 dark:text-zinc-300">
                  Target days per week
                </label>
                <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {weeklyTargetDays} days
                </span>
              </div>
              <input
                id="weekly-days"
                type="range"
                min={1}
                max={7}
                value={weeklyTargetDays}
                onChange={(e) => setWeeklyTargetDays(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="target-count" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Daily target count
              </label>
              <input
                id="target-count"
                type="number"
                min={1}
                max={100}
                value={targetCount}
                onChange={(e) => setTargetCount(Number(e.target.value))}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <div>
              <label htmlFor="target-unit" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Unit (optional)
              </label>
              <input
                id="target-unit"
                type="text"
                maxLength={24}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="pages, mins, cups"
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="habit-points" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                XP reward per day
              </label>
              <input
                id="habit-points"
                type="number"
                min={5}
                max={200}
                step={5}
                value={points}
                onChange={(e) => setPoints(Number(e.target.value))}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <div>
              <label htmlFor="habit-reminder" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Reminder time
              </label>
              <input
                id="habit-reminder"
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            {editingHabit && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingHabit.id);
                  onClose();
                }}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg accent-bg accent-bg-hover text-zinc-950 text-sm font-semibold transition cursor-pointer"
              >
                {editingHabit ? 'Save changes' : 'Create habit'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
