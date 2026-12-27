import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { ButtonType } from '../button/button';
import { Tooltip } from '../tooltip/tooltip';

export type IconButtonVariant = 'ghost' | 'outline' | 'solid';
export type IconButtonSize = 'sm' | 'md' | 'lg';

const BASE_CLASSES =
  'inline-flex shrink-0 items-center justify-center rounded-md transition-[background-color,color,transform] ' +
  'duration-150 ease-out active:scale-95 disabled:pointer-events-none disabled:opacity-50';

const VARIANT_CLASSES: Readonly<Record<IconButtonVariant, string>> = {
  ghost: 'text-fg-muted hover:bg-surface-hover hover:text-fg',
  outline:
    'border border-border-strong bg-surface text-fg-muted shadow-xs hover:bg-surface-hover hover:text-fg',
  solid: 'bg-accent text-accent-fg shadow-xs hover:bg-accent-hover',
};

const SIZE_CLASSES: Readonly<Record<IconButtonSize, string>> = {
  sm: 'size-8',
  md: 'size-9',
  lg: 'size-10',
};

/** An icon-only button. Its label is both the accessible name and the tooltip. */
@Component({
  selector: 'button[lcIconButton], a[lcIconButton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [
    { directive: Tooltip, inputs: ['lcTooltip: label', 'lcTooltipPosition: tooltipPosition'] },
  ],
  host: {
    '[class]': 'classes()',
    '[attr.type]': 'isAnchor ? null : type()',
    '[attr.aria-label]': 'tooltip.text()',
  },
  template: `<ng-content />`,
})
export class IconButton {
  readonly variant = input<IconButtonVariant>('ghost');
  readonly size = input<IconButtonSize>('md');
  readonly type = input<ButtonType>('button');

  protected readonly isAnchor =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName === 'A';

  protected readonly tooltip = inject(Tooltip);
  protected readonly classes = computed(() =>
    [BASE_CLASSES, VARIANT_CLASSES[this.variant()], SIZE_CLASSES[this.size()]].join(' '),
  );
}
