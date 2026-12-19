import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Loader2, Mic, Music, Pause, Play, RotateCcw, Trash2, Volume2, VolumeX } from 'lucide-react';
import {
  decodeAudioBase64,
  startPromoAudio,
  type MusicStyle,
  type PromoAudioHandle,
} from '../lib/promoMusic';

type AspectKey = '16:9' | '9:16' | '1:1';
type VoiceOption = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';

const ASPECT_CONFIG: Record<AspectKey, { label: string; use: string; w: number; h: number }> = {
  '16:9': { label: '16:9 Landscape', use: 'YouTube & Product Hunt', w: 1280, h: 720 },
  '9:16': { label: '9:16 Vertical', use: 'Instagram Reels & Shorts', w: 720, h: 1280 },
  '1:1': { label: '1:1 Square', use: 'X (Twitter) & Reddit', w: 720, h: 720 },
};

const VOICE_OPTIONS: { id: VoiceOption; label: string; tone: string }[] = [
  { id: 'Kore', label: 'Kore', tone: 'Warm & clear' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Bright & light' },
  { id: 'Puck', label: 'Puck', tone: 'Upbeat' },
  { id: 'Charon', label: 'Charon', tone: 'Calm & deep' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Confident' },
];

const DEFAULT_SCRIPT =
  'Meet Cadence — a minimalist daily habit tracker. See your whole year in a crisp contribution heatmap, and build daily streaks with XP and badges. Go Pro for just three dollars a month billed annually, and save up to twenty percent when you keep your streak. Start free today.';

const DURATION_SEC = 24;

function getAccentPalette() {
  const styles = getComputedStyle(document.documentElement);
  return {
    accent: styles.getPropertyValue('--accent').trim() || '#10b981',
    h1: styles.getPropertyValue('--heat-1').trim() || '#064e3b',
    h2: styles.getPropertyValue('--heat-2').trim() || '#047857',
    h3: styles.getPropertyValue('--heat-3').trim() || '#10b981',
    h4: styles.getPropertyValue('--heat-4').trim() || '#6ee7b7',
  };
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPromoFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ReturnType<typeof getAccentPalette>,
) {
  const isVertical = h > w;
  const isSquare = h === w;
  const unit = Math.min(w, h) / 720;

  // Base crisp monochrome zinc canvas
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural grid background
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  const step = Math.round(56 * unit);
  for (let x = 0; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Soft top-center ambient glow
  const grad = ctx.createRadialGradient(w / 2, h * 0.25, 10, w / 2, h * 0.4, Math.max(w, h) * 0.65);
  grad.addColorStop(0, `${palette.accent}22`);
  grad.addColorStop(1, 'rgba(9,9,11,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Determine scene fade helper
  const sceneAlpha = (start: number, end: number) => {
    const fade = 0.4;
    if (t < start || t > end) return 0;
    if (t < start + fade) return (t - start) / fade;
    if (t > end - fade) return (end - t) / fade;
    return 1;
  };

  const cx = w / 2;
  const cy = h / 2;
  const fontDisplay = '"Plus Jakarta Sans", system-ui, sans-serif';
  const fontMono = '"JetBrains Mono", ui-monospace, monospace';

  // Scene 1: Brand Hook (0 - 4.5s)
  if (t <= 4.5) {
    const a = sceneAlpha(0, 4.5);
    ctx.save();
    ctx.globalAlpha = a;
    const p = easeOutCubic(Math.min(1, t / 1.1));

    // 3x3 Cadence emblem
    const gridSize = 112 * unit;
    const gap = 10 * unit;
    const cell = (gridSize - gap * 2) / 3;
    const gx = cx - gridSize / 2;
    const gy = cy - (isVertical ? 140 : 120) * unit;
    const fills = ['#27272a', palette.h1, palette.accent, palette.h4, palette.accent, palette.h3, palette.h2, palette.accent, palette.accent];

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        const cp = easeOutCubic(Math.min(1, Math.max(0, (t - idx * 0.06) / 0.5)));
        const s = cell * (0.4 + 0.6 * cp);
        const rx = gx + c * (cell + gap) + (cell - s) / 2;
        const ry = gy + r * (cell + gap) + (cell - s) / 2;
        ctx.fillStyle = fills[idx];
        roundRectPath(ctx, rx, ry, s, s, 6 * unit);
        ctx.fill();
      }
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fafafa';
    ctx.font = `700 ${Math.round((isVertical ? 84 : 88) * unit)}px ${fontDisplay}`;
    ctx.fillText('Cadence', cx, cy + (isVertical ? 56 : 58) * unit + (1 - p) * 20 * unit);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = `500 ${Math.round((isVertical ? 28 : 26) * unit)}px ${fontDisplay}`;
    ctx.fillText('Minimalist daily habit tracker.', cx, cy + (isVertical ? 112 : 108) * unit);

    ctx.fillStyle = palette.accent;
    ctx.font = `600 ${Math.round(18 * unit)}px ${fontMono}`;
    ctx.fillText('FREE FOREVER · PWA & ANDROID READY', cx, cy + (isVertical ? 168 : 158) * unit);
    ctx.restore();
  }

  // Scene 2: Full-Year Contribution Heatmap (4.5 - 10s)
  if (t >= 4.5 && t <= 10) {
    const a = sceneAlpha(4.5, 10);
    const local = t - 4.5;
    ctx.save();
    ctx.globalAlpha = a;

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.accent;
    ctx.font = `600 ${Math.round(18 * unit)}px ${fontMono}`;
    ctx.fillText('01 · CONSISTENCY AT A GLANCE', cx, (isVertical ? 260 : 120) * unit);

    ctx.fillStyle = '#fafafa';
    ctx.font = `700 ${Math.round((isSquare ? 46 : 52) * unit)}px ${fontDisplay}`;
    ctx.fillText('365-day heatmap', cx, (isVertical ? 326 : 182) * unit);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = `400 ${Math.round(22 * unit)}px ${fontDisplay}`;
    ctx.fillText('GitHub-style grid · click any day to backfill', cx, (isVertical ? 372 : 224) * unit);

    const cols = isVertical ? 18 : 28;
    const rows = 7;
    const cSize = (isVertical ? 26 : 24) * unit;
    const cGap = 6 * unit;
    const totalW = cols * cSize + (cols - 1) * cGap;
    const totalH = rows * cSize + (rows - 1) * cGap;
    const ox = cx - totalW / 2;
    const oy = cy + (isVertical ? 10 : 50) * unit - totalH / 2;

    // Frame card
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 2;
    roundRectPath(ctx, ox - 28 * unit, oy - 28 * unit, totalW + 56 * unit, totalH + 56 * unit, 20 * unit);
    ctx.fill();
    ctx.stroke();

    const heatColors = ['#27272a', palette.h1, palette.h2, palette.h3, palette.h4];
    for (let col = 0; col < cols; col++) {
      for (let row = 0; row < rows; row++) {
        const wave = Math.max(0, Math.min(1, (local * 1.4 - (col * 0.08 + row * 0.04)) * 2.2));
        const pseudo = (col * 37 + row * 17 + col * row * 3) % 11;
        const lvl = pseudo === 0 ? 0 : pseudo < 3 ? 1 : pseudo < 6 ? 2 : pseudo < 9 ? 3 : 4;
        ctx.fillStyle = wave > 0.1 ? heatColors[lvl] : '#27272a';
        const rx = ox + col * (cSize + cGap);
        const ry = oy + row * (cSize + cGap);
        roundRectPath(ctx, rx, ry, cSize, cSize, 5 * unit);
        ctx.fill();
      }
    }

    ctx.fillStyle = '#71717a';
    ctx.font = `500 ${Math.round(16 * unit)}px ${fontMono}`;
    ctx.fillText('DAILY & WEEKLY GOALS · CSV & JSON BACKUPS', cx, oy + totalH + 74 * unit);
    ctx.restore();
  }

  // Scene 3: Streaks, Ring, Leaderboard & Badges (10 - 15s)
  if (t >= 10 && t <= 15) {
    const a = sceneAlpha(10, 15);
    const local = t - 10;
    const p = easeOutCubic(Math.min(1, local / 1.6));
    ctx.save();
    ctx.globalAlpha = a;

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.accent;
    ctx.font = `600 ${Math.round(18 * unit)}px ${fontMono}`;
    ctx.fillText('02 · STAY MOTIVATED', cx, (isVertical ? 260 : 120) * unit);

    ctx.fillStyle = '#fafafa';
    ctx.font = `700 ${Math.round((isSquare ? 44 : 50) * unit)}px ${fontDisplay}`;
    ctx.fillText('Streaks, XP & Leaderboard', cx, (isVertical ? 324 : 182) * unit);

    const ringX = isVertical ? cx : cx - 170 * unit;
    const ringY = isVertical ? cy - 20 * unit : cy + 56 * unit;
    const rad = 98 * unit;

    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 18 * unit;
    ctx.beginPath();
    ctx.arc(ringX, ringY, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = palette.accent;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ringX, ringY, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (0.94 * p));
    ctx.stroke();

    ctx.fillStyle = '#fafafa';
    ctx.font = `700 ${Math.round(48 * unit)}px ${fontMono}`;
    ctx.fillText(`${Math.round(94 * p)}%`, ringX, ringY + 12 * unit);
    ctx.fillStyle = '#a1a1aa';
    ctx.font = `500 ${Math.round(15 * unit)}px ${fontMono}`;
    ctx.fillText('TODAY', ringX, ringY + 42 * unit);

    const stats = [
      { label: 'CURRENT STREAK', val: `${Math.round(42 * p)}d` },
      { label: 'TOTAL XP', val: `${Math.round(2840 * p).toLocaleString()}` },
      { label: 'BADGES UNLOCKED', val: `${Math.round(7 * p)} / 8` },
    ];
    const startX = isVertical ? cx - 220 * unit : cx + 30 * unit;
    const startY = isVertical ? cy + 160 * unit : cy - 58 * unit;
    const cardW = isVertical ? 440 * unit : 340 * unit;
    const cardH = 68 * unit;

    stats.forEach((s, i) => {
      const y = startY + i * (cardH + 14 * unit);
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#27272a';
      ctx.lineWidth = 1.5;
      roundRectPath(ctx, startX, y, cardW, cardH, 14 * unit);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#a1a1aa';
      ctx.font = `500 ${Math.round(13 * unit)}px ${fontMono}`;
      ctx.fillText(s.label, startX + 22 * unit, y + 40 * unit);

      ctx.textAlign = 'right';
      ctx.fillStyle = i === 0 ? palette.accent : '#fafafa';
      ctx.font = `700 ${Math.round(28 * unit)}px ${fontMono}`;
      ctx.fillText(s.val, startX + cardW - 22 * unit, y + 44 * unit);
    });

    ctx.restore();
  }

  // Scene 4: Pricing & Streak Loyalty Discounts (15 - 20s)
  if (t >= 15 && t <= 20) {
    const a = sceneAlpha(15, 20);
    const local = t - 15;
    ctx.save();
    ctx.globalAlpha = a;

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.accent;
    ctx.font = `600 ${Math.round(18 * unit)}px ${fontMono}`;
    ctx.fillText('03 · STREAK LOYALTY PRICING', cx, (isVertical ? 240 : 112) * unit);

    ctx.fillStyle = '#fafafa';
    ctx.font = `700 ${Math.round((isSquare ? 42 : 48) * unit)}px ${fontDisplay}`;
    ctx.fillText('$3/mo billed annually', cx, (isVertical ? 304 : 172) * unit);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = `400 ${Math.round(22 * unit)}px ${fontDisplay}`;
    ctx.fillText('$36/year base · Keep your streak to save up to 20%', cx, (isVertical ? 350 : 214) * unit);

    const tiers = [
      { m: '3 MO', off: '-5%', price: '$34.20/yr', frac: 0.35 },
      { m: '6 MO', off: '-7%', price: '$33.48/yr', frac: 0.55 },
      { m: '9 MO', off: '-10%', price: '$32.40/yr', frac: 0.75 },
      { m: '12 MO', off: '-20%', price: '$28.80/yr', frac: 1.0 },
    ];
    const barAreaW = isVertical ? 520 * unit : 660 * unit;
    const barX = cx - barAreaW / 2;
    const baseY = cy + (isVertical ? 140 : 140) * unit;
    const barGap = 22 * unit;
    const barW = (barAreaW - barGap * 3) / 4;
    const maxBarH = (isVertical ? 280 : 210) * unit;

    tiers.forEach((tier, idx) => {
      const bp = easeOutCubic(Math.min(1, Math.max(0, (local - idx * 0.22) / 0.8)));
      const bh = Math.max(18 * unit, maxBarH * tier.frac * bp);
      const bx = barX + idx * (barW + barGap);
      const by = baseY - bh;

      ctx.fillStyle = idx === 3 ? palette.accent : '#27272a';
      ctx.strokeStyle = idx === 3 ? palette.h4 : '#3f3f46';
      ctx.lineWidth = 2;
      roundRectPath(ctx, bx, by, barW, bh, 12 * unit);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = idx === 3 ? '#09090b' : palette.accent;
      ctx.font = `700 ${Math.round(24 * unit)}px ${fontMono}`;
      ctx.fillText(tier.off, bx + barW / 2, by + Math.min(44 * unit, bh - 10 * unit));

      ctx.fillStyle = '#fafafa';
      ctx.font = `700 ${Math.round(18 * unit)}px ${fontMono}`;
      ctx.fillText(tier.m, bx + barW / 2, baseY + 32 * unit);

      ctx.fillStyle = '#a1a1aa';
      ctx.font = `500 ${Math.round(15 * unit)}px ${fontMono}`;
      ctx.fillText(tier.price, bx + barW / 2, baseY + 58 * unit);
    });

    ctx.restore();
  }

  // Scene 5: End Card CTA (20 - 24s)
  if (t >= 20) {
    const a = sceneAlpha(20, 24);
    ctx.save();
    ctx.globalAlpha = a;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fafafa';
    ctx.font = `800 ${Math.round((isVertical ? 76 : 82) * unit)}px ${fontDisplay}`;
    ctx.fillText('Cadence', cx, cy - 42 * unit);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = `500 ${Math.round(26 * unit)}px ${fontDisplay}`;
    ctx.fillText('Track daily. Keep your streak. Save up to 20%.', cx, cy + 18 * unit);

    const btnW = 360 * unit;
    const btnH = 68 * unit;
    ctx.fillStyle = palette.accent;
    roundRectPath(ctx, cx - btnW / 2, cy + 62 * unit, btnW, btnH, 16 * unit);
    ctx.fill();

    ctx.fillStyle = '#09090b';
    ctx.font = `700 ${Math.round(22 * unit)}px ${fontDisplay}`;
    ctx.fillText('Start Free Today', cx, cy + 104 * unit);

    ctx.fillStyle = '#71717a';
    ctx.font = `500 ${Math.round(16 * unit)}px ${fontMono}`;
    ctx.fillText('PWA · ANDROID · FIREBASE · AI HELP DESK', cx, cy + 178 * unit);
    ctx.restore();
  }

  // Subtle bottom progress hairline
  const pct = Math.min(1, t / DURATION_SEC);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, h - 4, w, 4);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, h - 4, w * pct, 4);
}

export const PromoVideoStudio: React.FC = () => {
  const [aspect, setAspect] = useState<AspectKey>('16:9');
  const [playing, setPlaying] = useState(true);
  const [musicStyle, setMusicStyle] = useState<MusicStyle>('lite');
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [voice, setVoice] = useState<VoiceOption>('Kore');
  const [script, setScript] = useState(DEFAULT_SCRIPT);
  const [generatingVoice, setGeneratingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceBuffer, setVoiceBuffer] = useState<AudioBuffer | null>(null);
  const [voiceMeta, setVoiceMeta] = useState<{ voice: VoiceOption; durationSec: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timeRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioRef = useRef<PromoAudioHandle | null>(null);

  const cfg = ASPECT_CONFIG[aspect];
  const hasAnyAudio = musicStyle !== 'off' || Boolean(voiceBuffer);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.stop();
      audioRef.current = null;
    }
  }, []);

  const restartPreviewAudio = useCallback(
    (offsetSec: number, styleOverride?: MusicStyle, voiceOverride?: AudioBuffer | null) => {
      stopAudio();
      const targetStyle = styleOverride ?? musicStyle;
      const targetVoice = voiceOverride === undefined ? voiceBuffer : voiceOverride;
      if (targetStyle === 'off' && !targetVoice) return;
      const handle = startPromoAudio({
        style: targetStyle,
        offsetSec,
        playToSpeakers: true,
        captureStream: false,
        voiceoverBuffer: targetVoice,
      });
      if (handle) {
        if (handle.ctx.state === 'suspended') {
          handle.ctx.resume().catch(() => {});
        }
        audioRef.current = handle;
      }
    },
    [musicStyle, voiceBuffer, stopAudio],
  );

  useEffect(() => () => stopAudio(), [stopAudio]);

  const renderAt = useCallback((sec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawPromoFrame(ctx, canvas.width, canvas.height, sec, getAccentPalette());
  }, []);

  useEffect(() => {
    renderAt(timeRef.current);
  }, [aspect, renderAt]);

  useEffect(() => {
    if (!playing || recording) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
      return;
    }

    const tick = (ts: number) => {
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const dt = (ts - lastTsRef.current) / 1000;
      lastTsRef.current = ts;

      const prevTime = timeRef.current;
      timeRef.current = (timeRef.current + dt) % DURATION_SEC;
      if (audioUnlocked && hasAnyAudio && timeRef.current < prevTime) {
        restartPreviewAudio(0);
      }
      setProgress(timeRef.current / DURATION_SEC);
      renderAt(timeRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, recording, audioUnlocked, hasAnyAudio, renderAt, restartPreviewAudio]);

  const handleTogglePlay = () => {
    const nextPlaying = !playing;
    setPlaying(nextPlaying);
    if (nextPlaying) {
      setAudioUnlocked(true);
      restartPreviewAudio(timeRef.current);
    } else {
      stopAudio();
    }
  };

  const handleRestart = () => {
    timeRef.current = 0;
    setProgress(0);
    renderAt(0);
    if (playing) {
      setAudioUnlocked(true);
      restartPreviewAudio(0);
    }
  };

  const handleMusicStyleChange = (nextStyle: MusicStyle) => {
    setMusicStyle(nextStyle);
    setAudioUnlocked(true);
    if (nextStyle === 'off' && !voiceBuffer) {
      stopAudio();
    } else if (playing && !recording) {
      restartPreviewAudio(timeRef.current, nextStyle);
    }
  };

  const handleGenerateVoiceover = async () => {
    const trimmed = script.trim();
    if (!trimmed || generatingVoice || recording) return;
    setGeneratingVoice(true);
    setVoiceError(null);
    setStatusNote(null);

    try {
      const res = await fetch('/api/voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed, voice }),
      });
      const data = (await res.json()) as { audioBase64?: string; error?: string };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'Could not generate voiceover audio.');
      }

      const decoded = await decodeAudioBase64(data.audioBase64);
      setVoiceBuffer(decoded);
      setVoiceMeta({ voice, durationSec: decoded.duration });
      setAudioUnlocked(true);
      timeRef.current = 0;
      setProgress(0);
      renderAt(0);
      setPlaying(true);
      restartPreviewAudio(0, musicStyle, decoded);

      const musicLabel =
        musicStyle === 'off'
          ? 'no music'
          : musicStyle === 'lite'
            ? 'ducked Lite Ambient music'
            : musicStyle === 'pulse'
              ? 'ducked Warm Pulse music'
              : 'ducked Calm Glass music';
      setStatusNote(
        `Voiceover ready (${voice}, ${decoded.duration.toFixed(1)}s) — playing synced with ${musicLabel}.`,
      );
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Unable to generate voiceover.');
    } finally {
      setGeneratingVoice(false);
    }
  };

  const handleRemoveVoiceover = () => {
    setVoiceBuffer(null);
    setVoiceMeta(null);
    setVoiceError(null);
    if (playing && !recording) {
      restartPreviewAudio(timeRef.current, musicStyle, null);
    }
  };

  const handleScrub = (val: number) => {
    timeRef.current = val * DURATION_SEC;
    setProgress(val);
    renderAt(timeRef.current);
    if (playing && audioUnlocked && hasAnyAudio && !recording) {
      restartPreviewAudio(timeRef.current);
    }
  };

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || recording) return;
    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      setStatusNote('Your browser does not support video recording. Try Chrome or Edge on desktop.');
      return;
    }

    stopAudio();
    setRecording(true);
    setPlaying(false);

    const musicName =
      musicStyle === 'lite'
        ? 'Lite Ambient'
        : musicStyle === 'pulse'
          ? 'Warm Pulse'
          : musicStyle === 'calm'
            ? 'Calm Glass'
            : '';
    const mixSummary =
      voiceBuffer && musicStyle !== 'off'
        ? `voiceover (${voiceMeta?.voice ?? voice}) + ducked ${musicName} music`
        : voiceBuffer
          ? `voiceover (${voiceMeta?.voice ?? voice})`
          : musicStyle !== 'off'
            ? `${musicName} music`
            : '';

    setStatusNote(
      mixSummary
        ? `Recording 24s promo video with ${mixSummary}…`
        : 'Recording 24s silent promo video in real time…',
    );

    const videoStream = canvas.captureStream(30);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    let recAudio: PromoAudioHandle | null = null;
    if (hasAnyAudio) {
      recAudio = startPromoAudio({
        style: musicStyle,
        offsetSec: 0,
        playToSpeakers: false,
        captureStream: true,
        voiceoverBuffer: voiceBuffer,
      });
      if (recAudio?.stream) {
        tracks.push(...recAudio.stream.getAudioTracks());
      }
    }

    const combinedStream = new MediaStream(tracks);
    const candidateMimes = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const mimeType =
      candidateMimes.find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: 3_500_000,
      audioBitsPerSecond: 128_000,
    });
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      recAudio?.stop();
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cadence-promo-${aspect.replace(':', 'x')}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setRecording(false);
      setPlaying(true);
      setStatusNote(
        `Downloaded cadence-promo-${aspect.replace(':', 'x')}.webm${mixSummary ? ` with ${mixSummary}` : ''} — ready for YouTube, X, Product Hunt, or free MP4 conversion for Instagram.`,
      );
    };

    recorder.start();
    const startTs = performance.now();

    const recordLoop = (now: number) => {
      const elapsed = (now - startTs) / 1000;
      if (elapsed >= DURATION_SEC) {
        renderAt(DURATION_SEC - 0.01);
        setProgress(1);
        recorder.stop();
        return;
      }
      timeRef.current = elapsed;
      setProgress(elapsed / DURATION_SEC);
      renderAt(elapsed);
      requestAnimationFrame(recordLoop);
    };

    requestAnimationFrame(recordLoop);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Free In-Browser Promo Video Generator (24s · 0 Cost)
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Renders a watermark-free animated video matching your active Cadence accent color. Export WebM directly from your browser.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800">
            {(Object.keys(ASPECT_CONFIG) as AspectKey[]).map((key) => (
              <button
                key={key}
                type="button"
                disabled={recording}
                onClick={() => setAspect(key)}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition cursor-pointer disabled:opacity-50 ${
                  aspect === key
                    ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>

        {/* Canvas viewport */}
        <div className="flex justify-center bg-zinc-950 rounded-xl p-3 sm:p-4 border border-zinc-800">
          <canvas
            ref={canvasRef}
            width={cfg.w}
            height={cfg.h}
            className={`rounded-lg max-w-full h-auto ${
              aspect === '9:16'
                ? 'max-h-[460px]'
                : aspect === '1:1'
                  ? 'max-h-[420px]'
                  : 'max-h-[420px]'
            }`}
          />
        </div>

        {/* Scrubber + Controls */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={1}
              step={0.002}
              value={progress}
              disabled={recording}
              onChange={(e) => handleScrub(Number(e.target.value))}
              aria-label="Promo video timeline"
              className="flex-1 accent-emerald-500 cursor-pointer"
            />
            <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400 min-w-[72px] text-right">
              {(progress * DURATION_SEC).toFixed(1)}s / {DURATION_SEC}s
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={recording}
                onClick={handleTogglePlay}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                disabled={recording}
                onClick={handleRestart}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>

              {/* Lite & royalty-free background music selector */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800">
                <span className="px-1.5 text-zinc-500 dark:text-zinc-400" aria-hidden="true">
                  <Music className="w-3.5 h-3.5" />
                </span>
                {(
                  [
                    ['lite', 'Lite Ambient'],
                    ['pulse', 'Warm Pulse'],
                    ['calm', 'Calm Glass'],
                    ['off', 'Mute'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    disabled={recording}
                    onClick={() => handleMusicStyleChange(id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                      musicStyle === id
                        ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-xs'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {!audioUnlocked && hasAnyAudio && (
                <button
                  type="button"
                  onClick={() => {
                    setAudioUnlocked(true);
                    if (playing) restartPreviewAudio(timeRef.current);
                  }}
                  className="flex items-center gap-1 text-xs font-medium accent-text hover:underline cursor-pointer"
                >
                  <VolumeX className="w-3.5 h-3.5" />
                  Tap to hear audio
                </button>
              )}
              {audioUnlocked && hasAnyAudio && playing && (
                <span className="hidden sm:inline-flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
                  <Volume2 className="w-3.5 h-3.5 accent-text" />
                  {voiceBuffer ? 'Voice + lite bed' : 'Music on'} · {cfg.use}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={recording}
              onClick={handleExportVideo}
              className="flex items-center gap-2 px-4 py-2 rounded-lg accent-bg accent-bg-hover text-zinc-950 text-xs font-semibold transition cursor-pointer disabled:opacity-60"
            >
              {recording ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Recording ({Math.round(progress * 100)}%)
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  Export {aspect} Video (.webm)
                </>
              )}
            </button>
          </div>

          {/* Voiceover generator & script */}
          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mic className="w-4 h-4 accent-text" />
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Voiceover Narration
                </span>
                {voiceMeta && (
                  <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    {voiceMeta.voice} · {voiceMeta.durationSec.toFixed(1)}s ready
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={voice}
                  disabled={generatingVoice || recording}
                  onChange={(e) => setVoice(e.target.value as VoiceOption)}
                  aria-label="Narrator voice"
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-800 dark:text-zinc-200 outline-none cursor-pointer disabled:opacity-50"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label} — {v.tone}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={generatingVoice || recording || !script.trim()}
                  onClick={handleGenerateVoiceover}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-semibold hover:opacity-90 transition cursor-pointer disabled:opacity-50"
                >
                  {generatingVoice ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Generating…
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" />
                      {voiceBuffer ? 'Regenerate Voice' : 'Generate Voiceover'}
                    </>
                  )}
                </button>

                {voiceBuffer && (
                  <button
                    type="button"
                    disabled={recording}
                    onClick={handleRemoveVoiceover}
                    aria-label="Remove voiceover"
                    className="p-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <textarea
              value={script}
              maxLength={700}
              rows={2}
              disabled={generatingVoice || recording}
              onChange={(e) => setScript(e.target.value)}
              aria-label="Promo video voiceover script"
              placeholder="Write a concise 20-second narration matching the video scenes…"
              className="w-full rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 resize-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="font-mono tabular-nums">
                {script.trim() ? script.trim().split(/\s+/).length : 0} words · {script.length}/700 chars
              </span>
              <span>
                Background music automatically softens while the narrator speaks and lifts on the end card.
              </span>
            </div>

            {voiceError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-lg px-3 py-2">
                {voiceError}
              </p>
            )}
          </div>

          {statusNote && (
            <p className="text-xs text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800/70 rounded-lg px-3.5 py-2.5">
              {statusNote}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
