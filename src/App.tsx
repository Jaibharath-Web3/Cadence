import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  LogIn,
  MessageSquare,
  Moon,
  Settings,
  Sun,
  Trophy,
} from 'lucide-react';
import {
  auth,
  deleteHabitFromCloud,
  fetchLeaderboard,
  fetchUserCloudState,
  publishLeaderboardEntry,
  saveHabitToCloud,
  saveLogToCloud,
  saveProfileToCloud,
  signInWithGoogle,
  signOutUser,
  syncSnapshotToCloud,
  testConnection,
} from './lib/firebase';
import {
  buildBadges,
  buildLogMap,
  computeGlobalStats,
  createBackupJSON,
  downloadTextFile,
  exportHabitsToCSV,
  generateSampleYearLogs,
  getStarterHabits,
  parseBackupJSON,
  todayKey,
} from './lib/habitEngine';
import { TodayView } from './components/TodayView';
import { TrendsView } from './components/TrendsView';
import { CompeteView } from './components/CompeteView';
import { SupportView } from './components/SupportView';
import { BlueprintView } from './components/BlueprintView';
import { SettingsView } from './components/SettingsView';
import { HabitModal } from './components/HabitModal';
import { DayInspectorModal } from './components/DayInspectorModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  FREE_HABIT_LIMIT,
  type Habit,
  type HabitLog,
  type HeatmapDay,
  type LeaderboardEntry,
  type UserPreferences,
  type ViewId,
} from './types';

const LS_HABITS = 'cadence_habits_v1';
const LS_LOGS = 'cadence_logs_v1';
const LS_PREFS = 'cadence_prefs_v1';

const DEFAULT_PREFS: UserPreferences = {
  displayName: 'Cadence Member',
  plan: 'free',
  themeAccent: 'emerald',
  darkMode: false,
  reminderEnabled: false,
};

