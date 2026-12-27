import { UserRole } from '../auth/auth.models';
import { AttachmentDto, MessageDto, MessageStatus, MessageType, SenderRole } from './chat.models';

/** What this browser still has to do for a message it sent. */
export interface OutgoingState {
  readonly status: 'sending' | 'failed';
  readonly error: string | null;
  /** Upload progress from 0 to 1; null for text. */
  readonly progress: number | null;
  /** The file being uploaded, kept for a retry and for a local preview. */
  readonly file: Blob | null;
  /** It failed for lack of a connection, so it goes out again once the connection is back. */
  readonly resendOnReconnect: boolean;
}

/** A message as the screen shows it: a server message, or one still being sent. */
export interface ChatMessage {
  /** Stable across the optimistic copy and the saved message: the client id when there is one. */
  readonly key: string;
  readonly id: string | null;
  readonly conversationId: string;
  readonly clientMessageId: string | null;
  readonly senderId: string | null;
  readonly senderRole: SenderRole;
  readonly senderName: string | null;
  readonly type: MessageType;
  readonly text: string | null;
  readonly attachment: AttachmentDto | null;
  readonly sentAt: string;
  readonly deliveredAt: string | null;
  readonly seenAt: string | null;
  readonly outgoing: OutgoingState | null;
}

export type DeliveryState = 'sending' | 'failed' | 'sent' | 'delivered' | 'seen';

/**
 * Links a sender's pending copy of a message to the saved one. Client ids are only unique per
 * sender, so the key includes the sender: nobody can replace someone else's message by reusing its id.
 */
export function clientKey(senderId: string | null, clientMessageId: string): string {
  return `${senderId}:${clientMessageId}`;
}

export function fromDto(dto: MessageDto): ChatMessage {
  const key = dto.clientMessageId ? clientKey(dto.senderId, dto.clientMessageId) : dto.id;
  return { ...dto, key, outgoing: null };
}

export function deliveryState(message: ChatMessage): DeliveryState {
  if (message.outgoing) {
    return message.outgoing.status;
  }
  if (message.seenAt) {
    return 'seen';
  }
  return message.deliveredAt ? 'delivered' : 'sent';
}

/** Messages the viewer's side wrote: an agent sees every agent message as their own side. */
export function isOwnSide(message: Pick<ChatMessage, 'senderRole'>, viewerRole: UserRole): boolean {
  return message.senderRole === viewerRole;
}

/** Messages from the other party, the ones the viewer acknowledges as delivered and seen. */
export function isIncoming(
  message: Pick<ChatMessage, 'senderRole'>,
  viewerRole: UserRole,
): boolean {
  return message.senderRole !== 'System' && message.senderRole !== viewerRole;
}

/** Receipts only move forward: a late event never turns "seen" back into "delivered". */
export function withStatus(message: ChatMessage, status: Omit<MessageStatus, 'id'>): ChatMessage {
  const deliveredAt = message.deliveredAt ?? status.deliveredAt ?? status.seenAt;
  const seenAt = message.seenAt ?? status.seenAt;
  return deliveredAt === message.deliveredAt && seenAt === message.seenAt
    ? message
    : { ...message, deliveredAt, seenAt };
}

/** Saved messages in the order they were sent, then this browser's unsent ones as typed. */
export function compareMessages(first: ChatMessage, second: ChatMessage): number {
  const firstPending = first.id === null;
  const secondPending = second.id === null;
  if (firstPending !== secondPending) {
    return firstPending ? 1 : -1;
  }
  const bySentAt = Date.parse(first.sentAt) - Date.parse(second.sentAt);
  return bySentAt !== 0 ? bySentAt : (first.id ?? first.key).localeCompare(second.id ?? second.key);
}
