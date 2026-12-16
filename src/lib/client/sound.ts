"use client";

// Built-in sound effects, synthesised with the Web Audio API (no audio files,
// no licensing). Browsers block audio until the user interacts with the page,
// so `unlockAudio()` runs on the first tap/click (see <SoundUnlocker/>).
// Sound is never required: if audio is locked or muted, `play()` is a no-op.

export type SoundName = "tick" | "whoosh" | "stop" | "fanfare" | "ding" | "bell" | "pop" | "drumroll" | "reveal" | "bonk";

export interface SoundSnapshot {
  /** Admin-controlled switch for the whole party. */
  globalEnabled: boolean;
  /** This device's own mute button. */
  localMuted: boolean;
  /** Browser allowed audio (user has interacted). */
  unlocked: boolean;
}

const MUTE_KEY = "xmas26-muted";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let snapshot: SoundSnapshot = { globalEnabled: true, localMuted: readLocalMuted(), unlocked: false };
const SERVER_SNAPSHOT: SoundSnapshot = { globalEnabled: true, localMuted: false, unlocked: false };
const listeners = new Set<() => void>();

function readLocalMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

function update(patch: Partial<SoundSnapshot>) {
  const next = { ...snapshot, ...patch };
  if (next.globalEnabled === snapshot.globalEnabled && next.localMuted === snapshot.localMuted && next.unlocked === snapshot.unlocked) return;
  snapshot = next;
  listeners.forEach((l) => l());
}

export function subscribeSound(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export const getSoundSnapshot = () => snapshot;
export const getServerSoundSnapshot = () => SERVER_SNAPSHOT;

export function setGlobalSound(enabled: boolean) {
  update({ globalEnabled: enabled });
}

export function setLocalMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* ignore */
  }
  update({ localMuted: muted });
}

export function unlockAudio() {
  if (typeof window === "undefined") return;
  try {
    if (!ctx) {
      const AC: typeof AudioContext | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
      ctx.onstatechange = () => update({ unlocked: ctx?.state === "running" });
    }
    if (ctx.state === "suspended") void ctx.resume().then(() => update({ unlocked: ctx?.state === "running" }));
    else update({ unlocked: ctx.state === "running" });
  } catch {
    /* audio unsupported – silently ignore */
  }
}

// ─── Synth primitives ─────────────────────────────────────────────────────────

interface ToneOpts {
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  slideTo?: number;
}

function tone(freq: number, start: number, dur: number, o: ToneOpts = {}) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(freq, t);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.3, t + (o.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

let noiseBuffer: AudioBuffer | null = null;
function noise(start: number, dur: number, gain: number, freq: number, q = 1, filter: BiquadFilterType = "bandpass") {
  if (!ctx || !master) return;
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

const NOTE = { C5: 523.25, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568 };

function fanfare(delay = 0) {
  const seq: [number, number, number][] = [
    [NOTE.C5, 0, 0.16],
    [NOTE.E5, 0.13, 0.16],
    [NOTE.G5, 0.26, 0.16],
    [NOTE.C6, 0.39, 0.9],
  ];
  for (const [f, s, d] of seq) {
    tone(f, delay + s, d, { type: "triangle", gain: 0.28 });
    tone(f * 2, delay + s, d * 0.8, { type: "sine", gain: 0.06 });
  }
  tone(NOTE.E5, delay + 0.39, 0.9, { type: "triangle", gain: 0.14 });
  tone(NOTE.G5, delay + 0.39, 0.9, { type: "triangle", gain: 0.14 });
  for (let i = 0; i < 8; i++) noise(delay + 0.39 + i * 0.07, 0.06, 0.08, 7500, 2); // sleigh bells
}

function drumroll(dur: number, delay = 0) {
  const hits = Math.round(dur / 0.045);
  for (let i = 0; i < hits; i++) noise(delay + i * 0.045, 0.05, 0.05 + (0.25 * i) / hits, 1800, 0.8);
}

/** Play a sound effect (no-op when muted or before the browser allows audio). */
export function play(name: SoundName) {
  if (!snapshot.globalEnabled || snapshot.localMuted) return;
  if (!ctx || ctx.state !== "running") return;
  try {
    switch (name) {
      case "tick":
        tone(2200, 0, 0.03, { type: "square", gain: 0.06 });
        noise(0, 0.02, 0.12, 4000, 3);
        break;
      case "whoosh":
        noise(0, 0.6, 0.25, 900, 0.7);
        tone(200, 0, 0.5, { type: "sawtooth", gain: 0.04, slideTo: 900 });
        break;
      case "stop":
        tone(150, 0, 0.35, { gain: 0.6, slideTo: 55 });
        noise(0, 0.12, 0.3, 300, 0.7, "lowpass");
        break;
      case "fanfare":
        fanfare();
        break;
      case "ding":
        tone(NOTE.E6, 0, 0.7, { gain: 0.22 });
        tone(NOTE.E6 * 2.76, 0, 0.35, { gain: 0.05 });
        tone(NOTE.G6, 0.09, 0.8, { gain: 0.16 });
        break;
      case "bell":
        for (let i = 0; i < 10; i++) noise(i * 0.06, 0.05, 0.1, 7000 + (i % 3) * 600, 3);
        tone(NOTE.A5, 0, 1.2, { gain: 0.18 });
        tone(NOTE.A5 * 2.4, 0, 0.6, { gain: 0.05 });
        tone(NOTE.E6, 0.25, 1.1, { gain: 0.14 });
        break;
      case "pop":
        tone(500, 0, 0.09, { gain: 0.22, slideTo: 1100 });
        break;
      case "drumroll":
        drumroll(1.4);
        noise(1.4, 1.2, 0.3, 6000, 0.4, "highpass"); // cymbal
        tone(110, 1.4, 0.5, { gain: 0.5, slideTo: 50 });
        break;
      case "reveal":
        drumroll(1.8);
        noise(1.8, 1.5, 0.3, 6000, 0.4, "highpass");
        fanfare(1.8);
        break;
      case "bonk":
        tone(240, 0, 0.18, { type: "square", gain: 0.12, slideTo: 140 });
        break;
    }
  } catch {
    /* never let audio break the app */
  }
}
