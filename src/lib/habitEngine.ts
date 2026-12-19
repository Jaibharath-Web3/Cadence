import {
  eachDayOfInterval,
  format,
  parseISO,
  startOfWeek,
  subDays,
  isSameWeek,
} from 'date-fns';
import type {
  BadgeDef,
  BackupPayload,
  Habit,
  HabitLog,
  HeatmapDay,
  UserPreferences,
} from '../types';

export function todayKey(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function dateKey(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function buildLogMap(logs: HabitLog[]): Map<string, HabitLog> {
  const map = new Map<string, HabitLog>();
  for (const log of logs) {
    map.set(`${log.date}_${log.habitId}`, log);
  }
  return map;
}

export function isHabitCompletedOnDate(
  habitId: string,
  date: string,
  logMap: Map<string, HabitLog>,
): boolean {
  const log = logMap.get(`${date}_${habitId}`);
  return Boolean(log && log.completed);
}

export function getWeeklyProgress(
  habit: Habit,
  refDate: Date,
  logMap: Map<string, HabitLog>,
): number {
  const weekStart = startOfWeek(refDate, { weekStartsOn: 1 });
  let done = 0;
  for (let i = 0; i < 7; i++) {
    const key = dateKey(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i));
    if (isHabitCompletedOnDate(habit.id, key, logMap)) done++;
  }
  return done;
}

export function computeHabitStreaks(
  habit: Habit,
  logMap: Map<string, HabitLog>,
): { current: number; best: number } {
  const today = new Date();
  let current = 0;
  let best = 0;
  let running = 0;

  // Scan last 365 days ascending for best streak
  for (let i = 364; i >= 0; i--) {
    const key = dateKey(subDays(today, i));
    if (isHabitCompletedOnDate(habit.id, key, logMap)) {
      running++;
      if (running > best) best = running;
    } else {
      running = 0;
    }
  }

  // Current streak: allow today incomplete without breaking yesterday's active streak
  let startOffset = isHabitCompletedOnDate(habit.id, dateKey(today), logMap) ? 0 : 1;
  for (let i = startOffset; i < 365; i++) {
    const key = dateKey(subDays(today, i));
    if (isHabitCompletedOnDate(habit.id, key, logMap)) {
      current++;
    } else {
      break;
    }
  }

  return { current, best };
}

export function computeGlobalStats(habits: Habit[], logs: HabitLog[]) {
  const activeHabits = habits.filter((h) => !h.archived);
  const logMap = buildLogMap(logs);
  const today = new Date();
  const tKey = dateKey(today);

  const completedToday = activeHabits.filter((h) =>
    isHabitCompletedOnDate(h.id, tKey, logMap),
  ).length;

  // Global streak = consecutive days with >= 1 completed habit (or >= 50% if desired; >= 1 is motivating)
  const hasAnyOnDate = (dKey: string) =>
    activeHabits.some((h) => isHabitCompletedOnDate(h.id, dKey, logMap));

  let currentStreak = 0;
  const offset = hasAnyOnDate(tKey) ? 0 : 1;
  for (let i = offset; i < 365; i++) {
    if (hasAnyOnDate(dateKey(subDays(today, i)))) currentStreak++;
    else break;
  }

  let bestStreak = 0;
  let run = 0;
  for (let i = 364; i >= 0; i--) {
    if (hasAnyOnDate(dateKey(subDays(today, i)))) {
      run++;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 0;
    }
  }

  const totalCheckIns = logs.filter((l) => l.completed).length;
  const basePoints = logs.reduce((sum, l) => sum + (l.completed ? l.pointsEarned : 0), 0);
  const streakBonus = bestStreak * 10;
  const totalPoints = basePoints + streakBonus;

  // Weekly completion rate (last 7 days)
  const weeklyRate = computeCompletionRateForWindow(activeHabits, logMap, 7);
  const monthlyRate = computeCompletionRateForWindow(activeHabits, logMap, 30);

  // Level system: Level N starts at (N-1)^2 * 100 XP
  const level = Math.floor(Math.sqrt(totalPoints / 120)) + 1;
  const currentLevelXP = (level - 1) * (level - 1) * 120;
  const nextLevelXP = level * level * 120;
  const levelProgress =
    nextLevelXP > currentLevelXP
      ? Math.min(100, Math.round(((totalPoints - currentLevelXP) / (nextLevelXP - currentLevelXP)) * 100))
      : 100;

  return {
    activeCount: activeHabits.length,
    completedToday,
    todayRate: activeHabits.length > 0 ? Math.round((completedToday / activeHabits.length) * 100) : 0,
    currentStreak,
    bestStreak,
    totalCheckIns,
    totalPoints,
    weeklyRate,
    monthlyRate,
    level,
    levelProgress,
    nextLevelXP,
  };
}

export function computeCompletionRateForWindow(
  activeHabits: Habit[],
  logMap: Map<string, HabitLog>,
  days: number,
): number {
  if (activeHabits.length === 0) return 0;
  const today = new Date();
  let completed = 0;
  const totalPossible = activeHabits.length * days;
  for (let i = 0; i < days; i++) {
    const key = dateKey(subDays(today, i));
    for (const h of activeHabits) {
      if (isHabitCompletedOnDate(h.id, key, logMap)) completed++;
    }
  }
  return Math.round((completed / totalPossible) * 100);
}

export function buildYearHeatmap(habits: Habit[], logs: HabitLog[]): HeatmapDay[] {
  const activeHabits = habits.filter((h) => !h.archived);
  const logMap = buildLogMap(logs);
  const end = new Date();
  const start = subDays(end, 364);
  const days = eachDayOfInterval({ start, end });

  return days.map((d) => {
    const key = dateKey(d);
    let completedCount = 0;
    let points = 0;
    for (const h of activeHabits) {
      const log = logMap.get(`${key}_${h.id}`);
      if (log?.completed) {
        completedCount++;
        points += log.pointsEarned;
      }
    }
    const totalScheduled = activeHabits.length;
    const percentage = totalScheduled > 0 ? Math.round((completedCount / totalScheduled) * 100) : 0;
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (completedCount > 0) {
      if (percentage >= 90) level = 4;
      else if (percentage >= 65) level = 3;
      else if (percentage >= 35) level = 2;
      else level = 1;
    }
    return {
      date: key,
      completedCount,
      totalScheduled,
      percentage,
      level,
      points,
    };
  });
}

export function buildTrendSeries(
  habits: Habit[],
  logs: HabitLog[],
  windowDays: 7 | 30 | 90 | 365,
): Array<{ label: string; date: string; rate: number; movingAvg: number; completed: number }> {
  const activeHabits = habits.filter((h) => !h.archived);
  const logMap = buildLogMap(logs);
  const today = new Date();

  const dailyPoints: Array<{ date: string; rate: number; completed: number }> = [];
  for (let i = windowDays - 1; i >= 0; i--) {
    const d = subDays(today, i);
    const key = dateKey(d);
    let completed = 0;
    for (const h of activeHabits) {
      if (isHabitCompletedOnDate(h.id, key, logMap)) completed++;
    }
    const rate = activeHabits.length > 0 ? Math.round((completed / activeHabits.length) * 100) : 0;
    dailyPoints.push({ date: key, rate, completed });
  }

  // Bucket into crisp points for 90D / 365D so charts remain legible
  if (windowDays === 365) {
    const buckets: Array<{ label: string; date: string; rate: number; movingAvg: number; completed: number }> = [];
    for (let i = 0; i < dailyPoints.length; i += 30) {
      const slice = dailyPoints.slice(i, i + 30);
      const avg = Math.round(slice.reduce((s, p) => s + p.rate, 0) / slice.length);
      const totalC = slice.reduce((s, p) => s + p.completed, 0);
      const dt = parseISO(slice[slice.length - 1].date);
      buckets.push({
        label: format(dt, 'MMM'),
        date: slice[slice.length - 1].date,
        rate: avg,
        movingAvg: avg,
        completed: totalC,
      });
    }
    return buckets;
  }

  const maWindow = windowDays === 7 ? 3 : 7;
  return dailyPoints.map((pt, idx) => {
    const slice = dailyPoints.slice(Math.max(0, idx - maWindow + 1), idx + 1);
    const movingAvg = Math.round(slice.reduce((s, p) => s + p.rate, 0) / slice.length);
    const dt = parseISO(pt.date);
    return {
      label: windowDays === 7 ? format(dt, 'EEE') : format(dt, 'MMM d'),
      date: pt.date,
      rate: pt.rate,
      movingAvg,
      completed: pt.completed,
    };
  });
}

export function buildDayOfWeekAnalytics(habits: Habit[], logs: HabitLog[]) {
  const activeHabits = habits.filter((h) => !h.archived);
  const logMap = buildLogMap(logs);
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const totals = Array(7).fill(0);
  const possible = Array(7).fill(0);
  const today = new Date();

  for (let i = 0; i < 84; i++) {
    const d = subDays(today, i);
    const key = dateKey(d);
    const jsDay = d.getDay(); // 0=Sun
    const idx = jsDay === 0 ? 6 : jsDay - 1;
    possible[idx] += activeHabits.length;
    for (const h of activeHabits) {
      if (isHabitCompletedOnDate(h.id, key, logMap)) totals[idx]++;
    }
  }

  return labels.map((day, idx) => ({
    day,
    rate: possible[idx] > 0 ? Math.round((totals[idx] / possible[idx]) * 100) : 0,
    completed: totals[idx],
  }));
}

export function buildBadges(habits: Habit[], logs: HabitLog[]): BadgeDef[] {
  const stats = computeGlobalStats(habits, logs);
  const logMap = buildLogMap(logs);
  const today = new Date();
  const activeHabits = habits.filter((h) => !h.archived);

  // Check if user ever hit a perfect week (all active habits completed every day or weekly goal met)
  let perfectWeekDone = false;
  if (activeHabits.length >= 2) {
    let allMet = true;
    for (const h of activeHabits) {
      const weeklyDone = getWeeklyProgress(h, today, logMap);
      const req = h.cadence === 'weekly' ? h.weeklyTargetDays : 5;
      if (weeklyDone < req) {
        allMet = false;
        break;
      }
    }
    perfectWeekDone = allMet;
  }

  const morningCount = logs.filter((l) => {
    if (!l.completed) return false;
    const h = habits.find((item) => item.id === l.habitId);
    if (!h?.reminderTime) return false;
    return Number(h.reminderTime.split(':')[0]) < 9;
  }).length;

  const pct = (val: number, goal: number) => Math.min(100, Math.round((val / goal) * 100));

  return [
    {
      id: 'first-step',
      title: 'First Step',
      description: 'Complete your very first habit check-in.',
      requirement: '1 check-in',
      unlocked: stats.totalCheckIns >= 1,
      progress: pct(stats.totalCheckIns, 1),
      metricLabel: `${Math.min(stats.totalCheckIns, 1)} / 1`,
    },
    {
      id: 'week-streak',
      title: 'Seven-Day Rhythm',
      description: 'Maintain an active streak for 7 straight days.',
      requirement: '7-day streak',
      unlocked: stats.bestStreak >= 7,
      progress: pct(stats.bestStreak, 7),
      metricLabel: `${Math.min(stats.bestStreak, 7)} / 7 days`,
    },
    {
      id: 'thirty-day',
      title: 'Iron Habit',
      description: 'Reach a 30-day best streak across any routine.',
      requirement: '30-day streak',
      unlocked: stats.bestStreak >= 30,
      progress: pct(stats.bestStreak, 30),
      metricLabel: `${Math.min(stats.bestStreak, 30)} / 30 days`,
    },
    {
      id: 'century-club',
      title: 'Century Log',
      description: 'Record 100 total completed habit check-ins.',
      requirement: '100 check-ins',
      unlocked: stats.totalCheckIns >= 100,
      progress: pct(stats.totalCheckIns, 100),
      metricLabel: `${Math.min(stats.totalCheckIns, 100)} / 100`,
    },
    {
      id: 'perfect-week',
      title: 'Balanced Week',
      description: 'Hit every active habit target within the current week.',
      requirement: 'All targets met',
      unlocked: perfectWeekDone,
      progress: perfectWeekDone ? 100 : Math.min(95, stats.weeklyRate),
      metricLabel: `${stats.weeklyRate}% this week`,
    },
    {
      id: 'early-riser',
      title: 'Morning Anchor',
      description: 'Log 10 completions for habits scheduled before 09:00.',
      requirement: '10 morning logs',
      unlocked: morningCount >= 10,
      progress: pct(morningCount, 10),
      metricLabel: `${Math.min(morningCount, 10)} / 10`,
    },
    {
      id: 'xp-titan',
      title: 'Point Milestone',
      description: 'Accumulate 1,000 total XP points from consistent logs.',
      requirement: '1,000 XP',
      unlocked: stats.totalPoints >= 1000,
      progress: pct(stats.totalPoints, 1000),
      metricLabel: `${Math.min(stats.totalPoints, 1000)} / 1,000 XP`,
    },
    {
      id: 'consistency-90',
      title: 'Quarterly Focus',
      description: 'Reach a 60-day best streak or 250 total completions.',
      requirement: '60d streak or 250 logs',
      unlocked: stats.bestStreak >= 60 || stats.totalCheckIns >= 250,
      progress: Math.max(pct(stats.bestStreak, 60), pct(stats.totalCheckIns, 250)),
      metricLabel: `${Math.min(stats.totalCheckIns, 250)} / 250`,
    },
  ];
}

export function getHabitReliabilityList(habits: Habit[], logs: HabitLog[]) {
  const activeHabits = habits.filter((h) => !h.archived);
  const logMap = buildLogMap(logs);
  const today = new Date();
  return activeHabits
    .map((h) => {
      let done30 = 0;
      for (let i = 0; i < 30; i++) {
        if (isHabitCompletedOnDate(h.id, dateKey(subDays(today, i)), logMap)) done30++;
      }
      const target30 = h.cadence === 'weekly' ? Math.round((h.weeklyTargetDays / 7) * 30) : 30;
      const rate = target30 > 0 ? Math.min(100, Math.round((done30 / target30) * 100)) : 0;
      const streaks = computeHabitStreaks(h, logMap);
      return {
        habit: h,
        done30,
        rate,
        currentStreak: streaks.current,
        bestStreak: streaks.best,
      };
    })
    .sort((a, b) => b.rate - a.rate);
}

export function exportHabitsToCSV(habits: Habit[], logs: HabitLog[]): string {
  const habitById = new Map(habits.map((h) => [h.id, h]));
  const escape = (val: string | number | boolean) => {
    const str = String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows: string[] = [
    ['date', 'habit_name', 'category', 'cadence', 'count', 'target', 'completed', 'points_earned'].join(','),
  ];

  const sorted = [...logs].sort((a, b) => b.date.localeCompare(a.date));
  for (const log of sorted) {
    const h = habitById.get(log.habitId);
    rows.push(
      [
        escape(log.date),
        escape(h?.name ?? log.habitId),
        escape(h?.category ?? 'Lifestyle'),
        escape(h?.cadence ?? 'daily'),
        escape(log.count),
        escape(h?.targetCount ?? 1),
        escape(log.completed),
        escape(log.pointsEarned),
      ].join(','),
    );
  }

  return rows.join('\n');
}

export function createBackupJSON(
  preferences: UserPreferences,
  habits: Habit[],
  logs: HabitLog[],
): string {
  const payload: BackupPayload = {
    app: 'Cadence',
    version: 1,
    exportedAt: new Date().toISOString(),
    preferences,
    habits,
    logs,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJSON(raw: string): BackupPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<BackupPayload>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Array.isArray(parsed.habits) || !Array.isArray(parsed.logs)) return null;
    return {
      app: 'Cadence',
      version: 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      preferences: parsed.preferences ?? {
        displayName: 'Cadence Member',
        plan: 'free',
        themeAccent: 'emerald',
        darkMode: false,
        reminderEnabled: false,
      },
      habits: parsed.habits,
      logs: parsed.logs,
    };
  } catch {
    return null;
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getStarterHabits(): Habit[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'starter-water',
      name: 'Morning Hydration',
      category: 'Health',
      cadence: 'daily',
      targetCount: 1,
      unit: 'bottle',
      weeklyTargetDays: 7,
      points: 10,
      reminderTime: '07:30',
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'starter-deep-work',
      name: 'Deep Focus Block',
      category: 'Focus',
      cadence: 'daily',
      targetCount: 2,
      unit: 'sessions',
      weeklyTargetDays: 5,
      points: 25,
      reminderTime: '09:00',
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'starter-move',
      name: '30-Minute Walk or Run',
      category: 'Fitness',
      cadence: 'daily',
      targetCount: 1,
      unit: 'workout',
      weeklyTargetDays: 6,
      points: 20,
      reminderTime: '17:30',
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'starter-read',
      name: 'Read Non-Fiction',
      category: 'Learning',
      cadence: 'daily',
      targetCount: 20,
      unit: 'pages',
      weeklyTargetDays: 7,
      points: 15,
      reminderTime: '21:00',
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

/** Deterministic sample history loader triggered explicitly by user to preview a full-year heatmap */
export function generateSampleYearLogs(habits: Habit[]): HabitLog[] {
  const today = new Date();
  const logs: HabitLog[] = [];
  const now = today.toISOString();

  // Simple deterministic LCG so preview stays tasteful & repeatable
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 364; i >= 0; i--) {
    const d = subDays(today, i);
    const key = dateKey(d);
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
    const isRecentStreak = i <= 11;

    for (const h of habits) {
      if (h.archived) continue;
      // Gently increase consistency over recent months
      const recencyBoost = (365 - i) / 900;
      const baseChance = isWeekend ? 0.56 : 0.68;
      const hit = isRecentStreak ? rand() < 0.85 : rand() < Math.min(0.92, baseChance + recencyBoost);
      if (hit || (i === 0 && isSameWeek(d, today))) {
        if (!hit && i === 0) continue;
        logs.push({
          id: `${key}_${h.id}`,
          habitId: h.id,
          date: key,
          count: h.targetCount,
          completed: true,
          pointsEarned: h.points,
          updatedAt: now,
        });
      }
    }
  }
  return logs;
}
