import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
export type BadgeAppearance = 'soft' | 'solid';

const APPEARANCE_CLASSES: Readonly<Record<BadgeAppearance, Readonly<Record<BadgeTone, string>>>> = {
  soft: {
    neutral: 'bg-surface-subtle text-fg-muted ring-1 ring-inset ring-border',
    accent: 'bg-accent-soft text-accent-text',
    success: 'bg-success-soft text-success-text',
    warning: 'bg-warning-soft text-warning-text',
    danger: 'bg-danger-soft text-danger-text',
  },
  solid: {
    neutral: 'bg-fg text-canvas',
    accent: 'bg-accent text-accent-fg',
    success: 'bg-success-text text-surface',
    warning: 'bg-warning-text text-surface',
    danger: 'bg-danger text-danger-fg',
  },
};

@Component({
  selector: 'lc-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'inline-flex h-5 min-w-5 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-medium tabular-nums',
    '[class]': 'toneClasses()',
  },
  template: `
    @if (dot()) {
      <span class="size-1.5 rounded-full bg-current" aria-hidden="true"></span>
    }
    <ng-content />
  `,
})
export class Badge {
  readonly tone = input<BadgeTone>('neutral');
  readonly appearance = input<BadgeAppearance>('soft');
  readonly dot = input(false, { transform: booleanAttribute });

  protected readonly toneClasses = computed(
    () => APPEARANCE_CLASSES[this.appearance()][this.tone()],
  );
}
