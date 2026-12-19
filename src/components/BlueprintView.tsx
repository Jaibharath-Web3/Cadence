import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Terminal } from 'lucide-react';
import { PromoVideoStudio } from './PromoVideoStudio';
import { FreeLaunchKitTab } from './FreeLaunchKitTab';

type BlueprintTab = 'promo' | 'launch' | 'stack' | 'rust' | 'playstore' | 'widget';

const RUST_CARGO_TOML = `[package]
name = "cadence-api"
version = "0.1.0"
edition = "2021"

[dependencies]
axum = "0.7"
tokio = { version = "1", features = ["full"] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
sqlx = { version = "0.8", features = ["runtime-tokio", "postgres", "chrono", "uuid"] }
tower-http = { version = "0.5", features = ["cors", "trace"] }
uuid = { version = "1", features = ["v4", "serde"] }
chrono = { version = "0.4", features = ["serde"] }
dotenvy = "0.15"`;

const RUST_MAIN_RS = `use axum::{
    extract::{Path, State},
    http::StatusCode,
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use std::net::SocketAddr;
use tower_http::cors::{Any, CorsLayer};

#[derive(Clone)]
struct AppState {
    pool: PgPool,
}

#[derive(Serialize, Deserialize)]
struct HabitCheckIn {
    habit_id: String,
    date: String,
    count: i32,
    completed: bool,
}

async fn health() -> &'static str {
    "ok"
}

async fn list_habits(State(state): State<AppState>) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let rows = sqlx::query_scalar::<_, serde_json::Value>(
        "SELECT to_jsonb(h) FROM habits h WHERE archived = false ORDER BY created_at DESC LIMIT 100"
    )
    .fetch_all(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(rows))
}

async fn log_habit(
    State(state): State<AppState>,
    Path(user_id): Path<String>,
    Json(body): Json<HabitCheckIn>,
) -> Result<StatusCode, StatusCode> {
    sqlx::query(
        "INSERT INTO habit_logs (owner_id, habit_id, log_date, count, completed)
         VALUES ($1, $2, $3::date, $4, $5)
         ON CONFLICT (owner_id, habit_id, log_date)
         DO UPDATE SET count = $4, completed = $5, updated_at = now()"
    )
    .bind(user_id)
    .bind(body.habit_id)
    .bind(body.date)
    .bind(body.count)
    .bind(body.completed)
    .execute(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(StatusCode::NO_CONTENT)
}

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    let db_url = std::env::var("DATABASE_URL").expect("DATABASE_URL must be set");
    let pool = PgPool::connect(&db_url).await.expect("Failed to connect Postgres");

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/habits", get(list_habits))
        .route("/api/users/:user_id/logs", post(log_habit))
        .layer(CorsLayer::new().allow_origin(Any).allow_methods(Any).allow_headers(Any))
        .with_state(AppState { pool });

    let port: u16 = std::env::var("PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8080);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    println!("cadence-api listening on {addr}");
    axum::serve(tokio::net::TcpListener::bind(addr).await.unwrap(), app).await.unwrap();
}`;

const RUST_DOCKERFILE = `FROM rust:1.83-alpine AS builder
RUN apk add --no-cache musl-dev openssl-dev pkgconfig
WORKDIR /app
COPY Cargo.toml Cargo.lock* ./
COPY src ./src
RUN cargo build --release

FROM alpine:3.20
RUN apk add --no-cache ca-certificates
COPY --from=builder /app/target/release/cadence-api /usr/local/bin/cadence-api
EXPOSE 8080
CMD ["cadence-api"]`;

const BUBBLEWRAP_COMMANDS = `# 1. Install Google Bubblewrap CLI (free, open-source)
npm install -g @bubblewrap/cli

# 2. Initialize TWA Android project from your live HTTPS PWA manifest
bubblewrap init --manifest=https://YOUR_DOMAIN/manifest.webmanifest

# 3. Build signed Android App Bundle (.aab) for Google Play
bubblewrap build

# 4. Copy SHA-256 fingerprint into public/.well-known/assetlinks.json
#    so Chrome removes the browser address bar inside the Android app.`;

