import {
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  Directive,
  effect,
  input,
  signal,
} from '@angular/core';
import { NgControl } from '@angular/forms';
import { LucideCircleAlert } from '@lucide/angular';
import { resolveValidationMessage, ValidationMessages } from './validation-messages';

/** Marks projected content shown inside the right edge of the control (e.g. a password toggle). */
@Directive({ selector: '[lcFieldSuffix]' })
export class FieldSuffix {}

let nextFieldId = 0;

@Component({
  selector: 'lc-form-field',
  imports: [LucideCircleAlert],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './form-field.html',
})
export class FormField {
  readonly label = input.required<string>();
  readonly hint = input<string>();
  readonly error = input<string | null>(null);
  readonly errorMessages = input<ValidationMessages>({});

  readonly controlId = `lc-field-${nextFieldId++}`;
  protected readonly hintId = `${this.controlId}-hint`;
  protected readonly errorId = `${this.controlId}-error`;

  private readonly ngControl = contentChild(NgControl, { descendants: true });
  private readonly suffix = contentChild(FieldSuffix);
  private readonly controlVersion = signal(0);

  readonly hasSuffix = computed(() => this.suffix() !== undefined);

  readonly errorText = computed(() => {
    const manualError = this.error();
    if (manualError) {
      return manualError;
    }

    this.controlVersion();
    const control = this.ngControl()?.control;
    if (!control?.errors || !control.touched) {
      return null;
    }

    return resolveValidationMessage(control.errors, this.errorMessages());
  });

  readonly describedBy = computed(() => {
    if (this.errorText()) {
      return this.errorId;
    }
    return this.hint() ? this.hintId : null;
  });

  constructor() {
    effect((onCleanup) => {
      const control = this.ngControl()?.control;
      if (!control) {
        return;
      }
      const subscription = control.events.subscribe(() =>
        this.controlVersion.update((version) => version + 1),
      );
      onCleanup(() => subscription.unsubscribe());
    });
  }
}
