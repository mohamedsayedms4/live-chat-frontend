import { UserRole } from '../../../core/auth/auth.models';
import { ChatMessage, isOwnSide } from '../../../core/chat/chat-message';
import { calendarDaysBetween, formatDayLabel, isSameMinute } from '../../../core/time/format-time';

export interface DayRow {
  readonly kind: 'day';
  readonly key: string;
  readonly label: string;
}

export interface SystemRow {
  readonly kind: 'system';
  readonly key: string;
  readonly message: ChatMessage;
}

export interface MessageRow {
  readonly kind: 'message';
  readonly key: string;
  readonly message: ChatMessage;
  readonly own: boolean;
  /** First of a run from the same sender in the same minute: shows the sender's name. */
  readonly startsGroup: boolean;
  /** Last of the run: shows the avatar, the time and the ticks. */
  readonly endsGroup: boolean;
}

export type ChatRow = DayRow | SystemRow | MessageRow;

/**
 * Turns messages into what the list renders: a label at each new day, system notices on their
 * own, and messages grouped while the same sender writes within the same minute.
 */
export function buildChatRows(
  messages: readonly ChatMessage[],
  viewerRole: UserRole,
  now: number,
): ChatRow[] {
  const rows: ChatRow[] = [];

  messages.forEach((message, index) => {
    const previous = messages[index - 1];
    const next = messages[index + 1];

    if (!previous || !isSameDay(previous, message)) {
      rows.push({
        kind: 'day',
        key: `day-${message.key}`,
        label: formatDayLabel(message.sentAt, now),
      });
    }

    if (message.senderRole === 'System') {
      rows.push({ kind: 'system', key: message.key, message });
      return;
    }

    rows.push({
      kind: 'message',
      key: message.key,
      message,
      own: isOwnSide(message, viewerRole),
      startsGroup: !previous || !belongTogether(previous, message),
      endsGroup: !next || !belongTogether(message, next),
    });
  });

  return rows;
}

function belongTogether(first: ChatMessage, second: ChatMessage): boolean {
  return (
    first.senderRole !== 'System' &&
    first.senderRole === second.senderRole &&
    first.senderId === second.senderId &&
    isSameMinute(first.sentAt, second.sentAt)
  );
}

function isSameDay(first: ChatMessage, second: ChatMessage): boolean {
  return calendarDaysBetween(new Date(first.sentAt), new Date(second.sentAt)) === 0;
}
