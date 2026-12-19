export type MusicStyle = 'lite' | 'pulse' | 'calm' | 'off';

const NOTE_FREQ: Record<string, number> = {
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
};

interface ChordBlock {
  start: number;
  dur: number;
  bass: string;
  pad: string[];
  arp: string[];
}

// 24s progression in F Major / D minor aligned to the 5 video scenes:
// 0-4.5s Hook | 4.5-10s Heatmap | 10-15s Streaks | 15-20s Pricing | 20-24s End Card
const PROGRESSION: ChordBlock[] = [
  { start: 0.0, dur: 4.5, bass: 'F2', pad: ['F3', 'A3', 'C4', 'E4', 'G4'], arp: ['C4', 'F4', 'A4', 'G4'] },
  { start: 4.5, dur: 2.75, bass: 'D3', pad: ['D3', 'F3', 'A3', 'C4', 'E4'], arp: ['A4', 'F4', 'D4', 'E4', 'F4', 'A4'] },
  { start: 7.25, dur: 2.75, bass: 'Bb2', pad: ['Bb3', 'D4', 'F4', 'A4'], arp: ['D4', 'F4', 'A4', 'Bb4', 'A4', 'F4'] },
  { start: 10.0, dur: 2.5, bass: 'C3', pad: ['C4', 'E4', 'G4', 'A4'], arp: ['E4', 'G4', 'A4', 'C5', 'G4', 'E4'] },
  { start: 12.5, dur: 2.5, bass: 'F2', pad: ['F3', 'A3', 'C4', 'E4'], arp: ['F4', 'A4', 'C5', 'A4', 'G4', 'F4'] },
  { start: 15.0, dur: 2.5, bass: 'D3', pad: ['D3', 'F3', 'A3', 'C4'], arp: ['D4', 'F4', 'A4', 'C5', 'D5', 'A4'] },
  { start: 17.5, dur: 2.5, bass: 'Bb2', pad: ['Bb3', 'D4', 'F4', 'C5'], arp: ['F4', 'G4', 'A4', 'C5', 'F5', 'C5'] },
  { start: 20.0, dur: 4.0, bass: 'F2', pad: ['F3', 'A3', 'C4', 'E4', 'G4'], arp: ['F4', 'C5', 'E5', 'G4'] },
];

const SCENE_CHIMES = [4.5, 10.0, 15.0, 20.0];
const TOTAL_DURATION = 24.0;
const VOICEOVER_LEAD_IN = 0.25;

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const len = Math.floor(sampleRate * 0.12);
  const buf = ctx.createBuffer(1, len, sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

export async function decodeAudioBase64(base64: string): Promise<AudioBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    return await ctx.decodeAudioData(bytes.buffer.slice(0));
  } finally {
    ctx.close().catch(() => {});
  }
}

export interface PromoAudioHandle {
  ctx: AudioContext;
  stream: MediaStream | null;
  stop: () => void;
}

/**
 * Schedules a royalty-free 24-second soundtrack and optional decoded voiceover
 * starting at `offsetSec`. Automatically ducks the background music while the
 * voiceover is speaking. Outputs to speakers and/or returns a `MediaStream` for
 * muxing into a MediaRecorder `.webm` export.
 */
