import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { Spinner } from '../spinner/spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonType = 'button' | 'submit' | 'reset';

const BASE_CLASSES =
  'relative inline-flex select-none items-center justify-center whitespace-nowrap rounded-md font-medium ' +
  'transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out ' +
  'active:scale-[0.98]';

const DISABLED_CLASSES = 'pointer-events-none opacity-50';
const LOADING_CLASSES = 'pointer-events-none';

const VARIANT_CLASSES: Readonly<Record<ButtonVariant, string>> = {
  primary: 'bg-accent text-accent-fg shadow-xs hover:bg-accent-hover',
  secondary: 'border border-border-strong bg-surface text-fg shadow-xs hover:bg-surface-hover',
  ghost: 'text-fg-muted hover:bg-surface-hover hover:text-fg',
  danger: 'bg-danger text-danger-fg shadow-xs hover:bg-danger-hover',
};

const SIZE_CLASSES: Readonly<Record<ButtonSize, string>> = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-9 px-3.5 text-base',
  lg: 'h-11 px-5 text-base',
};

/**
 * A text button or link styled as one. While loading it stays focusable and keeps its name, so
 * keyboard and screen-reader users don't lose their place when a request fails; activation is
 * blocked instead of disabling the element.
 */
@Component({
  selector: 'button[lcButton], a[lcButton]',
  imports: [Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    '[attr.type]': 'isAnchor ? null : type()',
    '[attr.disabled]': '!isAnchor && disabled() ? "" : null',
    '[attr.aria-disabled]': 'isInert() ? "true" : null',
    '[attr.tabindex]': 'isAnchor && disabled() ? -1 : null',
    '[attr.aria-busy]': 'loading() || null',
    '(click)': 'blockWhileInert($event)',
  },
  template: `
    <span class="inline-flex items-center gap-2" [class.opacity-0]="loading()"><ng-content /></span>
    @if (loading()) {
      <span class="absolute inset-0 grid place-items-center"><lc-spinner /></span>
    }
  `,
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly type = input<ButtonType>('button');
  readonly loading = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly block = input(false, { transform: booleanAttribute });

  protected readonly isAnchor =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName === 'A';

  protected readonly isInert = computed(() => this.loading() || (this.isAnchor && this.disabled()));
  protected readonly classes = computed(() =>
    [
      BASE_CLASSES,
      VARIANT_CLASSES[this.variant()],
      SIZE_CLASSES[this.size()],
      this.disabled() ? DISABLED_CLASSES : '',
      this.loading() ? LOADING_CLASSES : '',
      this.block() ? 'w-full' : '',
    ]
      .filter(Boolean)
      .join(' '),
  );

  protected blockWhileInert(event: Event): void {
    if (this.isInert()) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }
}
