import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { LucidePause, LucidePlay } from '@lucide/angular';
import { AttachmentLoader } from '../../../core/chat/attachment-loader';
import { ChatMessage } from '../../../core/chat/chat-message';
import { formatDuration } from '../../../core/time/format-time';
import { measureWaveform, placeholderWaveform } from './waveform';

const PLAYBACK_RATES = [1, 1.5, 2] as const;
const SEEK_STEP_SECONDS = 5;

@Component({
  selector: 'lc-voice-player',
  imports: [LucidePause, LucidePlay],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex w-72 max-w-full items-center gap-2.5 rounded-2xl px-2.5 py-2',
    '[class]': 'own() ? "bg-accent-soft" : "bg-surface-subtle"',
  },
  template: `
    <audio
      #audio
      [src]="url() ?? ''"
      preload="metadata"
      (timeupdate)="syncTime()"
      (play)="playing.set(true)"
      (pause)="playing.set(false)"
      (ended)="ended()"
    ></audio>

    <button
      type="button"
      class="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-fg shadow-xs transition-transform duration-150 hover:bg-accent-hover active:scale-95 disabled:opacity-50"
      [attr.aria-label]="playing() ? 'Pause voice message' : 'Play voice message'"
      [disabled]="!url()"
      (click)="toggle()"
    >
      @if (playing()) {
        <svg lucidePause [size]="16" class="fill-current" />
      } @else {
        <svg lucidePlay [size]="16" class="translate-x-px fill-current" />
      }
    </button>

    <div
      class="flex h-8 min-w-0 flex-1 cursor-pointer items-center justify-between rounded-md"
      role="slider"
      tabindex="0"
      aria-label="Voice message position"
      [attr.aria-valuemin]="0"
      [attr.aria-valuemax]="duration()"
      [attr.aria-valuenow]="current()"
      [attr.aria-valuetext]="positionText()"
      (click)="seekTo($event)"
      (keydown)="seekByKey($event)"
    >
      @for (peak of peaks(); track $index) {
        <span
          class="w-[3px] rounded-full transition-colors duration-150"
          [class]="$index / peaks().length < progress() ? 'bg-accent' : 'bg-fg-subtle'"
          [style.height.%]="peak * 100"
        ></span>
      }
    </div>

    <span class="w-9 shrink-0 text-right text-xs tabular-nums text-fg-muted">{{
      timeLabel()
    }}</span>

    <button
      type="button"
      class="h-6 w-9 shrink-0 rounded-full bg-surface text-xs font-semibold tabular-nums text-fg-muted shadow-xs transition-colors duration-150 hover:text-fg"
      [attr.aria-label]="'Playback speed ' + rate() + 'x'"
      (click)="cycleRate()"
    >
      {{ rate() }}x
    </button>
  `,
})
export class VoicePlayer {
  readonly message = input.required<ChatMessage>();
  readonly own = input(false);

  private readonly loader = inject(AttachmentLoader);
  private readonly audio = viewChild.required<ElementRef<HTMLAudioElement>>('audio');

  protected readonly url = signal<string | null>(null);
  protected readonly playing = signal(false);
  protected readonly current = signal(0);
  protected readonly rate = signal<(typeof PLAYBACK_RATES)[number]>(1);
  protected readonly peaks = signal<number[]>([]);

  /** Recordings often carry no length in their metadata, so the length sent with them wins. */
  protected readonly duration = computed(
    () => this.message().attachment?.durationSeconds ?? this.metadataDuration(),
  );
  protected readonly progress = computed(() =>
    this.duration() > 0 ? Math.min(1, this.current() / this.duration()) : 0,
  );
  protected readonly timeLabel = computed(() =>
    formatDuration(this.playing() || this.current() > 0 ? this.current() : this.duration()),
  );
  protected readonly positionText = computed(
    () => `${formatDuration(this.current())} of ${formatDuration(this.duration())}`,
  );

  private readonly metadataDuration = signal(0);
  private readonly messageId = computed(() => this.message().id);

  constructor() {
    effect(() => {
      const id = this.messageId();
      const seed = this.message().key;
      untracked(() => {
        this.peaks.set(placeholderWaveform(seed));
        if (id) {
          void this.load(id);
        }
      });
    });
  }

  protected toggle(): void {
    const audio = this.audio().nativeElement;
    if (audio.paused) {
      audio.playbackRate = this.rate();
      void audio.play();
    } else {
      audio.pause();
    }
  }

  protected cycleRate(): void {
    const next = PLAYBACK_RATES[(PLAYBACK_RATES.indexOf(this.rate()) + 1) % PLAYBACK_RATES.length];
    this.rate.set(next);
    this.audio().nativeElement.playbackRate = next;
  }

  protected syncTime(): void {
    const audio = this.audio().nativeElement;
    this.current.set(audio.currentTime);
    if (Number.isFinite(audio.duration)) {
      this.metadataDuration.set(audio.duration);
    }
  }

  protected ended(): void {
    this.playing.set(false);
    this.current.set(0);
  }

  protected seekTo(event: MouseEvent): void {
    const bar = event.currentTarget as HTMLElement;
    const bounds = bar.getBoundingClientRect();
    this.seek(((event.clientX - bounds.left) / bounds.width) * this.duration());
  }

  protected seekByKey(event: KeyboardEvent): void {
    const targets: Readonly<Record<string, number>> = {
      ArrowRight: this.current() + SEEK_STEP_SECONDS,
      ArrowUp: this.current() + SEEK_STEP_SECONDS,
      ArrowLeft: this.current() - SEEK_STEP_SECONDS,
      ArrowDown: this.current() - SEEK_STEP_SECONDS,
      Home: 0,
      End: this.duration(),
    };
    const target = targets[event.key];
    if (target !== undefined) {
      event.preventDefault();
      this.seek(target);
    }
  }

  private seek(seconds: number): void {
    const target = Math.min(Math.max(seconds, 0), this.duration());
    this.audio().nativeElement.currentTime = target;
    this.current.set(target);
  }

  private async load(messageId: string): Promise<void> {
    try {
      const url = await this.loader.load(messageId);
      this.url.set(url);
      const blob = await (await fetch(url)).blob();
      this.peaks.set(await measureWaveform(blob));
    } catch {
      // The placeholder shape stays; playback still works if the file loaded.
    }
  }
}
