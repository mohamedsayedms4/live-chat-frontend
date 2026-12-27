import { FormControl, FormGroup } from '@angular/forms';
import { ApiError } from './api-error';
import { applyServerErrors, SERVER_ERROR_KEY } from './form-errors';

function apiError(fieldErrors: Record<string, string>): ApiError {
  return { status: 400, code: 'validation_failed', message: 'Invalid', fieldErrors };
}

describe('applyServerErrors', () => {
  function createForm(): FormGroup<{ email: FormControl<string>; password: FormControl<string> }> {
    return new FormGroup({
      email: new FormControl('', { nonNullable: true }),
      password: new FormControl('', { nonNullable: true }),
    });
  }

  it('puts each message on its control and marks it touched so it shows', () => {
    const form = createForm();

    const applied = applyServerErrors(form, apiError({ email: 'Already taken.' }));

    expect(applied).toBe(true);
    expect(form.controls.email.errors).toEqual({ [SERVER_ERROR_KEY]: 'Already taken.' });
    expect(form.controls.email.touched).toBe(true);
    expect(form.controls.password.errors).toBeNull();
  });

  it('ignores fields the form does not have', () => {
    const form = createForm();

    expect(applyServerErrors(form, apiError({ unknown: 'Nope.' }))).toBe(false);
  });
});
