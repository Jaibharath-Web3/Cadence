import React, { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';

const FREE_APP_STORES = [
  {
    name: 'Samsung Galaxy Store',
    fee: '$0',
    format: 'APK / AAB',
    url: 'https://seller.samsungapps.com/',
    notes: 'Pre-installed on millions of Galaxy phones. No sign-up or listing fee.',
  },
  {
    name: 'Uptodown',
    fee: '$0',
    format: 'APK',
    url: 'https://developer.uptodown.com/',
    notes: 'Large global Android store. Free Developer Console, no mandatory SDKs.',
  },
  {
    name: 'APKPure',
    fee: '$0',
    format: 'APK',
    url: 'https://developer.apkpure.com/',
    notes: 'High-traffic independent APK marketplace with free developer claiming.',
  },
  {
    name: 'Aptoide',
    fee: '$0',
    format: 'APK',
    url: 'https://en.aptoide.com/developer',
    notes: 'Independent Android marketplace supporting free global distribution.',
  },
  {
    name: 'Itch.io',
    fee: '$0',
    format: 'APK / Web PWA',
    url: 'https://itch.io/developers',
    notes: 'Supports direct APK uploads and embedded web builds. Choose your revenue share.',
  },
  {
    name: 'Huawei AppGallery',
    fee: '$0',
    format: 'APK / AAB',
    url: 'https://developer.huawei.com/',
    notes: 'Free registration; apps relying on Google Services need REST/HMS alternatives.',
  },
  {
    name: 'Amazon Appstore',
    fee: '$0',
    format: 'APK',
    url: 'https://developer.amazon.com/apps-and-games',
    notes: 'Caveat: Now exclusive to Fire OS (Fire Tablets / Fire TV), not regular Android phones.',
  },
  {
    name: 'F-Droid',
    fee: '$0',
    format: 'FOSS Source',
    url: 'https://f-droid.org/docs/Submitting_to_F-Droid_Quick_Start_Guide/',
    notes: 'Caveat: Requires 100% open-source code with no proprietary Firebase SDKs.',
  },
];

const REVIEW_DIRECTORIES = [
  { name: 'Product Hunt', fee: '$0', url: 'https://www.producthunt.com/posts/new', tip: 'Upload the 16:9 promo video + crisp dark/light screenshots; launch at 12:01 AM PT.' },
  { name: 'Hacker News (Show HN)', fee: '$0', url: 'https://news.ycombinator.com/submit', tip: 'Title: "Show HN: Cadence – Minimalist habit tracker with streak loyalty discounts".' },
  { name: 'AlternativeTo', fee: '$0', url: 'https://alternativeto.net/', tip: 'List as a free alternative to Habitica, Streaks, and Loop Habit Tracker.' },
  { name: 'BetaList', fee: '$0 queue', url: 'https://betalist.com/submit', tip: 'Free standard review queue (paid skip optional — stay on free queue).' },
  { name: 'SaaSHub', fee: '$0', url: 'https://www.saashub.com/submit', tip: 'Good long-tail SEO comparison page against popular habit trackers.' },
  { name: 'Indie Hackers', fee: '$0', url: 'https://www.indiehackers.com/products/new', tip: 'Share your zero-budget build story and streak discount pricing model.' },
  { name: 'Reddit (r/SideProject)', fee: '$0', url: 'https://www.reddit.com/r/SideProject/', tip: 'Post the 1:1 promo video + honest story about keeping hosting at $0/month.' },
];

const COPY_BLOCKS = [
  {
    id: 'tagline',
    title: 'Short Tagline (Product Hunt / Bio · ≤ 60 chars)',
    text: 'Minimalist habit tracker that rewards your streak with up to 20% off',
  },
  {
    id: 'store-desc',
    title: 'App Store Listing Description (Galaxy Store, Uptodown, APKPure, Aptoide)',
    text: `Build daily habits that actually stick — without clutter, ads, or bloated menus.

Cadence is a crisp, minimalist habit tracker built around a full-year GitHub-style contribution heatmap, streak tracking, and rewarding milestones.

KEY FEATURES
• Full-Year Contribution Heatmap: Visualize 365 days of consistency and tap any square to inspect or backfill missed days.
• Flexible Daily & Weekly Goals: Track simple check-ins or multi-unit targets (pages, sessions, glasses, workouts) with custom XP values.
• Current & Best Streak Counters: Track momentum across daily and weekly routines with 7D, 30D, 90D, and 1Y completion trend charts.
• Leaderboard, Points & Badges: Earn XP, level up, unlock 8 achievement badges, and compete safely using display names only.
• Reminders & Data Ownership: Schedule push notification reminders, export logs to CSV, and back up or restore everything via JSON.
• Light & Dark Modes + Home Screen Widget: Install as a lightweight PWA with Android shortcuts and clean monochrome zinc themes.

FREE & PRO ANNUAL PRICING
• Free Plan ($0 forever): Up to 5 active habits, full-year heatmap, streaks, leaderboard, CSV export, JSON backup, and Emerald theme.
• Pro Annual ($3/month billed per 12-month cycle = $36/year): Unlimited habits, advanced day-of-week analytics & moving averages, Firebase cloud syncing across devices, and 5 custom accent themes.
• Streak Loyalty Discounts: Maintain your streak and save on your 12-month cycle — 3 months (5% off · $34.20/yr), 6 months (7% off · $33.48/yr), 9 months (10% off · $32.40/yr), and 12 months (20% off · $28.80/yr).`,
  },
  {
    id: 'youtube',
    title: 'YouTube Title, Description & Tags (Use 16:9 Export)',
    text: `TITLE:
Cadence — Minimalist Daily Habit Tracker (365-Day Heatmap & Streak Discounts)

DESCRIPTION:
Meet Cadence: a clean, distraction-free daily habit tracker designed with a full-year GitHub-style contribution heatmap, live streaks, completion rate trends, leaderboards, and offline PWA support.

Try Cadence free: https://YOUR_DOMAIN

Timestamps:
0:00 Intro — Cadence Habit Tracker
0:04 Full-Year 365-Day Contribution Heatmap
0:10 Streaks, Daily Progress Ring & Leaderboard
0:15 $3/mo Annual Plan & Streak Loyalty Discounts (5%–20% Off)
0:20 Start Free Today

Plans:
• Free forever: Up to 5 habits, heatmap, streaks, CSV export & JSON backup
• Pro Annual: $3/month billed together per 12 months ($36/yr)
  - 3-month streak: 5% off ($34.20/yr)
  - 6-month streak: 7% off ($33.48/yr)
  - 9-month streak: 10% off ($32.40/yr)
  - 12-month streak: 20% off ($28.80/yr)

TAGS:
habit tracker, minimalist habit tracker, contribution heatmap, streak tracker, productivity app, android habit tracker, free habit app, pwa app`,
  },
  {
    id: 'instagram',
    title: 'Instagram Reels / YouTube Shorts Caption (Use 9:16 Export)',
    text: `Your year in habits, visualized like code commits.

Cadence keeps habit tracking calm and minimalist:
• 365-day contribution heatmap
• Current & best streaks + completion trends
• Leaderboard, XP & achievement badges
• Light & dark monochrome zinc modes
• CSV export & full JSON backup

Free forever for up to 5 habits.
Go Pro for $3/mo billed annually ($36/yr) — and keep your streak to unlock 5%, 7%, 10%, or 20% off ($28.80/yr at 12 months).

Link in bio to install free on Android or web.

#habittracker #productivity #dailyhabits #minimalistapp #selfimprovement #buildinpublic #indieapp #routine #streak #consistency`,
  },
  {
    id: 'x-thread',
    title: 'X (Twitter) 3-Post Launch Thread (Use 1:1 Export)',
    text: `Post 1/3:
Most habit trackers feel cluttered and loud.
So I built Cadence — a minimalist daily habit tracker with a full-year GitHub-style contribution heatmap, streaks, leaderboards, and offline PWA support.

Try it free: https://YOUR_DOMAIN

Post 2/3:
What's inside:
• Daily & weekly habit goals with XP + 8 badges
• Click any heatmap square to inspect or backfill
• Completion trend charts (7D / 30D / 90D / 1Y)
• Push reminders, CSV export & JSON backup
• Light/dark zinc + 5 custom themes

Post 3/3:
Pricing that rewards consistency:
• Free forever (up to 5 habits)
• Pro: $3/mo billed per 12 months ($36/yr)
Keep your streak and save automatically:
→ 3 months: 5% off ($34.20/yr)
→ 6 months: 7% off ($33.48/yr)
→ 9 months: 10% off ($32.40/yr)
→ 12 months: 20% off ($28.80/yr)`,
  },
  {
    id: 'product-hunt',
    title: 'Product Hunt Maker Comment',
    text: `Hey Product Hunt!

I built Cadence because I wanted a habit tracker that looks as calm and legible as a GitHub contribution graph — without aggressive upsells or noisy gamification.

Highlights:
• Interactive 365-day heatmap with click-to-backfill
• Daily & weekly goals, current/best streaks, and completion rate trends
• Privacy-safe leaderboard (display names only, zero email exposure), XP, and 8 badges
• Built-in AI help desk, CSV export, JSON backup/restore, and PWA installability
• Streak Loyalty Pricing: Pro is $3/month billed annually ($36/yr), with automatic milestone discounts for maintaining your streak — 5% off (3m), 7% off (6m), 10% off (9m), and 20% off (12m).

Would love your honest feedback on the heatmap UX and the streak-based discount model!`,
  },
];

export const FreeLaunchKitTab: React.FC = () => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  return (
    <div className="space-y-6">
      {/* Honest note */}
      <div className="bg-zinc-100 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 sm:p-5 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
        Because publishing requires signing into your own developer and social accounts, I can&apos;t upload directly on your behalf — instead, here are all <strong className="text-zinc-950 dark:text-zinc-100">$0-fee app stores</strong>, <strong className="text-zinc-950 dark:text-zinc-100">free review directories</strong>, and ready-to-paste descriptions &amp; posts tailored to Cadence and its $3/mo annual streak-discount model.
      </div>

      {/* Free Android App Stores */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Free alternative Android app stores ($0 registration)
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Generate your APK/AAB once with Bubblewrap or PWABuilder, then submit to these free stores.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                <th className="py-3 pl-5 pr-3 text-left font-medium">Store</th>
                <th className="py-3 px-3 text-left font-medium">Fee</th>
                <th className="py-3 px-3 text-left font-medium">Package</th>
                <th className="py-3 px-3 text-left font-medium">Notes</th>
                <th className="py-3 pl-3 pr-5 text-right font-medium">Portal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {FREE_APP_STORES.map((store) => (
                <tr key={store.name} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                  <td className="py-3 pl-5 pr-3 font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                    {store.name}
                  </td>
                  <td className="py-3 px-3 font-mono text-xs accent-text font-semibold whitespace-nowrap">
                    {store.fee}
                  </td>
                  <td className="py-3 px-3 text-xs font-mono text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                    {store.format}
                  </td>
                  <td className="py-3 px-3 text-xs text-zinc-600 dark:text-zinc-400 max-w-md">
                    {store.notes}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                    <a
                      href={store.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium accent-text hover:underline"
                    >
                      Open
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Product Hunt & Review Directories */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Free launch &amp; review directories
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Submit your live HTTPS link and exported promo video across these zero-cost launch communities.
          </p>
        </div>
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {REVIEW_DIRECTORIES.map((dir) => (
            <div
              key={dir.name}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-zinc-950 dark:text-zinc-50">
                    {dir.name}
                  </span>
                  <span className="text-xs font-mono accent-text">{dir.fee}</span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{dir.tip}</p>
              </div>
              <a
                href={dir.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium accent-text hover:underline whitespace-nowrap shrink-0"
              >
                Submit
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Ready-to-copy descriptions & social posts */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
          Copy-ready descriptions &amp; social launch posts
        </h2>

        <div className="grid grid-cols-1 gap-4">
          {COPY_BLOCKS.map((block) => (
            <div
              key={block.id}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {block.title}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(block.id, block.text)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition cursor-pointer shrink-0"
                >
                  {copiedId === block.id ? (
                    <Check className="w-3.5 h-3.5 accent-text" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedId === block.id ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="p-4 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap font-sans">
                {block.text}
              </pre>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
