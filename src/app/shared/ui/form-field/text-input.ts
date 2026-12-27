import { computed, Directive, ElementRef, inject } from '@angular/core';
import { FormField } from './form-field';

const BASE_CLASSES =
  'block w-full rounded-md border border-border-control bg-surface px-3 text-lg text-fg shadow-xs sm:text-base ' +
  'placeholder:text-fg-subtle transition-[border-color,box-shadow] duration-150 ease-out ' +
  'hover:border-fg-subtle focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/20 ' +
  'aria-invalid:border-danger aria-invalid:focus:ring-danger/20 ' +
  'disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-fg-subtle';

const INPUT_CLASSES = 'h-10';
const TEXTAREA_CLASSES = 'min-h-24 resize-y py-2.5 leading-relaxed';
const SUFFIX_PADDING = 'pr-11';

/** Styles a native input or textarea and wires it to the surrounding lc-form-field. */
@Directive({
  selector: 'input[lcInput], textarea[lcInput]',
  host: {
    '[class]': 'classes()',
    '[attr.id]': 'field?.controlId ?? null',
    '[attr.aria-describedby]': 'field?.describedBy()',
    '[attr.aria-invalid]': 'field?.errorText() ? "true" : null',
  },
})
export class TextInput {
  protected readonly field = inject(FormField, { optional: true });
  private readonly isTextarea =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName === 'TEXTAREA';

  protected readonly classes = computed(() =>
    [
      BASE_CLASSES,
      this.isTextarea ? TEXTAREA_CLASSES : INPUT_CLASSES,
      this.field?.hasSuffix() ? SUFFIX_PADDING : '',
    ]
      .filter(Boolean)
      .join(' '),
  );
}
