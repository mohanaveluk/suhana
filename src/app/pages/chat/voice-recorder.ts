/**
 * Records a voice message in the browser (MediaRecorder) and reports the microphone level, so
 * the page can show a live meter and refuse to send silence. Mirrors the mobile app's recorder:
 * 64 kbps mono, at most 5 minutes, at least 1 second.
 */

export const MAX_VOICE_MESSAGE_MS = 5 * 60 * 1000;
export const MIN_VOICE_MESSAGE_MS = 1000;
/** A recording whose loudest moment stays below this is treated as silence and not sent. */
export const SILENCE_DB = -50;
/** Level-meter range, in dBFS. */
export const METER_FLOOR_DB = -55;
export const METER_CEIL_DB = -10;

/** Tried in order; the first the browser supports is used. M4A first: the app records M4A. */
const FORMATS: { mime: string; ext: 'm4a' | 'webm' | 'ogg' }[] = [
  { mime: 'audio/mp4;codecs=mp4a.40.2', ext: 'm4a' },
  { mime: 'audio/mp4', ext: 'm4a' },
  { mime: 'audio/webm;codecs=opus', ext: 'webm' },
  { mime: 'audio/ogg;codecs=opus', ext: 'ogg' },
  { mime: 'audio/webm', ext: 'webm' },
];

export type VoiceRecorderError = 'unsupported' | 'denied' | 'no-device' | 'busy' | 'failed';

export class VoiceRecorderStartError extends Error {
  constructor(readonly reason: VoiceRecorderError) { super(reason); }
}

/** What the member sees when recording can't start. */
export function describeRecorderError(reason: VoiceRecorderError): string {
  switch (reason) {
    case 'denied':
      return 'Microphone access is blocked. Click the lock or site-settings icon next to the address, allow the microphone for this site, then try again.';
    case 'no-device':
      return 'No microphone was found. Connect one and try again.';
    case 'busy':
      return 'Your microphone is being used by another app. Close it and try again.';
    case 'unsupported':
      return 'This browser can’t record voice messages. Try the latest Chrome, Edge, Firefox or Safari.';
    default:
      return 'Couldn’t start recording. Please try again.';
  }
}

/** `voice-message-YYYYMMDD-HHMMSS.<ext>` — the name the app and website recognise. */
export function voiceMessageName(t: Date, ext: string): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `voice-message-${t.getFullYear()}${two(t.getMonth() + 1)}${two(t.getDate())}-`
    + `${two(t.getHours())}${two(t.getMinutes())}${two(t.getSeconds())}.${ext}`;
}

export function pickRecordingFormat(): { mime: string; ext: 'm4a' | 'webm' | 'ogg' } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  return FORMATS.find(f => MediaRecorder.isTypeSupported?.(f.mime)) ?? null;
}

export class VoiceRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private samples: Float32Array<ArrayBuffer> | null = null;
  private startedAt = 0;
  private format: { mime: string; ext: 'm4a' | 'webm' | 'ogg' } | null = null;

  get recording(): boolean { return this.recorder?.state === 'recording'; }
  get elapsedMs(): number { return this.startedAt ? Date.now() - this.startedAt : 0; }

  async start(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new VoiceRecorderStartError('unsupported');
    }
    this.format = pickRecordingFormat();
    if (!this.format) throw new VoiceRecorderStartError('unsupported');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
    } catch (e: unknown) {
      const name = (e as { name?: string })?.name;
      throw new VoiceRecorderStartError(
        name === 'NotAllowedError' || name === 'SecurityError' ? 'denied'
          : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'no-device'
            : name === 'NotReadableError' || name === 'AbortError' ? 'busy'
              : 'failed',
      );
    }

    try {
      this.recorder = new MediaRecorder(this.stream, { mimeType: this.format.mime, audioBitsPerSecond: 64_000 });
    } catch {
      this.cleanup();
      throw new VoiceRecorderStartError('unsupported');
    }
    this.chunks = [];
    this.recorder.ondataavailable = e => { if (e.data?.size) this.chunks.push(e.data); };

    // Level meter: RMS of the microphone signal, read on demand.
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 1024;
        this.audioCtx.createMediaStreamSource(this.stream).connect(this.analyser);
        this.samples = new Float32Array(this.analyser.fftSize);
      }
    } catch { /* no meter; recording still works */ }

    this.recorder.start(250);
    this.startedAt = Date.now();
  }

  /** Current input level in dBFS (−100 when silent or unknown). */
  level(): number {
    if (!this.analyser || !this.samples) return -100;
    this.analyser.getFloatTimeDomainData(this.samples);
    let sum = 0;
    for (const v of this.samples) sum += v * v;
    const rms = Math.sqrt(sum / this.samples.length);
    return rms > 0 ? Math.max(-100, 20 * Math.log10(rms)) : -100;
  }

  /** Stops and returns the recording as a file named for a voice message. */
  async stop(): Promise<{ file: File; durationMs: number } | null> {
    const rec = this.recorder;
    if (!rec || rec.state === 'inactive' || !this.format) { this.cleanup(); return null; }
    const durationMs = this.elapsedMs;
    const format = this.format;
    const done = new Promise<void>(resolve => { rec.onstop = () => resolve(); });
    rec.stop();
    await done;
    const type = (rec.mimeType || format.mime).split(';')[0];
    const blob = new Blob(this.chunks, { type });
    this.cleanup();
    if (!blob.size) return null;
    return { file: new File([blob], voiceMessageName(new Date(), format.ext), { type }), durationMs };
  }

  /** Stops and throws the recording away. */
  cancel(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.onstop = null;
      try { this.recorder.stop(); } catch { /* already stopped */ }
    }
    this.cleanup();
  }

  private cleanup(): void {
    this.stream?.getTracks().forEach(t => t.stop());
    void this.audioCtx?.close().catch(() => {});
    this.stream = null;
    this.recorder = null;
    this.audioCtx = null;
    this.analyser = null;
    this.samples = null;
    this.chunks = [];
    this.startedAt = 0;
  }
}
