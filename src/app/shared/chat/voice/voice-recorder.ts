import { signal } from '@angular/core';
import { VoiceNote } from '../../../core/chat/conversation-store';
import { WAVEFORM_BARS } from './waveform';

export type RecorderState = 'idle' | 'starting' | 'recording';

export type RecorderFailure = 'denied' | 'no-microphone' | 'unsupported' | 'failed';

/** Containers the server accepts, in order of preference, with the extension to save them as. */
const RECORDING_FORMATS: readonly { readonly mimeType: string; readonly extension: string }[] = [
  { mimeType: 'audio/webm;codecs=opus', extension: '.webm' },
  { mimeType: 'audio/webm', extension: '.webm' },
  { mimeType: 'audio/ogg;codecs=opus', extension: '.ogg' },
  { mimeType: 'audio/mp4', extension: '.m4a' },
];

const TIMESLICE_MS = 250;
const TICK_MS = 100;
const ANALYSER_FFT_SIZE = 256;
const LEVEL_GAIN = 3;
const MS_PER_SECOND = 1000;
/** Shorter recordings are treated as an accidental tap. */
export const MIN_VOICE_SECONDS = 1;

/**
 * Records one voice note with MediaRecorder, in a format this browser supports, and exposes the
 * elapsed time and a live input level for the waveform. Callers decide what to do at the limit.
 */
export class VoiceRecorder {
  private readonly stateValue = signal<RecorderState>('idle');
  private readonly elapsedValue = signal(0);
  private readonly levelsValue = signal<readonly number[]>([]);

  readonly state = this.stateValue.asReadonly();
  readonly elapsedSeconds = this.elapsedValue.asReadonly();
  readonly levels = this.levelsValue.asReadonly();

  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private ticker: ReturnType<typeof setInterval> | null = null;
  private frame: number | null = null;
  private extension = '';
  private stopping: Promise<Blob> | null = null;

  constructor(private readonly onTick: (elapsedSeconds: number) => void = () => undefined) {}

  static isSupported(): boolean {
    return (
      typeof MediaRecorder !== 'undefined' &&
      typeof navigator.mediaDevices?.getUserMedia === 'function'
    );
  }

  async start(): Promise<RecorderFailure | null> {
    if (this.stateValue() !== 'idle') {
      return null;
    }
    const format = RECORDING_FORMATS.find((candidate) =>
      MediaRecorder.isTypeSupported(candidate.mimeType),
    );
    if (!VoiceRecorder.isSupported() || !format) {
      return 'unsupported';
    }

    this.stateValue.set('starting');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      this.stateValue.set('idle');
      return toFailure(error);
    }

    if (this.stateValue() !== 'starting') {
      // Cancelled while the browser was asking for permission.
      this.releaseDevices();
      return null;
    }

    this.extension = format.extension;
    this.chunks = [];
    this.recorder = new MediaRecorder(this.stream, { mimeType: format.mimeType });
    this.recorder.addEventListener('dataavailable', (event) => {
      if (event.data.size > 0) {
        this.chunks.push(event.data);
      }
    });
    this.recorder.start(TIMESLICE_MS);
    this.startedAt = performance.now();
    this.elapsedValue.set(0);
    this.levelsValue.set([]);
    this.stateValue.set('recording');
    this.ticker = setInterval(() => this.tick(), TICK_MS);
    this.watchLevel(this.stream);
    return null;
  }

  /** Stops and returns the recording; null when it was too short to keep. */
  async finish(maxSeconds: number | null): Promise<VoiceNote | null> {
    if (this.stateValue() !== 'recording') {
      this.cancel();
      return null;
    }

    const elapsed = this.currentSeconds();
    const blob = await this.stop();
    if (elapsed < MIN_VOICE_SECONDS || blob.size === 0) {
      return null;
    }

    return {
      blob,
      fileName: `voice-note-${new Date().toISOString().replace(/[:.]/g, '-')}${this.extension}`,
      durationSeconds: maxSeconds === null ? elapsed : Math.min(elapsed, maxSeconds),
    };
  }

  cancel(): void {
    if (this.stateValue() === 'recording') {
      void this.stop();
    } else {
      this.releaseDevices();
      this.stateValue.set('idle');
    }
  }

  private stop(): Promise<Blob> {
    this.stopping ??= new Promise<Blob>((resolve) => {
      const recorder = this.recorder;
      const mimeType = recorder?.mimeType.split(';')[0] ?? '';
      const done = (): void => {
        resolve(new Blob(this.chunks, { type: mimeType }));
        this.chunks = [];
        this.stopping = null;
      };

      if (!recorder || recorder.state === 'inactive') {
        done();
      } else {
        recorder.addEventListener('stop', done, { once: true });
        recorder.stop();
      }
      this.recorder = null;
      this.releaseDevices();
      this.stateValue.set('idle');
    });
    return this.stopping;
  }

  private tick(): void {
    const elapsed = this.currentSeconds();
    this.elapsedValue.set(elapsed);
    this.onTick(elapsed);
  }

  private currentSeconds(): number {
    return (performance.now() - this.startedAt) / MS_PER_SECOND;
  }

  private watchLevel(stream: MediaStream): void {
    try {
      this.audioContext = new AudioContext();
      const analyser = this.audioContext.createAnalyser();
      analyser.fftSize = ANALYSER_FFT_SIZE;
      this.audioContext.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);

      const sample = (): void => {
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (const value of samples) {
          const centred = (value - 128) / 128;
          sum += centred * centred;
        }
        const level = Math.min(1, Math.sqrt(sum / samples.length) * LEVEL_GAIN);
        this.levelsValue.update((levels) => [...levels, level].slice(-WAVEFORM_BARS));
        this.frame = requestAnimationFrame(sample);
      };
      this.frame = requestAnimationFrame(sample);
    } catch {
      // The waveform is decoration; recording works without it.
    }
  }

  private releaseDevices(): void {
    if (this.ticker !== null) {
      clearInterval(this.ticker);
      this.ticker = null;
    }
    if (this.frame !== null) {
      cancelAnimationFrame(this.frame);
      this.frame = null;
    }
    void this.audioContext?.close();
    this.audioContext = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }
}

function toFailure(error: unknown): RecorderFailure {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return 'denied';
    }
    if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') {
      return 'no-microphone';
    }
  }
  return 'failed';
}

export const RECORDER_FAILURE_MESSAGES: Readonly<Record<RecorderFailure, string>> = {
  denied:
    "We can't use your microphone. Allow microphone access in your browser's site settings to send voice messages.",
  'no-microphone': 'No microphone was found. Connect one and try again.',
  unsupported: "This browser can't record voice messages.",
  failed: "Recording couldn't start. Please try again.",
};