const KOTLIN_WIDGET_SNIPPET = `// app/src/main/java/com/cadence/habits/StreakWidgetProvider.kt
package com.cadence.habits

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

class StreakWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(
        context: Context,
        manager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        val prefs = context.getSharedPreferences("cadence_widget", Context.MODE_PRIVATE)
        val streak = prefs.getInt("current_streak", 0)
        val completed = prefs.getInt("completed_today", 0)
        val total = prefs.getInt("total_habits", 0)

        for (id in appWidgetIds) {
            val views = RemoteViews(context.packageName, R.layout.widget_streak)
            views.setTextViewText(R.id.streak_value, "\${streak}d")
            views.setTextViewText(R.id.today_progress, "$completed / $total today")

            val openIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://YOUR_DOMAIN/?view=today"))
            val pending = PendingIntent.getActivity(context, 0, openIntent, PendingIntent.FLAG_IMMUTABLE)
            views.setOnClickPendingIntent(R.id.widget_root, pending)
            manager.updateAppWidget(id, views)
        }
    }
}`;

const STACK_ROWS = [
  { layer: 'Frontend & PWA', tool: 'React + Vite + Tailwind + vite-plugin-pwa', tier: '$0 / mo', host: 'Cloudflare Pages or Vercel Hobby' },
  { layer: 'Auth & Cloud Sync', tool: 'Firebase Auth (Google) + Firestore Spark', tier: '$0 / mo', host: '50k reads · 40k writes daily free' },
  { layer: 'AI Help Desk', tool: 'Gemini API (gemini-helium)', tier: '$0 / mo', host: 'Google AI Studio free tier' },
  { layer: 'Optional Rust API', tool: 'Axum + Tokio + SQLx + Docker', tier: '$0 / mo', host: 'Render Free Web Service (750 hrs/mo; sleeps idle)' },
  { layer: 'Optional SQL DB', tool: 'Neon Postgres or Turso SQLite', tier: '$0 / mo', host: 'Generous hobby storage free tier' },
  { layer: 'Android Packaging', tool: 'Bubblewrap CLI / PWABuilder (TWA)', tier: '$0', host: 'Open-source CLI → signed .aab' },
  { layer: 'Direct Distribution', tool: 'PWA Install / Sideload APK', tier: '$0', host: 'Instant install with zero store fee' },
  { layer: 'Google Play Store', tool: 'Google Play Console Registration', tier: '$25 once', host: 'One-time fee + 12 testers / 14 days closed test' },
];

