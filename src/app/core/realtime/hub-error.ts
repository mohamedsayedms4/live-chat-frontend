/** A failed hub call, carrying the same code and field errors as a REST ProblemDetails. */
export interface HubError {
  readonly code: string | null;
  readonly message: string;
  readonly fieldErrors: Readonly<Record<string, string>>;
  /** The call never reached the server: the connection was down or not ready yet. */
  readonly connectionLost: boolean;
}

const HUB_EXCEPTION_MARKER = 'HubException: ';
const CONNECTION_LOST_MESSAGE = "You're offline. We'll send it once the connection is back.";
const UNEXPECTED_MESSAGE = 'Something went wrong. Please try again.';

interface HubErrorPayload {
  readonly code?: string;
  readonly message?: string;
  readonly errors?: Readonly<Record<string, readonly string[]>> | null;
}

/**
 * The server puts a JSON error after "HubException: " in the message; anything else is a
 * transport failure or an unexpected error, which never shows its raw text to the user.
 */
export function toHubError(error: unknown): HubError {
  const text = error instanceof Error ? error.message : '';
  const markerIndex = text.indexOf(HUB_EXCEPTION_MARKER);
  if (markerIndex < 0) {
    const connectionLost = isConnectionError(text);
    return {
      code: null,
      message: connectionLost ? CONNECTION_LOST_MESSAGE : UNEXPECTED_MESSAGE,
      fieldErrors: {},
      connectionLost,
    };
  }

  try {
    const payload = JSON.parse(
      text.slice(markerIndex + HUB_EXCEPTION_MARKER.length),
    ) as HubErrorPayload;
    const fieldErrors: Record<string, string> = {};
    for (const [field, messages] of Object.entries(payload.errors ?? {})) {
      if (messages[0]) {
        fieldErrors[field] = messages[0];
      }
    }
    return {
      code: payload.code ?? null,
      message: payload.message ?? UNEXPECTED_MESSAGE,
      fieldErrors,
      connectionLost: false,
    };
  } catch {
    return { code: null, message: UNEXPECTED_MESSAGE, fieldErrors: {}, connectionLost: false };
  }
}

function isConnectionError(text: string): boolean {
  return /connection|websocket|disconnected/i.test(text);
}
