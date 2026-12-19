import React, { useRef, useState } from 'react';
import {
  Bell,
  Check,
  Cloud,
  Download,
  Flame,
  Lock,
  LogIn,
  LogOut,
  Moon,
  Sun,
  Upload,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { THEME_OPTIONS } from '../lib/themes';
import {
  PRO_ANNUAL_BASE,
  PRO_BILLING_MONTHS,
  PRO_MONTHLY_BASE,
  STREAK_DISCOUNT_TIERS,
  calculateStreakPricing,
  getPricingForTier,
} from '../lib/pricing';
import { buildLogMap, todayKey } from '../lib/habitEngine';
import type { Habit, HabitLog, PlanTier, ThemeAccent, UserPreferences } from '../types';

interface SettingsViewProps {
  preferences: UserPreferences;
  habits: Habit[];
  logs: HabitLog[];
  userEmail: string | null;
  isSignedIn: boolean;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  lastSyncAt: string | null;
  stats: { currentStreak: number; completedToday: number; activeCount: number; todayRate: number };
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onCloudSyncNow: () => void;
  onExportCSV: () => void;
  onExportJSON: () => void;
  onImportJSON: (raw: string) => void;
  onToggleHabitToday: (habit: Habit, date: string) => void;
  onNotify: (message: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  preferences,
  habits,
  logs,
  userEmail,
  isSignedIn,
  syncStatus,
  lastSyncAt,
  stats,
  onUpdatePrefs,
  onSignIn,
  onSignOut,
  onCloudSyncNow,
  onExportCSV,
  onExportJSON,
  onImportJSON,
  onToggleHabitToday,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [notifPermission, setNotifPermission] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );
  const realPricing = calculateStreakPricing(stats.currentStreak);
  const [previewTierId, setPreviewTierId] = useState<string | null>(null);
  const previewTier =
    STREAK_DISCOUNT_TIERS.find((t) => t.id === previewTierId) ?? realPricing.activeTier;
  const displayedPricing = getPricingForTier(previewTier);
  const isPreviewingHigherTier =
    previewTierId !== null && previewTier.minDays > stats.currentStreak;

  const activeHabits = habits.filter((h) => !h.archived);
  const logMap = buildLogMap(logs);
  const tKey = todayKey();

  const requestReminderPermission = async () => {
    if (typeof Notification === 'undefined') {
      onNotify('Browser notifications are not supported on this device.');
      return;
    }
    const result = await Notification.requestPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      onUpdatePrefs({ reminderEnabled: true });
      new Notification('Cadence Reminders Enabled', {
        body: 'You will receive reminders at your scheduled habit times while Cadence is open.',
        icon: '/pwa-192x192.png',
      });
      onNotify('Push reminders enabled.');
    } else {
      onNotify('Notification permission was denied in browser settings.');
    }
  };

  const sendTestReminder = () => {
    if (typeof Notification === 'undefined') {
      onNotify('Notifications unavailable here — reminders still show as in-app toasts.');
      return;
    }
    if (Notification.permission === 'granted') {
      new Notification('Cadence Daily Check-In', {
        body: `${stats.completedToday}/${stats.activeCount} habits done today. Keep your ${stats.currentStreak}d streak going.`,
        icon: '/pwa-192x192.png',
      });
      onNotify('Test reminder sent.');
    } else {
      requestReminderPermission();
    }
  };

  const handleThemeSelect = (accent: ThemeAccent, proOnly: boolean) => {
    if (proOnly && preferences.plan !== 'pro') {
      onNotify('Switch to Pro Plan below to unlock custom themes.');
      return;
    }
    onUpdatePrefs({ themeAccent: accent });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJSON(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
          Settings & Widget
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Appearance, Free vs. Pro plan, cloud sync, reminders, CSV/JSON backups, and home screen widgets.
        </p>
      </div>

      {/* Account & Firebase Cloud Sync */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Cloud className="w-5 h-5 accent-text mt-0.5 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Account & Cloud Sync
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {isSignedIn
                  ? `${userEmail || preferences.displayName} · Firebase Spark free tier (${syncStatus}${lastSyncAt ? ` · ${new Date(lastSyncAt).toLocaleTimeString()}` : ''})`
                  : 'Currently saving locally in your browser. Sign in with Google to sync across devices.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSignedIn ? (
              <>
                <button
                  type="button"
                  onClick={onCloudSyncNow}
                  className="px-3.5 py-2 rounded-lg accent-bg accent-bg-hover text-zinc-950 text-xs font-semibold transition cursor-pointer"
                >
                  Sync now
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-950 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign in with Google
              </button>
            )}
          </div>
        </div>

        <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 max-w-sm">
          <label htmlFor="display-name" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
            Public leaderboard display name
          </label>
          <input
            id="display-name"
            type="text"
            maxLength={60}
            value={preferences.displayName}
            onChange={(e) => onUpdatePrefs({ displayName: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
        </div>
      </section>

      {/* Free vs Pro Annual Plan + Streak Loyalty Discounts */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Plans & Streak Loyalty Pricing
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Pro is ${PRO_MONTHLY_BASE}/month billed together per {PRO_BILLING_MONTHS}-month cycle (${PRO_ANNUAL_BASE.toFixed(2)}/year). Maintain a streak to unlock renewal discounts.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800">
            {(['free', 'pro'] as PlanTier[]).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => onUpdatePrefs({ plan: tier })}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer uppercase tracking-wide ${
                  preferences.plan === tier
                    ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className={`lg:col-span-5 rounded-xl border p-5 flex flex-col justify-between gap-4 ${preferences.plan === 'free' ? 'accent-border' : 'border-zinc-200 dark:border-zinc-800'}`}>
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">Free Plan</span>
                <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">$0 / year</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-bold font-mono tabular-nums text-zinc-950 dark:text-zinc-50">$0</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">forever · no card required</span>
              </div>
              <ul className="text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5 pt-1">
                <li>Up to 5 active habits</li>
                <li>Full-year GitHub heatmap & streaks</li>
                <li>Leaderboard, points & 8 badges</li>
                <li>CSV export, JSON backup & Emerald theme</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ plan: 'free' })}
              className={`w-full py-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                preferences.plan === 'free'
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                  : 'border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
              }`}
            >
              {preferences.plan === 'free' ? 'Current plan' : 'Switch to Free'}
            </button>
          </div>

          <div className={`lg:col-span-7 rounded-xl border p-5 flex flex-col justify-between gap-4 ${preferences.plan === 'pro' ? 'accent-border' : 'border-zinc-200 dark:border-zinc-800'}`}>
            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  Pro Annual (12-month cycle)
                </span>
                <span className="font-mono text-xs accent-text tabular-nums">
                  {displayedPricing.discountPercent > 0
                    ? `${displayedPricing.discountPercent}% streak discount ${isPreviewingHigherTier ? 'preview' : 'unlocked'}`
                    : 'Billed annually together'}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span className="text-3xl font-bold font-mono tabular-nums text-zinc-950 dark:text-zinc-50">
                  ${displayedPricing.finalAnnual.toFixed(2)}
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  / 12 months · ${displayedPricing.effectiveMonthly.toFixed(2)}/mo effective
                </span>
                {displayedPricing.discountPercent > 0 && (
                  <span className="text-xs font-mono tabular-nums text-zinc-400 dark:text-zinc-500 line-through">
                    ${PRO_ANNUAL_BASE.toFixed(2)}
                  </span>
                )}
              </div>

              {displayedPricing.discountAmount > 0 && (
                <p className="text-xs font-mono tabular-nums accent-text">
                  Saves ${displayedPricing.discountAmount.toFixed(2)} per year with a {previewTier.months}-month ({previewTier.minDays}d) active streak
                </p>
              )}

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 pt-1">
                <li>Unlimited daily & weekly habits</li>
                <li>Advanced analytics & moving averages</li>
                <li>Cloud syncing across devices (Firebase)</li>
                <li>5 custom zinc accent themes</li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  onUpdatePrefs({ plan: 'pro' });
                  onNotify(
                    `Pro preview enabled ($${displayedPricing.finalAnnual.toFixed(2)}/12mo cycle${displayedPricing.discountPercent > 0 ? `, ${displayedPricing.discountPercent}% off` : ''}).`,
                  );
                }}
                className="flex-1 min-w-[200px] py-2.5 px-4 rounded-lg accent-bg accent-bg-hover text-zinc-950 text-xs font-semibold transition cursor-pointer tabular-nums"
              >
                {preferences.plan === 'pro'
                  ? `Pro active · $${displayedPricing.finalAnnual.toFixed(2)} / 12 mo`
                  : `Start Pro Annual · $${displayedPricing.finalAnnual.toFixed(2)} / 12 mo`}
              </button>
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                Preview only · no charge until Play Billing is connected
              </span>
            </div>
          </div>
        </div>

        {/* Streak Discount Ladder */}
        <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                Streak discount ladder (click any milestone to preview)
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                Current active streak:{' '}
                <span className="font-mono text-zinc-900 dark:text-zinc-100">{stats.currentStreak}d</span>
                {realPricing.nextTier ? (
                  <>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono">{realPricing.daysToNext}d</span> away from{' '}
                    {realPricing.nextTier.discountPercent}% off ({realPricing.nextTier.months}-month tier)
                  </>
                ) : (
                  <>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    Maximum 20% streak discount unlocked
                  </>
                )}
              </p>
            </div>
            {previewTierId !== null && (
              <button
                type="button"
                onClick={() => setPreviewTierId(null)}
                className="text-xs font-medium accent-text hover:underline cursor-pointer"
              >
                Reset to my streak
              </button>
            )}
          </div>

          {/* Progress toward next streak milestone */}
          <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${realPricing.progressToNext}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {STREAK_DISCOUNT_TIERS.map((tier) => {
              const tierPrice = getPricingForTier(tier);
              const unlocked = stats.currentStreak >= tier.minDays;
              const selected = previewTier.id === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setPreviewTierId(tier.id)}
                  className={`text-left rounded-xl border p-3 transition cursor-pointer ${
                    selected
                      ? 'border-zinc-950 dark:border-zinc-100 bg-zinc-50 dark:bg-zinc-800/70'
                      : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                      {tier.label}
                    </span>
                    <span className={`font-mono text-[11px] font-semibold tabular-nums ${tier.discountPercent > 0 ? 'accent-text' : 'text-zinc-400'}`}>
                      {tier.discountPercent > 0 ? `-${tier.discountPercent}%` : 'Base'}
                    </span>
                  </div>
                  <div className="font-mono text-sm font-bold tabular-nums text-zinc-950 dark:text-zinc-50 mt-1.5">
                    ${tierPrice.finalAnnual.toFixed(2)}
                    <span className="text-[10px] font-normal text-zinc-500 dark:text-zinc-400">/yr</span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 mt-0.5">
                    ${tierPrice.effectiveMonthly.toFixed(2)}/mo · {tier.minDays === 0 ? 'Any streak' : unlocked ? 'Unlocked' : `${tier.minDays}d streak`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Appearance & Custom Themes */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Appearance & Themes
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Crisp monochrome zinc in Light or Dark mode, plus custom Pro heatmap palettes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ darkMode: !preferences.darkMode })}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            {preferences.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {preferences.darkMode ? 'Light mode' : 'Dark mode'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {THEME_OPTIONS.map((t) => {
            const locked = t.proOnly && preferences.plan !== 'pro';
            const active = preferences.themeAccent === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleThemeSelect(t.id, t.proOnly)}
                className={`text-left rounded-xl border p-3.5 transition cursor-pointer ${
                  active
                    ? 'border-zinc-950 dark:border-zinc-100 bg-zinc-50 dark:bg-zinc-800/70'
                    : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                } ${locked ? 'opacity-65' : ''}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="w-5 h-5 rounded-md" style={{ backgroundColor: t.swatch }} />
                  {locked ? (
                    <Lock className="w-3.5 h-3.5 text-zinc-400" />
                  ) : active ? (
                    <Check className="w-3.5 h-3.5 text-zinc-950 dark:text-zinc-50" />
                  ) : null}
                </div>
                <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">{t.name}</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {t.proOnly ? 'Pro theme' : 'Default free'}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Push Notifications & Data Backups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <Bell className="w-5 h-5 accent-text mt-0.5 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Push Notification Reminders
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Browser permission: <span className="font-mono">{notifPermission}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={requestReminderPermission}
              className="px-3.5 py-2 rounded-lg accent-bg accent-bg-hover text-zinc-950 text-xs font-semibold transition cursor-pointer"
            >
              {preferences.reminderEnabled ? 'Reminders active' : 'Enable reminders'}
            </button>
            <button
              type="button"
              onClick={sendTestReminder}
              className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              Send test notification
            </button>
          </div>
        </section>

        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Export Data & Backups
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Download spreadsheets or restore a full JSON snapshot anytime.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onExportCSV}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onExportJSON}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Backup JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Restore JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </section>
      </div>

      {/* PWA Install & Home Screen Widget Preview */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Home Screen Widget Preview & PWA Install
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Live preview of the 2x2 streak widget and 4x2 Android checklist widget (see Blueprint for Kotlin bridge).
            </p>
          </div>
          <PWAInstallButton compact />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-zinc-100 dark:bg-zinc-950 rounded-xl p-5">
          {/* 2x2 compact widget */}
          <div className="md:col-span-4 rounded-2xl bg-zinc-950 dark:bg-zinc-900 text-zinc-50 p-5 flex flex-col justify-between min-h-[156px] border border-zinc-800">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Cadence</span>
              <Flame className="w-4 h-4 accent-text" />
            </div>
            <div>
              <div className="text-3xl font-bold font-mono tabular-nums">
                {stats.currentStreak}d
              </div>
              <div className="text-xs text-zinc-400 mt-1 tabular-nums">
                {stats.completedToday}/{stats.activeCount} today ({stats.todayRate}%)
              </div>
            </div>
          </div>

          {/* 4x2 interactive checklist widget */}
          <div className="md:col-span-8 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Today&apos;s quick check-in
              </span>
              <span className="text-[11px] font-mono tabular-nums accent-text">
                {stats.completedToday}/{stats.activeCount}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeHabits.slice(0, 4).map((h) => {
                const done = Boolean(logMap.get(`${tKey}_${h.id}`)?.completed);
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onToggleHabitToday(h, tKey)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 text-left transition cursor-pointer"
                  >
                    <span
                      className={`w-4 h-4 rounded-sm flex items-center justify-center shrink-0 ${
                        done ? 'accent-bg text-zinc-950' : 'border border-zinc-400 dark:border-zinc-600'
                      }`}
                    >
                      {done && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <span className={`text-xs truncate ${done ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-200'}`}>
                      {h.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
