import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { LucideHourglass } from '@lucide/angular';
import { formatDuration } from '../../core/time/format-time';

const TICK_MS = 1_000;
const MS_PER_SECOND = 1_000;

/** "Chat will close in 0:42 – reply to keep it open", counting down to the inactivity close. */
@Component({
  selector: 'lc-inactivity-banner',
  imports: [LucideHourglass],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block px-3 pb-2 sm:px-4' },
  template: `
    @if (remainingSeconds() > 0) {
      <p
        class="flex animate-enter items-center gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning-text"
      >
        <svg lucideHourglass class="shrink-0" />
        <span>
          Chat will close in
          <span class="font-semibold tabular-nums">{{ remaining() }}</span>
          – reply to keep it open
        </span>
      </p>
    }
    <span class="sr-only" aria-live="polite">{{ announcement() }}</span>
  `,
})
export class InactivityBanner {
  /** When the server sent its warning, and how long after that it closes the chat. */
  readonly warningSentAt = input.required<string>();
  readonly closeAfterSeconds = input.required<number>();

  private readonly now = signal(Date.now());

  protected readonly remainingSeconds = computed(() => {
    const closesAt = Date.parse(this.warningSentAt()) + this.closeAfterSeconds() * MS_PER_SECOND;
    return Math.max(0, Math.ceil((closesAt - this.now()) / MS_PER_SECOND));
  });
  protected readonly remaining = computed(() => formatDuration(this.remainingSeconds()));
  /** Read once, not every second. */
  protected readonly announcement = computed(() =>
    this.remainingSeconds() > 0 ? 'This chat will close soon unless you reply.' : '',
  );

  constructor() {
    effect((onCleanup) => {
      this.warningSentAt();
      this.now.set(Date.now());
      const timer = setInterval(() => this.now.set(Date.now()), TICK_MS);
      onCleanup(() => clearInterval(timer));
    });
  }
}