export function startPromoAudio(options: {
  style: MusicStyle;
  offsetSec?: number;
  playToSpeakers?: boolean;
  captureStream?: boolean;
  voiceoverBuffer?: AudioBuffer | null;
  voiceoverVolume?: number;
  musicVolume?: number;
}): PromoAudioHandle | null {
  const hasMusic = options.style !== 'off';
  const hasVoice = Boolean(options.voiceoverBuffer);
  if (!hasMusic && !hasVoice) return null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  const ctx = new AudioCtx();
  const offset = Math.max(0, Math.min(23.8, options.offsetSec ?? 0));
  const now = ctx.currentTime + 0.03;
  const endRel = TOTAL_DURATION - offset;
  const isPulse = options.style === 'pulse';
  const isLite = options.style === 'lite';

  // Final master bus: compressor for glue + loudness balance
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 18;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.22;

  if (options.playToSpeakers !== false) {
    comp.connect(ctx.destination);
  }

  let stream: MediaStream | null = null;
  if (options.captureStream && typeof ctx.createMediaStreamDestination === 'function') {
    const dest = ctx.createMediaStreamDestination();
    comp.connect(dest);
    stream = dest.stream;
  }

  // Schedule voiceover first so we know its active window for music ducking
  let voiceEndTimelineSec = 0;
  if (options.voiceoverBuffer) {
    const vBuf = options.voiceoverBuffer;
    // Gently speed up only if slightly longer than 23.3s so nothing gets clipped
    const availableWindow = TOTAL_DURATION - VOICEOVER_LEAD_IN - 0.35;
    const playbackRate =
      vBuf.duration > availableWindow
        ? Math.min(1.18, vBuf.duration / availableWindow)
        : 1.0;
    const effectiveDur = vBuf.duration / playbackRate;
    voiceEndTimelineSec = VOICEOVER_LEAD_IN + effectiveDur;

    const voiceOffsetInBuf = Math.max(0, (offset - VOICEOVER_LEAD_IN) * playbackRate);
    if (voiceOffsetInBuf < vBuf.duration - 0.05) {
      const startDelay = Math.max(0, VOICEOVER_LEAD_IN - offset);
      const vSrc = ctx.createBufferSource();
      vSrc.buffer = vBuf;
      vSrc.playbackRate.value = playbackRate;

      // Subtle broadcast voice chain: roll off rumble + gentle clarity lift
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 85;

      const presence = ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 3200;
      presence.Q.value = 1.0;
      presence.gain.value = 2.0;

      const vGain = ctx.createGain();
      const targetVoiceVol = options.voiceoverVolume ?? 1.0;
      vGain.gain.setValueAtTime(0.0001, now + startDelay);
      vGain.gain.linearRampToValueAtTime(targetVoiceVol, now + startDelay + 0.06);

      vSrc.connect(hp);
      hp.connect(presence);
      presence.connect(vGain);
      vGain.connect(comp);
      vSrc.start(now + startDelay, voiceOffsetInBuf);
    }
  }

  // Schedule background music bed with automatic ducking beneath voiceover
  if (hasMusic) {
    const baseGain = isLite ? 0.28 : isPulse ? 0.46 : 0.36;
    const userMusicScale = options.musicVolume ?? 1.0;
    const fullLevel = baseGain * userMusicScale;
    const duckedLevel = hasVoice
      ? (isLite ? 0.14 : 0.17) * userMusicScale
      : fullLevel;

    const musicMaster = ctx.createGain();
    musicMaster.gain.setValueAtTime(0.0001, now);

    const startVol =
      hasVoice && offset < voiceEndTimelineSec ? duckedLevel : fullLevel;
    musicMaster.gain.linearRampToValueAtTime(
      startVol,
      now + Math.min(0.45, endRel * 0.2),
    );

    // Smoothly lift the lite bed back up once the narration finishes
    if (hasVoice && voiceEndTimelineSec > offset + 0.4 && voiceEndTimelineSec < TOTAL_DURATION - 1.8) {
      const liftStart = now + (voiceEndTimelineSec - offset);
      musicMaster.gain.setValueAtTime(duckedLevel, liftStart);
      musicMaster.gain.linearRampToValueAtTime(
        Math.min(fullLevel, isLite ? 0.26 * userMusicScale : fullLevel * 0.85),
        liftStart + 0.7,
      );
    }

    if (endRel > 1.8) {
      musicMaster.gain.setValueAtTime(
        hasVoice && voiceEndTimelineSec > TOTAL_DURATION - 1.7 ? duckedLevel : fullLevel * (hasVoice && isLite ? 0.9 : 1),
        now + endRel - 1.7,
      );
    }
    musicMaster.gain.exponentialRampToValueAtTime(0.0001, now + endRel);

    musicMaster.connect(comp);

    // Subtle stereo-style echo bus for plucks & chimes
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = isLite ? 0.34 : 0.27;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = isLite ? 1400 : 1900;
    const delayFb = ctx.createGain();
    delayFb.gain.value = isPulse ? 0.28 : 0.34;
    const delayWet = ctx.createGain();
    delayWet.gain.value = isLite ? 0.2 : 0.24;

    delay.connect(delayFilter);
    delayFilter.connect(delayFb);
    delayFb.connect(delay);
    delayFilter.connect(delayWet);
    delayWet.connect(musicMaster);

    const noiseBuf = createNoiseBuffer(ctx);

    const schedulePad = (freq: number, startAbs: number, dur: number, vol: number) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = isLite ? 'sine' : 'triangle';
      osc1.frequency.setValueAtTime(freq, startAbs);
      osc2.frequency.setValueAtTime(freq * (isLite ? 1.0018 : 1.0025), startAbs);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isPulse ? 980 : isLite ? 620 : 720, startAbs);
      filter.frequency.linearRampToValueAtTime(isPulse ? 1450 : isLite ? 860 : 1020, startAbs + dur * 0.6);

      gain.gain.setValueAtTime(0.0001, startAbs);
      gain.gain.linearRampToValueAtTime(vol, startAbs + Math.min(0.55, dur * 0.28));
      gain.gain.setValueAtTime(vol * 0.85, startAbs + Math.max(0.6, dur - 0.6));
      gain.gain.exponentialRampToValueAtTime(0.0001, startAbs + dur + 0.15);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(musicMaster);

      osc1.start(startAbs);
      osc2.start(startAbs);
      osc1.stop(startAbs + dur + 0.2);
      osc2.stop(startAbs + dur + 0.2);
    };

    const scheduleBass = (freq: number, startAbs: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAbs);

      gain.gain.setValueAtTime(0.0001, startAbs);
      gain.gain.linearRampToValueAtTime(isPulse ? 0.22 : isLite ? 0.11 : 0.14, startAbs + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAbs + dur);

      osc.connect(gain);
      gain.connect(musicMaster);
      osc.start(startAbs);
      osc.stop(startAbs + dur + 0.05);
    };

    const schedulePluck = (freq: number, startAbs: number, vol: number) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = isPulse ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, startAbs);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isLite ? 1600 : 2400, startAbs);
      filter.frequency.exponentialRampToValueAtTime(520, startAbs + 0.45);

      gain.gain.setValueAtTime(0.0001, startAbs);
      gain.gain.linearRampToValueAtTime(vol, startAbs + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAbs + (isLite ? 0.72 : 0.55));

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(musicMaster);
      gain.connect(delay);

      osc.start(startAbs);
      osc.stop(startAbs + 0.78);
    };

    const scheduleKick = (startAbs: number, vol: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, startAbs);
      osc.frequency.exponentialRampToValueAtTime(42, startAbs + 0.13);

      gain.gain.setValueAtTime(vol, startAbs);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAbs + 0.22);

      osc.connect(gain);
      gain.connect(musicMaster);
      osc.start(startAbs);
      osc.stop(startAbs + 0.24);
    };

    const scheduleHat = (startAbs: number, vol: number) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 6500;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, startAbs);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAbs + 0.045);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(musicMaster);
      src.start(startAbs);
      src.stop(startAbs + 0.055);
    };

    for (const block of PROGRESSION) {
      const blockEnd = block.start + block.dur;
      if (blockEnd <= offset) continue;

      const effStart = Math.max(block.start, offset);
      const effDur = blockEnd - effStart;
      const absStart = now + (effStart - offset);

      const padVol = isLite ? 0.062 : isPulse ? 0.055 : 0.068;
      for (const note of block.pad) {
        const f = NOTE_FREQ[note];
        if (f) schedulePad(f, absStart, effDur, padVol);
      }

      const bassFreq = NOTE_FREQ[block.bass];
      if (bassFreq) scheduleBass(bassFreq, absStart, Math.min(effDur, 2.3));

      const stepDur = isLite ? 0.92 : isPulse ? 0.34 : 0.56;
      const arpCount = Math.floor(block.dur / stepDur);
      for (let i = 0; i < arpCount; i++) {
        const tPos = block.start + i * stepDur;
        if (tPos < offset || tPos > 23.0) continue;
        const note = block.arp[i % block.arp.length];
        const f = NOTE_FREQ[note];
        if (f) {
          const energy = tPos >= 4.5 && tPos < 20.0 ? 1.0 : 0.72;
          const basePluckVol = isLite ? 0.036 : isPulse ? 0.08 : 0.055;
          schedulePluck(f, now + (tPos - offset), basePluckVol * energy);
        }
      }
    }

    if (isPulse) {
      const beatSec = 60 / 110;
      for (let tPos = 4.5; tPos < 20.0; tPos += beatSec) {
        if (tPos >= offset) {
          const lift = tPos >= 10.0 ? 0.24 : 0.16;
          scheduleKick(now + (tPos - offset), lift);
        }
        const offbeat = tPos + beatSec / 2;
        if (offbeat >= offset && offbeat < 20.0) {
          scheduleHat(now + (offbeat - offset), 0.028);
        }
      }
    }

    for (const cut of SCENE_CHIMES) {
      if (cut >= offset && cut < 23.5) {
        const tAbs = now + (cut - offset);
        const chimeVol = isLite ? 0.028 : 0.055;
        schedulePluck(NOTE_FREQ.C5, tAbs, chimeVol);
        schedulePluck(NOTE_FREQ.G5, tAbs + 0.09, chimeVol * 0.68);
      }
    }
  }

  const stop = () => {
    try {
      ctx.close();
    } catch {
      // Already closed
    }
  };

  return { ctx, stream, stop };
}

/** Backwards-compatible alias */
export const startPromoMusic = startPromoAudio;
