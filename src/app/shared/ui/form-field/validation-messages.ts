import { ValidationErrors } from '@angular/forms';
import { SERVER_ERROR_KEY } from '../../../core/http/form-errors';

export type ValidationMessages = Readonly<Record<string, string>>;

type MessageFactory = (error: unknown) => string;

const DEFAULT_MESSAGES: Readonly<Record<string, MessageFactory>> = {
  required: () => 'This field is required.',
  email: () => 'Enter a valid email address.',
  minlength: (error) => `Use at least ${requiredLength(error)} characters.`,
  maxlength: (error) => `Use at most ${requiredLength(error)} characters.`,
  [SERVER_ERROR_KEY]: (error) => (typeof error === 'string' ? error : 'This value was rejected.'),
};

const FALLBACK_MESSAGE = 'This value is not valid.';

export function resolveValidationMessage(
  errors: ValidationErrors,
  overrides: ValidationMessages,
): string {
  const [key] = Object.keys(errors);
  if (!key) {
    return FALLBACK_MESSAGE;
  }

  const override = overrides[key];
  if (override) {
    return override;
  }

  const factory = DEFAULT_MESSAGES[key];
  return factory ? factory(errors[key]) : FALLBACK_MESSAGE;
}

function requiredLength(error: unknown): number | string {
  return typeof error === 'object' &&
    error !== null &&
    'requiredLength' in error &&
    typeof error.requiredLength === 'number'
    ? error.requiredLength
    : '';
}
