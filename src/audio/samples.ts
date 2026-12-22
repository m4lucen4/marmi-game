import { S } from '../core/state';

/* ---------- recorded samples (Web Audio buffers) ---------- */

const SAMPLES = {
  frogCroak: 'assets/audio/frog-croak.mp3',
} as const;

export type SampleName = keyof typeof SAMPLES;

interface SampleEntry {
  bytes: Promise<ArrayBuffer | null>;
  buffer: AudioBuffer | null;
  decoding: boolean;
}

const cache = new Map<SampleName, SampleEntry>();

// Fetch the raw bytes right away; decoding needs the AudioContext, which only exists
// after the player presses Play (browsers block audio before a user gesture).
for (const name of Object.keys(SAMPLES) as SampleName[]) {
  const url = import.meta.env.BASE_URL + SAMPLES[name];
  cache.set(name, {
    bytes: fetch(url).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null),
    buffer: null,
    decoding: false,
  });
}

function ensureDecoded(entry: SampleEntry, AC: AudioContext) {
  if (entry.buffer || entry.decoding) return;
  entry.decoding = true;
  entry.bytes
    .then(bytes => (bytes ? AC.decodeAudioData(bytes) : null))
    .then(buffer => { entry.buffer = buffer; })
    .catch(() => { entry.buffer = null; });
}

/** Starts decoding every sample. Call once the AudioContext exists. */
export function warmSamples() {
  const AC = S.AC;
  if (!AC) return;
  cache.forEach(entry => ensureDecoded(entry, AC));
}

/**
 * Plays a sample. vol 0..1, pan -1..1, rate 1 = original pitch and speed.
 * Returns the playback length in seconds, or 0 if the sample is not ready yet
 * (so the caller can fall back to a synthesised sound).
 */
export function playSample(name: SampleName, vol: number, pan = 0, rate = 1): number {
  const AC = S.AC;
  const entry = cache.get(name);
  if (!AC || !entry || vol <= 0.002) return 0;
  ensureDecoded(entry, AC);
  const buffer = entry.buffer;
  if (!buffer) return 0;

  const src = AC.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const gain = AC.createGain();
  gain.gain.value = vol;
  src.connect(gain);
  if (AC.createStereoPanner) {
    const p = AC.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    gain.connect(p);
    p.connect(AC.destination);
  } else {
    gain.connect(AC.destination);
  }
  src.start();
  return buffer.duration / rate;
}