export const BlueprintView: React.FC = () => {
  const [tab, setTab] = useState<BlueprintTab>('promo');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyCode = async (id: string, text: string) => {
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
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
          Rust & Play Store Blueprint
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Copy-ready architecture for self-hosting a Rust backend, free-tier APIs, native Android widgets, and Play Store publishing.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
        {(
          [
            ['promo', 'Promo Video'],
            ['launch', 'Free Stores & PR'],
            ['stack', 'Zero-Cost Stack'],
            ['rust', 'Rust Axum Backend'],
            ['playstore', 'Play Store (TWA)'],
            ['widget', 'Android Widget'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition whitespace-nowrap cursor-pointer ${
              tab === id
                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'promo' && <PromoVideoStudio />}

      {tab === 'launch' && <FreeLaunchKitTab />}

      {tab === 'stack' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Complete free-tier toolchain matrix
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Designed for $0/month ongoing hosting. Note the mandatory one-time $25 Google Play Console fee if publishing to the store.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 pl-5 pr-3 text-left font-medium">Layer</th>
                    <th className="py-3 px-3 text-left font-medium">Recommended Tool</th>
                    <th className="py-3 px-3 text-left font-medium">Cost</th>
                    <th className="py-3 pl-3 pr-5 text-left font-medium">Free Tier Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {STACK_ROWS.map((row) => (
                    <tr key={row.layer} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="py-3 pl-5 pr-3 font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                        {row.layer}
                      </td>
                      <td className="py-3 px-3 text-zinc-700 dark:text-zinc-300">{row.tool}</td>
                      <td className="py-3 px-3 font-mono tabular-nums text-xs accent-text font-semibold whitespace-nowrap">
                        {row.tier}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-xs text-zinc-500 dark:text-zinc-400">
                        {row.host}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-zinc-100 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Honest note on zero-investment Play Store publishing
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Every runtime component in Cadence (React frontend, Firebase Auth/Firestore, Gemini AI Help Desk, Render Rust container, Bubblewrap packaging) runs on a $0/month free tier. The only unavoidable fee is Google&apos;s one-time <strong>$25 USD</strong> Play Console registration, and personal developer accounts require a <strong>14-day closed test with 12 testers</strong> before production rollout. If you want strictly $0 upfront, distribute the installable PWA directly from your HTTPS URL.
            </p>
          </div>
        </div>
      )}

      {tab === 'rust' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-2">
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Standalone Rust (Axum + SQLx) backend blueprint
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Deploy this binary inside Docker on Render&apos;s free tier (750 hrs/month) paired with a free Neon PostgreSQL database. Free instances sleep after 15 minutes of inactivity, so show a friendly wake-up state on the first API call (~30–60s cold start).
            </p>
          </div>

          <CodeCard
            id="cargo"
            title="Cargo.toml"
            code={RUST_CARGO_TOML}
            copied={copiedId === 'cargo'}
            onCopy={() => copyCode('cargo', RUST_CARGO_TOML)}
          />
          <CodeCard
            id="mainrs"
            title="src/main.rs (Axum API routes)"
            code={RUST_MAIN_RS}
            copied={copiedId === 'mainrs'}
            onCopy={() => copyCode('mainrs', RUST_MAIN_RS)}
          />
          <CodeCard
            id="dockerfile"
            title="Dockerfile (minimal multi-stage Alpine binary)"
            code={RUST_DOCKERFILE}
            copied={copiedId === 'dockerfile'}
            onCopy={() => copyCode('dockerfile', RUST_DOCKERFILE)}
          />
        </div>
      )}

      {tab === 'playstore' && (
        <div className="space-y-5">
          <CodeCard
            id="bubblewrap"
            title="Bubblewrap CLI — Convert PWA to Play Store .aab"
            code={BUBBLEWRAP_COMMANDS}
            copied={copiedId === 'bubblewrap'}
            onCopy={() => copyCode('bubblewrap', BUBBLEWRAP_COMMANDS)}
          />

          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Step-by-step Play Store launch checklist
            </h3>
            <ol className="space-y-3 text-sm text-zinc-700 dark:text-zinc-300 list-decimal list-inside">
              <li>Deploy this built app to a free HTTPS host (Cloudflare Pages, Vercel, or Cloud Run) and confirm <code className="text-xs bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded">/manifest.webmanifest</code> passes Lighthouse installability.</li>
              <li>Update <code className="text-xs bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded">public/.well-known/assetlinks.json</code> (already scaffolded in this repo) with your Play App Signing SHA-256 fingerprint.</li>
              <li>Generate your signed <code className="text-xs bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded">app-release-bundle.aab</code> with Bubblewrap or PWABuilder (free).</li>
              <li>Pay the one-time $25 Google Play Console fee, upload your privacy policy, store screenshots, and feature graphic.</li>
              <li>Run the mandatory 14-day closed test with at least 12 opted-in testers (required for new personal accounts), then apply for Production access.</li>
              <li>For Pro subscriptions inside the Play Store app ($3/month sold on a 12-month cycle = $36/year), configure one annual base plan plus promotional/loyalty offers for 3m (5% off), 6m (7% off), 9m (10% off), and 12m (20% off) streaks using Google Play Billing via the Digital Goods API inside TWA (Google takes 15% on the first $1M/year).</li>
            </ol>

            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="https://www.pwabuilder.com/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium accent-text hover:underline"
              >
                PWABuilder (Free TWA generator)
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href="https://github.com/GoogleChromeLabs/bubblewrap"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium accent-text hover:underline"
              >
                Google Bubblewrap CLI
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {tab === 'widget' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-2">
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Native Android home screen widget bridge
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              This PWA already includes Android home screen app shortcuts (<code className="font-mono">Today</code> and <code className="font-mono">Trends</code>) for zero extra code. Because standard web browsers cannot render live Android desktop widgets directly, add this small Kotlin <code className="font-mono">AppWidgetProvider</code> class inside the Android project generated by Bubblewrap to ship a real 2x2 / 4x2 home screen widget on Google Play.
            </p>
          </div>

          <CodeCard
            id="kotlin-widget"
            title="StreakWidgetProvider.kt (Android AppWidgetProvider)"
            code={KOTLIN_WIDGET_SNIPPET}
            copied={copiedId === 'kotlin-widget'}
            onCopy={() => copyCode('kotlin-widget', KOTLIN_WIDGET_SNIPPET)}
          />
        </div>
      )}
    </div>
  );
};

const CodeCard: React.FC<{
  id: string;
  title: string;
  code: string;
  copied: boolean;
  onCopy: () => void;
}> = ({ title, code, copied, onCopy }) => (
  <div className="bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden text-zinc-100">
    <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-800 bg-zinc-900/80">
      <div className="flex items-center gap-2 text-xs font-mono text-zinc-300">
        <Terminal className="w-3.5 h-3.5 text-zinc-400" />
        <span>{title}</span>
      </div>
      <button
        type="button"
        onClick={onCopy}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-zinc-300 hover:bg-zinc-800 transition cursor-pointer"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
    <pre className="p-4 overflow-x-auto text-xs font-mono leading-relaxed text-zinc-200">
      <code>{code}</code>
    </pre>
  </div>
);
