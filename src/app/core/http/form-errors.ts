import { AbstractControl } from '@angular/forms';
import { ApiError } from './api-error';

export const SERVER_ERROR_KEY = 'server';

/** Puts server-side field errors on the matching form controls. Returns true when any were applied. */
export function applyServerErrors(form: AbstractControl, error: ApiError): boolean {
  let applied = false;

  for (const [field, message] of Object.entries(error.fieldErrors)) {
    const control = form.get(field);
    if (control) {
      control.setErrors({ [SERVER_ERROR_KEY]: message });
      control.markAsTouched();
      applied = true;
    }
  }

  return applied;
}
