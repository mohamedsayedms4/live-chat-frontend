import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const WARNING_RATIO = 0.9;

type CounterTone = 'normal' | 'warning' | 'error';

const TONE_CLASSES: Readonly<Record<CounterTone, string>> = {
  normal: 'text-fg-subtle',
  warning: 'text-warning-text',
  error: 'font-medium text-danger-text',
};

@Component({
  selector: 'lc-char-counter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'shrink-0 text-xs tabular-nums transition-colors duration-150',
    '[class]': 'toneClass()',
  },
  template: `
    <span aria-hidden="true">{{ count() }}/{{ max() }}</span>
    <span class="sr-only" aria-live="polite">
      @if (overBy() > 0) {
        {{ overBy() }} characters over the limit
      }
    </span>
  `,
})
export class CharCounter {
  readonly count = input.required<number>();
  readonly max = input.required<number>();

  protected readonly overBy = computed(() => Math.max(0, this.count() - this.max()));
  protected readonly toneClass = computed(() => TONE_CLASSES[this.tone()]);

  private readonly tone = computed<CounterTone>(() => {
    if (this.count() > this.max()) {
      return 'error';
    }
    return this.count() >= this.max() * WARNING_RATIO ? 'warning' : 'normal';
  });
}
