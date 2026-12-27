import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';

export interface ProblemDetails {
  readonly title?: string;
  readonly detail?: string;
  readonly status?: number;
  readonly code?: string;
  readonly errors?: Readonly<Record<string, readonly string[]>>;
}

export interface ApiError {
  readonly status: number;
  readonly code: string | null;
  readonly message: string;
  readonly fieldErrors: Readonly<Record<string, string>>;
}

const NETWORK_ERROR_MESSAGE = "We can't reach the server. Check your connection and try again.";
const RATE_LIMITED_MESSAGE = 'Too many attempts. Please wait a minute and try again.';
const UNEXPECTED_ERROR_MESSAGE = 'Something went wrong. Please try again.';

export function toApiError(error: unknown): ApiError {
  if (!(error instanceof HttpErrorResponse)) {
    return createApiError(0, UNEXPECTED_ERROR_MESSAGE);
  }

  if (error.status === 0) {
    return createApiError(0, NETWORK_ERROR_MESSAGE);
  }

  if (error.status === HttpStatusCode.TooManyRequests) {
    return createApiError(error.status, RATE_LIMITED_MESSAGE);
  }

  const problem: ProblemDetails = isProblemDetails(error.error) ? error.error : {};

  return {
    status: error.status,
    code: problem.code ?? null,
    message: problem.detail ?? problem.title ?? UNEXPECTED_ERROR_MESSAGE,
    fieldErrors: firstMessagePerField(problem.errors),
  };
}

function createApiError(status: number, message: string): ApiError {
  return { status, code: null, message, fieldErrors: {} };
}

function isProblemDetails(value: unknown): value is ProblemDetails {
  return typeof value === 'object' && value !== null;
}

function firstMessagePerField(
  errors: Readonly<Record<string, readonly string[]>> | undefined,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [field, messages] of Object.entries(errors ?? {})) {
    const [first] = messages;
    if (first) {
      result[field] = first;
    }
  }
  return result;
}