function readInitialView(): ViewId {
  if (typeof window === 'undefined') return 'today';
  const param = new URLSearchParams(window.location.search).get('view');
  if (
    param === 'today' ||
    param === 'trends' ||
    param === 'compete' ||
    param === 'support' ||
    param === 'blueprint' ||
    param === 'settings'
  ) {
    return param;
  }
  return 'today';
}

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const NAV_ITEMS: Array<{ id: ViewId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'today', label: 'Today', icon: CheckCircle2 },
  { id: 'trends', label: 'Trends', icon: BarChart3 },
  { id: 'compete', label: 'Compete', icon: Trophy },
  { id: 'support', label: 'Support', icon: MessageSquare },
  { id: 'blueprint', label: 'Blueprint', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [view, setView] = useState<ViewId>(readInitialView);
  const [selectedDate, setSelectedDate] = useState<string>(todayKey());

  const [habits, setHabits] = useState<Habit[]>(() =>
    loadJSON<Habit[]>(LS_HABITS, getStarterHabits()),
  );
  const [logs, setLogs] = useState<HabitLog[]>(() => loadJSON<HabitLog[]>(LS_LOGS, []));
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    loadJSON<UserPreferences>(LS_PREFS, DEFAULT_PREFS),
  );

  // Firebase Auth & Sync state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

  // Leaderboard state
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);

  // Modals & UI feedback
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [inspectedDay, setInspectedDay] = useState<HeatmapDay | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const lastReminderMinute = useRef<string>('');

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Persist locally
  useEffect(() => {
    try {
      localStorage.setItem(LS_HABITS, JSON.stringify(habits));
    } catch {
      // Storage full
    }
  }, [habits]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_LOGS, JSON.stringify(logs));
    } catch {
      // Storage full
    }
  }, [logs]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_PREFS, JSON.stringify(preferences));
    } catch {
      // Storage full
    }
  }, [preferences]);

  // Apply Dark Mode & Pro Theme Accent CSS tokens
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', preferences.darkMode);
    root.setAttribute('data-accent', preferences.themeAccent);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', preferences.darkMode ? '#09090b' : '#fafafa');
    }
  }, [preferences.darkMode, preferences.themeAccent]);

  // Startup Firestore connectivity test & Auth listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setSyncStatus('local');
        setLeaderboard([]);
        return;
      }

      setSyncStatus('syncing');
      try {
        const cloud = await fetchUserCloudState(nextUser.uid);
        if (cloud.preferences) {
          setPreferences(cloud.preferences);
        } else if (nextUser.displayName) {
          setPreferences((prev) => ({
            ...prev,
            displayName: prev.displayName === 'Cadence Member' ? nextUser.displayName!.slice(0, 60) : prev.displayName,
          }));
        }

        if (cloud.habits.length > 0) {
          setHabits(cloud.habits);
          setLogs(cloud.logs);
        }
        setSyncStatus('synced');
        setLastSyncAt(new Date().toISOString());
      } catch (err) {
        console.error('Cloud load failed:', err);
        setSyncStatus('error');
      }
    });
    return unsub;
  }, []);

  const stats = useMemo(() => computeGlobalStats(habits, logs), [habits, logs]);
  const badges = useMemo(() => buildBadges(habits, logs), [habits, logs]);
  const logMap = useMemo(() => buildLogMap(logs), [logs]);

  const loadLeaderboardData = useCallback(async () => {
    if (!auth.currentUser) return;
    setLeaderboardLoading(true);
    setLeaderboardError(null);
    try {
      const rows = await fetchLeaderboard(auth.currentUser.uid);
      setLeaderboard(rows);
    } catch (err) {
      setLeaderboardError(
        err instanceof Error ? 'Unable to load leaderboard right now.' : 'Leaderboard error.',
      );
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'compete' && authReady && user) {
      loadLeaderboardData();
    }
  }, [view, authReady, user, loadLeaderboardData]);

  // In-tab reminder checker (fires Notification once per scheduled minute)
  useEffect(() => {
    if (!preferences.reminderEnabled) return;
    const interval = window.setInterval(() => {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      if (hhmm === lastReminderMinute.current) return;
      const tKey = todayKey();
      const due = habits.filter(
        (h) => !h.archived && h.reminderTime === hhmm && !logMap.get(`${tKey}_${h.id}`)?.completed,
      );
      if (due.length > 0) {
        lastReminderMinute.current = hhmm;
        new Notification('Cadence Habit Reminder', {
          body: `Time for: ${due.map((h) => h.name).join(', ')}`,
          icon: '/pwa-192x192.png',
        });
      }
    }, 30000);
    return () => window.clearInterval(interval);
  }, [preferences.reminderEnabled, habits, logMap]);

  const handleUpdatePrefs = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        if (user) {
          saveProfileToCloud(user, next).catch(() => setSyncStatus('error'));
        }
        return next;
      });
    },
    [user],
  );

  const handleSignIn = async () => {
    try {
      const signedInUser = await signInWithGoogle();
      notify(`Signed in as ${signedInUser.displayName || signedInUser.email}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled';
      if (!msg.includes('popup-closed-by-user')) {
        notify('Google Sign-In failed. Please allow popups and try again.');
      }
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    notify('Signed out. Local copy kept safely on this device.');
  };

  const handleCloudSyncNow = async () => {
    if (!user) return;
    setSyncStatus('syncing');
    try {
      await syncSnapshotToCloud(user, preferences, habits, logs);
      await publishLeaderboardEntry(user.uid, {
        displayName: preferences.displayName || user.displayName || 'Cadence Member',
        totalPoints: stats.totalPoints,
        currentStreak: stats.currentStreak,
        bestStreak: stats.bestStreak,
        weeklyRate: stats.weeklyRate,
        plan: preferences.plan,
      });
      setSyncStatus('synced');
      setLastSyncAt(new Date().toISOString());
      notify('Cloud sync complete.');
    } catch {
      setSyncStatus('error');
      notify('Cloud sync encountered an error. Check connection.');
    }
  };

  const handlePublishScore = async () => {
    if (!user) return;
    try {
      await publishLeaderboardEntry(user.uid, {
        displayName: preferences.displayName || user.displayName || 'Cadence Member',
        totalPoints: stats.totalPoints,
        currentStreak: stats.currentStreak,
        bestStreak: stats.bestStreak,
        weeklyRate: stats.weeklyRate,
        plan: preferences.plan,
      });
      await loadLeaderboardData();
      notify('Leaderboard score updated.');
    } catch {
      notify('Failed to sync leaderboard score.');
    }
  };

  const handleToggleHabit = useCallback(
    (habit: Habit, date: string) => {
      const id = `${date}_${habit.id}`;
      const existing = logMap.get(id);
      const nextCompleted = !existing?.completed;
      const nextLog: HabitLog = {
        id,
        habitId: habit.id,
        date,
        count: nextCompleted ? habit.targetCount : 0,
        completed: nextCompleted,
        pointsEarned: nextCompleted ? habit.points : 0,
        updatedAt: new Date().toISOString(),
      };

      setLogs((prev) => {
        const idx = prev.findIndex((l) => l.id === id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = nextLog;
          return copy;
        }
        return [...prev, nextLog];
      });

      if (nextCompleted) {
        notify(`${habit.name} complete · +${habit.points} XP`);
      }

      if (user) {
        saveLogToCloud(user.uid, nextLog).catch(() => setSyncStatus('error'));
      }
    },
    [logMap, notify, user],
  );

  const handleStepCount = useCallback(
    (habit: Habit, date: string, delta: number) => {
      const id = `${date}_${habit.id}`;
      const existing = logMap.get(id);
      const current = existing?.count ?? 0;
      const nextCount = Math.max(0, Math.min(habit.targetCount * 2, current + delta));
      const completed = nextCount >= habit.targetCount;
      const nextLog: HabitLog = {
        id,
        habitId: habit.id,
        date,
        count: nextCount,
        completed,
        pointsEarned: completed ? habit.points : 0,
        updatedAt: new Date().toISOString(),
      };

      setLogs((prev) => {
        const idx = prev.findIndex((l) => l.id === id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = nextLog;
          return copy;
        }
        return [...prev, nextLog];
      });

      if (!existing?.completed && completed) {
        notify(`${habit.name} goal reached · +${habit.points} XP`);
      }

      if (user) {
        saveLogToCloud(user.uid, nextLog).catch(() => setSyncStatus('error'));
      }
    },
    [logMap, notify, user],
  );

  const handleSaveHabit = (
    data: Omit<Habit, 'id' | 'archived' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    const now = new Date().toISOString();
    if (existingId) {
      let updated: Habit | null = null;
      setHabits((prev) =>
        prev.map((h) => {
          if (h.id !== existingId) return h;
          updated = { ...h, ...data, updatedAt: now };
          return updated;
        }),
      );
      if (user && updated) {
        saveHabitToCloud(user.uid, updated).catch(() => setSyncStatus('error'));
      }
      notify('Habit updated.');
      return;
    }

    const activeCount = habits.filter((h) => !h.archived).length;
    if (preferences.plan === 'free' && activeCount >= FREE_HABIT_LIMIT) {
      notify('Free plan supports up to 5 habits. Switch to Pro for unlimited.');
      return;
    }

    const created: Habit = {
      ...data,
      id: `h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    setHabits((prev) => [...prev, created]);
    if (user) {
      saveHabitToCloud(user.uid, created).catch(() => setSyncStatus('error'));
    }
    notify(`Added "${created.name}".`);
  };

  const handleDeleteHabit = (habitId: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== habitId));
    setLogs((prev) => prev.filter((l) => l.habitId !== habitId));
    if (user) {
      deleteHabitFromCloud(user.uid, habitId).catch(() => setSyncStatus('error'));
    }
    notify('Habit removed.');
  };

  const handleLoadSampleYear = () => {
    const active = habits.filter((h) => !h.archived);
    const baseHabits = active.length > 0 ? habits : getStarterHabits();
    if (active.length === 0) setHabits(baseHabits);
    const sample = generateSampleYearLogs(baseHabits);
    setLogs(sample);
    notify('Loaded 365-day demo history. Click any heatmap square to inspect.');
  };

  const handleUpgradeToPro = () => {
    handleUpdatePrefs({ plan: 'pro' });
    notify('Pro preview unlocked — custom themes, unlimited habits, and advanced analytics active.');
  };

  const handleExportCSV = () => {
    const csv = exportHabitsToCSV(habits, logs);
    downloadTextFile(`cadence-habits-${todayKey()}.csv`, csv, 'text/csv;charset=utf-8');
    notify('Exported habit log CSV.');
  };

  const handleExportJSON = () => {
    const json = createBackupJSON(preferences, habits, logs);
    downloadTextFile(`cadence-backup-${todayKey()}.json`, json, 'application/json');
    notify('Downloaded full JSON backup.');
  };

  const handleImportJSON = (raw: string) => {
    const parsed = parseBackupJSON(raw);
    if (!parsed) {
      notify('Invalid backup file format.');
      return;
    }
    setHabits(parsed.habits);
    setLogs(parsed.logs);
    setPreferences((prev) => ({ ...prev, ...parsed.preferences }));
    notify(`Restored ${parsed.habits.length} habits and ${parsed.logs.length} logs.`);
  };

  const mobileTabs: ViewId[] = ['today', 'trends', 'compete', 'support', 'settings'];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 flex">
      {/* Desktop Left Sidebar (240px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-6">
        <div className="flex items-center justify-between px-2 mb-8">
          <button
            type="button"
            onClick={() => setView('today')}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50 cursor-pointer whitespace-nowrap"
          >
            <img src="/icon.svg" alt="" className="w-7 h-7 rounded-lg" />
            <span>Cadence</span>
          </button>
          <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            {preferences.plan}
          </span>
        </div>

        <nav className="space-y-1 flex-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-zinc-100 dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 hover:text-zinc-950 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'accent-text' : ''}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
          <PWAInstallButton />

          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => handleUpdatePrefs({ darkMode: !preferences.darkMode })}
              className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition cursor-pointer"
            >
              {preferences.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{preferences.darkMode ? 'Light' : 'Dark'}</span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => setView('settings')}
                className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 truncate max-w-[115px] cursor-pointer"
                title={user.email || ''}
              >
                {preferences.displayName}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="flex items-center gap-1.5 text-xs font-medium accent-text hover:underline cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign in
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-60 flex flex-col min-h-screen w-full">
        {/* Mobile compact sticky header (56px) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 flex items-center justify-between px-4 border-b border-zinc-200 dark:border-zinc-800 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setView('today')}
            className="flex items-center gap-2 text-base font-bold tracking-tight text-zinc-950 dark:text-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img src="/icon.svg" alt="" className="w-6 h-6 rounded-md" />
            <span>Cadence</span>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setView('blueprint')}
              aria-label="Open Rust and Play Store Blueprint"
              className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg transition cursor-pointer ${
                view === 'blueprint'
                  ? 'accent-text bg-zinc-100 dark:bg-zinc-900'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              }`}
            >
              <BookOpen className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleUpdatePrefs({ darkMode: !preferences.darkMode })}
              aria-label="Toggle dark mode"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
            >
              {preferences.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 pb-24 lg:pb-12">
          {view === 'today' && (
            <TodayView
              habits={habits}
              logs={logs}
              selectedDate={selectedDate}
              plan={preferences.plan}
              stats={stats}
              onSelectDate={setSelectedDate}
              onToggleHabit={handleToggleHabit}
              onStepCount={handleStepCount}
              onNewHabit={() => {
                setEditingHabit(null);
                setHabitModalOpen(true);
              }}
              onEditHabit={(habit) => {
                setEditingHabit(habit);
                setHabitModalOpen(true);
              }}
              onLoadSampleYear={handleLoadSampleYear}
              onUpgradeToPro={handleUpgradeToPro}
            />
          )}

          {view === 'trends' && (
            <TrendsView
              habits={habits}
              logs={logs}
              plan={preferences.plan}
              darkMode={preferences.darkMode}
              onSelectHeatmapDay={setInspectedDay}
              onUpgradeToPro={handleUpgradeToPro}
            />
          )}

          {view === 'compete' && (
            <CompeteView
              isSignedIn={Boolean(user)}
              displayName={preferences.displayName}
              plan={preferences.plan}
              stats={stats}
              badges={badges}
              leaderboard={leaderboard}
              leaderboardLoading={leaderboardLoading}
              leaderboardError={leaderboardError}
              onRefreshLeaderboard={loadLeaderboardData}
              onPublishScore={handlePublishScore}
              onSignIn={handleSignIn}
            />
          )}

          {view === 'support' && <SupportView />}

          {view === 'blueprint' && <BlueprintView />}

          {view === 'settings' && (
            <SettingsView
              preferences={preferences}
              habits={habits}
              logs={logs}
              userEmail={user?.email ?? null}
              isSignedIn={Boolean(user)}
              syncStatus={syncStatus}
              lastSyncAt={lastSyncAt}
              stats={stats}
              onUpdatePrefs={handleUpdatePrefs}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onCloudSyncNow={handleCloudSyncNow}
              onExportCSV={handleExportCSV}
              onExportJSON={handleExportJSON}
              onImportJSON={handleImportJSON}
              onToggleHabitToday={handleToggleHabit}
              onNotify={notify}
            />
          )}
        </main>

        {/* Mobile Bottom Tab Bar (64px) */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 grid grid-cols-5 items-center border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md"
        >
          {mobileTabs.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`flex flex-col items-center justify-center h-full min-h-[44px] transition cursor-pointer ${
                  active ? 'accent-text' : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium mt-1 leading-none">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Modals */}
      <HabitModal
        open={habitModalOpen}
        editingHabit={editingHabit}
        onClose={() => setHabitModalOpen(false)}
        onSave={handleSaveHabit}
        onDelete={handleDeleteHabit}
      />

      <DayInspectorModal
        day={inspectedDay}
        habits={habits}
        logMap={logMap}
        onClose={() => setInspectedDay(null)}
        onToggleHabitOnDate={handleToggleHabit}
      />

      {/* Offline indicator & subtle toast */}
      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 px-4 py-2.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-950 text-xs font-medium shadow-lg max-w-xs"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
