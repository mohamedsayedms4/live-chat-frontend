import { ValidationErrors, ValidatorFn } from '@angular/forms';

const LETTER_PATTERN = /[A-Za-z]/;
const DIGIT_PATTERN = /[0-9]/;

export const PasswordStrengthMessages = {
  passwordLetter: 'Include at least one letter.',
  passwordDigit: 'Include at least one number.',
} as const;

export const passwordStrengthValidator: ValidatorFn = (control) => {
  const value: unknown = control.value;
  if (typeof value !== 'string' || value.length === 0) {
    return null;
  }

  const errors: ValidationErrors = {};
  if (!LETTER_PATTERN.test(value)) {
    errors['passwordLetter'] = true;
  }
  if (!DIGIT_PATTERN.test(value)) {
    errors['passwordDigit'] = true;
  }

  return Object.keys(errors).length > 0 ? errors : null;
};
