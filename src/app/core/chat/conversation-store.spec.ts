import { deliveryState } from './chat-message';
import { SendTextRequest } from './chat.models';
import { agent, createFakeChat, message, savedText } from './testing/chat-fakes';

const DELIVERED_AT = '2026-12-27T10:00:05Z';
const SEEN_AT = '2026-12-27T10:00:09Z';

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
}

describe('ConversationStore', () => {
  it('shows a message at once as sending, then as sent once the server saved it', async () => {
    const { store, realtime } = createFakeChat();
    let save: (request: SendTextRequest) => void = () => undefined;
    realtime.sendText.mockImplementation(
      (request) => new Promise((resolve) => (save = (r) => resolve(savedText(r, 'm-9')))),
    );

    store.sendText('Hi there');

    const [pending] = store.messages();
    expect(pending.text).toBe('Hi there');
    expect(deliveryState(pending)).toBe('sending');

    save(realtime.sendText.mock.calls[0][0]);
    await settle();

    const [saved] = store.messages();
    expect(store.messages()).toHaveLength(1);
    expect(saved.id).toBe('m-9');
    expect(saved.key).toBe(pending.key);
    expect(deliveryState(saved)).toBe('sent');
  });

  it('moves receipts forward only: a late "delivered" never undoes "seen"', async () => {
    const { store, realtime } = createFakeChat();
    realtime.sendText.mockImplementation((request) => Promise.resolve(savedText(request, 'm-9')));
    store.sendText('Hi');
    await settle();

    store.applyStatuses([{ id: 'm-9', deliveredAt: DELIVERED_AT, seenAt: null }]);
    expect(deliveryState(store.messages()[0])).toBe('delivered');

    store.applyStatuses([{ id: 'm-9', deliveredAt: DELIVERED_AT, seenAt: SEEN_AT }]);
    store.applyStatuses([{ id: 'm-9', deliveredAt: DELIVERED_AT, seenAt: null }]);
    expect(deliveryState(store.messages()[0])).toBe('seen');
  });

  it('keeps a receipt that arrives before its message and applies it when the message does', () => {
    const { store } = createFakeChat();

    store.applyStatuses([{ id: 'm-5', deliveredAt: DELIVERED_AT, seenAt: SEEN_AT }]);
    store.applyMessage(message({ id: 'm-5', senderRole: 'User', clientMessageId: 'k-5' }));

    expect(deliveryState(store.messages()[0])).toBe('seen');
  });

  it('never shows the same message twice when the echo from the hub comes first', async () => {
    const { store, realtime } = createFakeChat();
    realtime.sendText.mockImplementation((request) => {
      store.applyMessage(savedText(request, 'm-9'));
      return Promise.resolve(savedText(request, 'm-9'));
    });

    store.sendText('Only once');
    await settle();

    expect(store.messages()).toHaveLength(1);
  });

  it('keeps two senders’ messages apart even when they reuse the same client id', () => {
    const { store } = createFakeChat();
    const sharedId = 'c-1';

    store.applyMessage(message({ id: 'm-1', clientMessageId: sharedId, text: 'From the agent' }));
    store.applyMessage(
      message({
        id: 'm-2',
        clientMessageId: sharedId,
        senderId: 'u-2',
        senderRole: 'User',
        text: 'From a customer',
      }),
    );

    expect(store.messages().map((shown) => shown.text)).toEqual([
      'From the agent',
      'From a customer',
    ]);
  });

  it('marks a failed send and retries it with the same client id', async () => {
    const { store, realtime } = createFakeChat();
    realtime.sendText.mockRejectedValueOnce(new Error('WebSocket closed with status code 1006'));

    store.sendText('Retry me');
    await settle();

    const [failed] = store.messages();
    expect(deliveryState(failed)).toBe('failed');
    expect(failed.outgoing?.error).toContain('offline');

    realtime.sendText.mockImplementation((request) => Promise.resolve(savedText(request, 'm-9')));
    store.retry(failed.key);
    await settle();

    expect(realtime.sendText.mock.calls[1][0].clientMessageId).toBe(
      realtime.sendText.mock.calls[0][0].clientMessageId,
    );
    expect(deliveryState(store.messages()[0])).toBe('sent');
  });

  it('sends again after a reconnect what failed for lack of a connection, but not what the server refused', async () => {
    const { store, realtime } = createFakeChat();
    realtime.sendText
      .mockRejectedValueOnce(new Error('The connection is not ready.'))
      .mockRejectedValueOnce(
        new Error(
          'HubException: {"code":"message.text_too_long","message":"Messages can be up to 500 characters."}',
        ),
      );
    store.sendText('Typed while reconnecting');
    store.sendText('Too long');
    await settle();

    realtime.sendText.mockImplementation((request) => Promise.resolve(savedText(request, 'm-10')));
    store.resendAfterReconnect();
    await settle();

    expect(realtime.sendText).toHaveBeenCalledTimes(3);
    expect(realtime.sendText.mock.calls[2][0].text).toBe('Typed while reconnecting');
    const states = Object.fromEntries(
      store.messages().map((sent) => [sent.text, deliveryState(sent)]),
    );
    expect(states).toEqual({ 'Typed while reconnecting': 'sent', 'Too long': 'failed' });
  });

  it('shows the server’s reason when it refuses a message', async () => {
    const { store, realtime } = createFakeChat();
    realtime.sendText.mockRejectedValueOnce(
      new Error(
        'An unexpected error occurred invoking \'SendText\' on the server. HubException: {"code":"message.text_too_long","message":"Messages can be up to 500 characters."}',
      ),
    );

    store.sendText('x');
    await settle();

    expect(store.messages()[0].outgoing?.error).toBe('Messages can be up to 500 characters.');
  });

  it('marks the newest incoming message seen once, not on every change', async () => {
    const { store, realtime } = createFakeChat(agent);
    store.applyMessage(message({ id: 'm-1', senderRole: 'User', clientMessageId: 'k-1' }));

    store.markSeen();
    store.markSeen();

    expect(realtime.markSeen).toHaveBeenCalledTimes(1);
    expect(realtime.markSeen).toHaveBeenCalledWith('c-1', 'm-1');
  });

  it('reloads its summary when a system notice arrives, to show the inactivity countdown', async () => {
    const { store, api } = createFakeChat();

    store.applyMessage(
      message({ id: 'm-2', senderRole: 'System', senderId: null, type: 'System' }),
    );
    await settle();

    expect(api.getConversation).toHaveBeenCalled();
  });

  it('acknowledges delivery of the newest incoming message after loading', async () => {
    const { store, realtime } = createFakeChat(agent, {
      items: [
        message({ id: 'm-1', senderRole: 'User' }),
        message({ id: 'm-2', senderRole: 'User' }),
      ],
      hasMore: false,
    });

    await store.load();

    expect(store.loadState()).toBe('ready');
    expect(realtime.markDelivered).toHaveBeenCalledWith('c-1', 'm-2');
  });

  it('shows an upload at once and cancels it by dropping the pending message', () => {
    const { store, api } = createFakeChat();

    store.sendFile(new File(['x'], 'photo.png', { type: 'image/png' }), 'Image');
    const [uploading] = store.messages();
    expect(uploading.outgoing?.progress).toBe(0);
    expect(api.uploadAttachment).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: 'photo.png',
        clientMessageId: uploading.clientMessageId,
      }),
    );

    store.discard(uploading.key);

    expect(store.messages()).toHaveLength(0);
  });
});
