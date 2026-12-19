import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = Number(process.env.PORT || 3000);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// TTS requires v1beta (SDK 3.0+ defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
const voiceoverCache = new Map<string, { data: string; mimeType: string }>();

const SUPPORT_SYSTEM_INSTRUCTION = `You are the official Cadence Help Desk assistant for a minimalist daily habit tracker and zero-cost Play Store launch kit.

Product Knowledge:
- Features: Daily and weekly customizable habits (target count, unit, reminder time, XP points), interactive 365-day GitHub-style contribution heatmap with click-to-backfill, current and best streak counters, completion rate trend charts (7D / 30D / 90D / 1Y), community leaderboard, XP level progression, achievement badges, light and dark monochrome zinc modes, browser push notification reminders, CSV export, JSON full backup & restore, PWA install prompt and Android home screen shortcuts.
- Free Plan: Up to 5 active habits, full-year heatmap, streaks, leaderboard, CSV export, JSON backup, Light/Dark zinc + emerald theme.
- Pro Plan ($3/month, sold together on a 12-month annual cycle = $36.00/year; interactive preview switcher in Settings): Unlimited habits, Advanced Analytics (day-of-week consistency, 90-day moving average, reliability ranking), Cloud Syncing via Firebase Firestore (free Spark tier), and 5 custom accent themes (Emerald, Ocean Cobalt, Amber Gold, Violet Dusk, Rose Quartz). Streak loyalty discounts apply to the annual cycle: 3 months (90d) = 5% off ($34.20/yr), 6 months (180d) = 7% off ($33.48/yr), 9 months (270d) = 10% off ($32.40/yr), and 12 months (365d) = 20% off ($28.80/yr).
- Cloud Sync & Auth: Uses Firebase Authentication (Google Sign-In popup) and Firestore Enterprise free tier (50k reads, 40k writes daily). Works offline/local-first even before signing in.
- Rust Backend Blueprint: Available inside the Blueprint view using Axum + Tokio + SQLx + PostgreSQL (Neon/Supabase free tier) or SQLite (Turso), deployed in Docker on Render free tier (sleeps after 15m idle; 30-60s cold start).
- Play Store Launch (TWA): Wrap the HTTPS PWA using Bubblewrap CLI or PWABuilder into a signed Android App Bundle (.aab), serve /.well-known/assetlinks.json. Be honest: Google Play Console charges a one-time $25 USD registration fee and requires 12 closed testers for 14 days for personal accounts. For $0 cost, users can install directly via Chrome/Safari "Add to Home Screen".
- Home Screen Widgets: Web PWAs provide app shortcuts and notifications; true Android home screen widgets require adding a native Kotlin AppWidgetProvider bridge inside the Android wrapper project (blueprint provided in the app).

Style rules:
- Be concise, warm, practical, and clear.
- Format responses cleanly in short paragraphs or simple bullet points.
- Never claim Google Play Console is free; always clarify the one-time $25 fee when asked.
- Never ask users for API keys or passwords.`;

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'cadence-api' });
});

interface ChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
}

app.post('/api/support', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please check Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { message?: unknown; history?: unknown };
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message || message.length > 2000) {
      res.status(400).json({ error: 'Please provide a question between 1 and 2,000 characters.' });
      return;
    }

    const rawHistory = Array.isArray(body?.history) ? body.history : [];
    const safeHistory: ChatMessageInput[] = rawHistory
      .filter((item): item is ChatMessageInput => {
        if (!item || typeof item !== 'object') return false;
        const candidate = item as Record<string, unknown>;
        return (
          (candidate.role === 'user' || candidate.role === 'assistant') &&
          typeof candidate.text === 'string' &&
          candidate.text.trim().length > 0 &&
          candidate.text.length <= 2000
        );
      })
      .slice(-10);

    const inputSteps = safeHistory.length > 0
      ? [
          ...safeHistory.map((turn) => ({
            type: turn.role === 'user' ? ('user_input' as const) : ('model_output' as const),
            content: [{ type: 'text' as const, text: turn.text }],
          })),
          {
            type: 'user_input' as const,
            content: [{ type: 'text' as const, text: message }],
          },
        ]
      : message;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputSteps,
      system_instruction: SUPPORT_SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'Support assistant returned an empty response. Please try again.' });
      return;
    }

    res.json({ reply });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unexpected server error';
    console.error('Support API error:', msg);
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      res.status(429).json({
        error: 'The AI help desk is temporarily rate-limited on the free tier. Please wait a moment and retry.',
      });
      return;
    }
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
      res.status(403).json({
        error: 'Please check your Gemini API key in Settings > Secrets.',
      });
      return;
    }
    res.status(500).json({ error: 'Unable to reach the support assistant right now. Please try again.' });
  }
});

app.post('/api/voiceover', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please check Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { text?: unknown; voice?: unknown; style?: unknown };
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!text || text.length > 700) {
      res.status(400).json({ error: 'Please provide a voiceover script between 1 and 700 characters.' });
      return;
    }

    const requestedVoice = typeof body?.voice === 'string' ? body.voice.trim() : 'Kore';
    const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Kore';
    const style =
      typeof body?.style === 'string' && body.style.trim().length > 0 && body.style.trim().length <= 160
        ? body.style.trim()
        : 'Warm, calm, modern product narrator with clear pacing and brief natural pauses between sentences';

    const cacheKey = `${voice}::${style}::${text}`;
    const cached = voiceoverCache.get(cacheKey);
    if (cached) {
      res.json({ audioBase64: cached.data, mimeType: cached.mimeType, voice, cached: true });
      return;
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'en-US',
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'Voiceover service returned empty audio. Please try again.' });
      return;
    }

    const mimeType = audio.mime_type || 'audio/wav';
    if (voiceoverCache.size >= 12) {
      const oldestKey = voiceoverCache.keys().next().value;
      if (oldestKey) voiceoverCache.delete(oldestKey);
    }
    voiceoverCache.set(cacheKey, { data: audio.data, mimeType });

    res.json({ audioBase64: audio.data, mimeType, voice, cached: false });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unexpected server error';
    console.error('Voiceover API error:', msg);
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      res.status(429).json({
        error: 'Voiceover generation is temporarily rate-limited on the free tier. Please wait a moment and retry.',
      });
      return;
    }
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
      res.status(403).json({
        error: 'Please check your Gemini API key in Settings > Secrets.',
      });
      return;
    }
    res.status(500).json({ error: 'Unable to generate voiceover audio right now. Please try again.' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      plugins: [
        {
          name: 'cadence-no-hmr-ws',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('/vite/dist/client/client.mjs') || id.endsWith('/@vite/client')) {
              return code
                .replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR WebSocket disabled in middleware mode */',
                )
                .replace(
                  'else throw new SendBeforeConnectError("send was called before connect");',
                  'else return;',
                );
            }
          },
        },
      ],
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { dotfiles: 'allow' }));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cadence server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
