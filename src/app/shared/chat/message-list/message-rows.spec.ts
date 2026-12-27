import { fromDto } from '../../../core/chat/chat-message';
import { message } from '../../../core/chat/testing/chat-fakes';
import { buildChatRows, MessageRow } from './message-rows';

const NOW = Date.parse('2026-12-27T12:00:00Z');

function messageRows(rows: ReturnType<typeof buildChatRows>): MessageRow[] {
  return rows.filter((row): row is MessageRow => row.kind === 'message');
}

describe('buildChatRows', () => {
  it('groups messages from the same sender within the same minute', () => {
    const rows = buildChatRows(
      [
        fromDto(message({ id: 'm-1', sentAt: '2026-12-27T10:00:05Z' })),
        fromDto(message({ id: 'm-2', sentAt: '2026-12-27T10:00:40Z' })),
        fromDto(message({ id: 'm-3', sentAt: '2026-12-27T10:01:10Z' })),
      ],
      'User',
      NOW,
    );

    expect(messageRows(rows).map((row) => [row.startsGroup, row.endsGroup])).toEqual([
      [true, false],
      [false, true],
      [true, true],
    ]);
  });

  it('starts a new group when the other side writes', () => {
    const rows = messageRows(
      buildChatRows(
        [
          fromDto(message({ id: 'm-1', senderRole: 'User', senderId: 'u-1' })),
          fromDto(message({ id: 'm-2', senderRole: 'Admin' })),
        ],
        'User',
        NOW,
      ),
    );

    expect(rows.map((row) => [row.own, row.startsGroup])).toEqual([
      [true, true],
      [false, true],
    ]);
  });

  it('puts a day label before the first message of each day', () => {
    const rows = buildChatRows(
      [
        fromDto(message({ id: 'm-1', sentAt: '2026-12-26T10:00:00Z' })),
        fromDto(message({ id: 'm-2', sentAt: '2026-12-27T10:00:00Z' })),
      ],
      'User',
      NOW,
    );

    expect(rows.map((row) => row.kind)).toEqual(['day', 'message', 'day', 'message']);
    expect(rows[2]).toMatchObject({ kind: 'day', label: 'Today' });
  });

  it('shows system notices on their own, outside any group', () => {
    const rows = buildChatRows(
      [
        fromDto(message({ id: 'm-1' })),
        fromDto(message({ id: 'm-2', senderRole: 'System', senderId: null, type: 'System' })),
        fromDto(message({ id: 'm-3' })),
      ],
      'User',
      NOW,
    );

    expect(rows.map((row) => row.kind)).toEqual(['day', 'message', 'system', 'message']);
    expect(messageRows(rows).every((row) => row.startsGroup && row.endsGroup)).toBe(true);
  });
});
