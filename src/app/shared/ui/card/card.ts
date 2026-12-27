import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

const PADDING_CLASSES: Readonly<Record<CardPadding, string>> = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

const INTERACTIVE_CLASSES =
  'transition-[box-shadow,border-color] duration-200 hover:border-border-strong hover:shadow-raised';

@Component({
  selector: 'lc-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block rounded-xl border border-border bg-surface shadow-card',
    '[class]': 'classes()',
  },
  template: `<ng-content />`,
})
export class Card {
  readonly padding = input<CardPadding>('md');
  readonly interactive = input(false, { transform: booleanAttribute });

  protected readonly classes = computed(
    () => `${PADDING_CLASSES[this.padding()]} ${this.interactive() ? INTERACTIVE_CLASSES : ''}`,
  );
}
