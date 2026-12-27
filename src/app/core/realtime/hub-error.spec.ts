import { toHubError } from './hub-error';

describe('toHubError', () => {
  it('reads the code, message and field errors the server put in the HubException', () => {
    const error = new Error(
      "An unexpected error occurred invoking 'SendText' on the server. HubException: " +
        '{"code":"validation_failed","message":"One or more validation errors occurred.","errors":{"text":["Write a message."]}}',
    );

    expect(toHubError(error)).toEqual({
      code: 'validation_failed',
      message: 'One or more validation errors occurred.',
      fieldErrors: { text: 'Write a message.' },
      connectionLost: false,
    });
  });

  it('explains a lost connection without showing the raw error', () => {
    const error = new Error("Cannot send data if the connection is not in the 'Connected' State.");

    expect(toHubError(error)).toMatchObject({
      code: null,
      message: expect.stringContaining('offline'),
      connectionLost: true,
    });
  });

  it('falls back to a generic message for anything else', () => {
    expect(toHubError('boom').message).toBe('Something went wrong. Please try again.');
  });
});
