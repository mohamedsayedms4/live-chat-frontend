import { HttpErrorResponse } from '@angular/common/http';
import { toApiError } from './api-error';

function httpError(status: number, error: unknown = null): HttpErrorResponse {
  return new HttpErrorResponse({ status, error });
}

describe('toApiError', () => {
  it('reads the code, detail and first message per field from ProblemDetails', () => {
    const error = toApiError(
      httpError(400, {
        title: 'Bad Request',
        detail: 'Check the form.',
        code: 'validation_failed',
        errors: { email: ['Enter a valid email.', 'Too long.'], password: ['Too short.'] },
      }),
    );

    expect(error).toEqual({
      status: 400,
      code: 'validation_failed',
      message: 'Check the form.',
      fieldErrors: { email: 'Enter a valid email.', password: 'Too short.' },
    });
  });

  it('falls back to the title when there is no detail', () => {
    expect(toApiError(httpError(404, { title: 'Not Found' })).message).toBe('Not Found');
  });

  it('explains a network failure', () => {
    expect(toApiError(httpError(0)).message).toMatch(/can't reach the server/);
  });

  it('explains rate limiting', () => {
    expect(toApiError(httpError(429, { title: 'Too Many Requests' })).message).toMatch(
      /Too many attempts/,
    );
  });

  it('handles errors that did not come from HTTP', () => {
    expect(toApiError(new Error('boom'))).toEqual({
      status: 0,
      code: null,
      message: 'Something went wrong. Please try again.',
      fieldErrors: {},
    });
  });
});
