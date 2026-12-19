export type HabitCategory =
  | 'Health'
  | 'Focus'
  | 'Fitness'
  | 'Learning'
  | 'Mindfulness'
  | 'Lifestyle';

export type HabitCadence = 'daily' | 'weekly';

export type PlanTier = 'free' | 'pro';

export type ThemeAccent = 'emerald' | 'cobalt' | 'amber' | 'violet' | 'rose';

export type ViewId = 'today' | 'trends' | 'compete' | 'support' | 'blueprint' | 'settings';

export interface Habit {
  id: string;
  name: string;
  category: HabitCategory;
  cadence: HabitCadence;
  targetCount: number;
  unit?: string;
  weeklyTargetDays: number; // 1..7
  points: number; // 5..200
  reminderTime?: string; // HH:mm
  archived: boolean;
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export interface HabitLog {
  id: string; // `${date}_${habitId}`
  habitId: string;
  date: string; // yyyy-MM-dd
  count: number;
  completed: boolean;
  pointsEarned: number;
  updatedAt: string; // ISO
}

export interface UserPreferences {
  displayName: string;
  plan: PlanTier;
  themeAccent: ThemeAccent;
  darkMode: boolean;
  reminderEnabled: boolean;
}

export interface LeaderboardEntry {
  ownerId: string;
  displayName: string;
  totalPoints: number;
  currentStreak: number;
  bestStreak: number;
  weeklyRate: number;
  plan: PlanTier;
  updatedAt: string;
  isCurrentUser?: boolean;
}

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  requirement: string;
  unlocked: boolean;
  progress: number; // 0..100
  metricLabel: string;
}

export interface HeatmapDay {
  date: string; // yyyy-MM-dd
  completedCount: number;
  totalScheduled: number;
  percentage: number; // 0..100
  level: 0 | 1 | 2 | 3 | 4;
  points: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  isError?: boolean;
}

export interface BackupPayload {
  app: 'Cadence';
  version: 1;
  exportedAt: string;
  preferences: UserPreferences;
  habits: Habit[];
  logs: HabitLog[];
}

export const FREE_HABIT_LIMIT = 5;

export const HABIT_CATEGORIES: HabitCategory[] = [
  'Health',
  'Focus',
  'Fitness',
  'Learning',
  'Mindfulness',
  'Lifestyle',
];
