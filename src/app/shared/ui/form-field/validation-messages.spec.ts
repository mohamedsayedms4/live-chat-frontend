import { resolveValidationMessage } from './validation-messages';

describe('resolveValidationMessage', () => {
  it('uses the first error in validator order', () => {
    expect(resolveValidationMessage({ required: true, email: true }, {})).toBe(
      'This field is required.',
    );
  });

  it('includes the required length for length errors', () => {
    const message = resolveValidationMessage(
      { minlength: { requiredLength: 8, actualLength: 3 } },
      {},
    );

    expect(message).toBe('Use at least 8 characters.');
  });

  it('prefers a field-specific message', () => {
    const message = resolveValidationMessage(
      { passwordDigit: true },
      { passwordDigit: 'Include at least one number.' },
    );

    expect(message).toBe('Include at least one number.');
  });

  it('shows server messages as they are', () => {
    expect(resolveValidationMessage({ server: 'This email is taken.' }, {})).toBe(
      'This email is taken.',
    );
  });
});
