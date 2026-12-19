import React from 'react';
import { Award, Flame, LogIn, RefreshCw, Trophy } from 'lucide-react';
import type { BadgeDef, LeaderboardEntry, PlanTier } from '../types';

interface CompeteViewProps {
  isSignedIn: boolean;
  displayName: string;
  plan: PlanTier;
  stats: {
    totalPoints: number;
    currentStreak: number;
    bestStreak: number;
    weeklyRate: number;
    level: number;
    levelProgress: number;
    nextLevelXP: number;
    totalCheckIns: number;
  };
  badges: BadgeDef[];
  leaderboard: LeaderboardEntry[];
  leaderboardLoading: boolean;
  leaderboardError: string | null;
  onRefreshLeaderboard: () => void;
  onPublishScore: () => void;
  onSignIn: () => void;
}

export const CompeteView: React.FC<CompeteViewProps> = ({
  isSignedIn,
  displayName,
  plan,
  stats,
  badges,
  leaderboard,
  leaderboardLoading,
  leaderboardError,
  onRefreshLeaderboard,
  onPublishScore,
  onSignIn,
}) => {
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            Leaderboard & Badges
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Points, level milestones, and live community rankings powered by Firestore.
          </p>
        </div>

        {isSignedIn ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPublishScore}
              className="px-3.5 py-2 rounded-lg accent-bg accent-bg-hover text-zinc-950 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
            >
              Sync my score
            </button>
            <button
              type="button"
              onClick={onRefreshLeaderboard}
              aria-label="Refresh leaderboard"
              className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${leaderboardLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg accent-bg accent-bg-hover text-zinc-950 text-sm font-semibold transition cursor-pointer whitespace-nowrap"
          >
            <LogIn className="w-4 h-4" />
            Sign in to join leaderboard
          </button>
        )}
      </div>

      {/* XP & Level overview */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {displayName} · {plan === 'pro' ? 'Pro' : 'Free'}
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-zinc-950 dark:text-zinc-50 mt-0.5">
              Level {stats.level}{' '}
              <span className="text-zinc-400 dark:text-zinc-500 font-normal text-base">
                · {stats.totalPoints.toLocaleString()} XP
              </span>
            </div>
          </div>
          <div className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
            Next level at {stats.nextLevelXP.toLocaleString()} XP
          </div>
        </div>
        <div className="h-2.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${stats.levelProgress}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
          <span>
            <strong className="font-mono text-zinc-900 dark:text-zinc-100">{stats.totalCheckIns}</strong> completed logs
          </span>
          <span>
            <strong className="font-mono text-zinc-900 dark:text-zinc-100">{stats.bestStreak}d</strong> best streak bonus (+{stats.bestStreak * 10} XP)
          </span>
          <span>
            <strong className="font-mono text-zinc-900 dark:text-zinc-100">{unlockedCount}/{badges.length}</strong> badges earned
          </span>
        </div>
      </section>

      {/* Live Firestore Leaderboard */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 accent-text" />
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Community rankings
            </h2>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Public display names only · zero email exposure
          </span>
        </div>

        {!isSignedIn ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
              Sign in with Google to view live community standings from Firestore and publish your streak score.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-950 text-sm font-medium hover:opacity-90 transition cursor-pointer"
            >
              Continue with Google
            </button>
          </div>
        ) : leaderboardError ? (
          <div className="p-6 text-sm text-rose-600 dark:text-rose-400">{leaderboardError}</div>
        ) : leaderboardLoading && leaderboard.length === 0 ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
            ))}
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              No entries published yet. Click &ldquo;Sync my score&rdquo; to claim #1 on the board.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                  <th className="py-3 pl-5 pr-2 text-left font-medium w-14">Rank</th>
                  <th className="py-3 px-2 text-left font-medium">Member</th>
                  <th className="py-3 px-2 text-right font-medium">Streak</th>
                  <th className="py-3 px-2 text-right font-medium">7d Rate</th>
                  <th className="py-3 pl-2 pr-5 text-right font-medium">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {leaderboard.map((entry, idx) => (
                  <tr
                    key={entry.ownerId}
                    className={
                      entry.isCurrentUser
                        ? 'accent-soft font-medium'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                    }
                  >
                    <td className="py-3.5 pl-5 pr-2 font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      #{idx + 1}
                    </td>
                    <td className="py-3.5 px-2 text-zinc-950 dark:text-zinc-50">
                      <span>{entry.displayName}</span>
                      {entry.isCurrentUser && (
                        <span className="ml-2 text-xs accent-text">You</span>
                      )}
                      {entry.plan === 'pro' && (
                        <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">· Pro</span>
                      )}
                    </td>
                    <td className="py-3.5 px-2 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                      <span className="inline-flex items-center gap-1 justify-end">
                        <Flame className="w-3.5 h-3.5 accent-text" />
                        {entry.currentStreak}d
                      </span>
                    </td>
                    <td className="py-3.5 px-2 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                      {entry.weeklyRate}%
                    </td>
                    <td className="py-3.5 pl-2 pr-5 text-right font-mono font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                      {entry.totalPoints.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Achievement badges */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Achievement badges
          </h2>
          <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
            {unlockedCount} / {badges.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-xl border p-4 space-y-3 transition ${
                badge.unlocked
                  ? 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700'
                  : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800/80 opacity-80'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <Award
                  className={`w-5 h-5 shrink-0 ${
                    badge.unlocked ? 'accent-text' : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                />
                <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                  {badge.unlocked ? 'Unlocked' : `${badge.progress}%`}
                </span>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  {badge.title}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {badge.description}
                </p>
              </div>
              <div className="space-y-1">
                <div className="h-1 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${badge.progress}%`,
                      backgroundColor: badge.unlocked ? 'var(--accent)' : '#71717a',
                    }}
                  />
                </div>
                <div className="text-[11px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500">
                  {badge.metricLabel}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
