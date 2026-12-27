import { UserRole } from '../auth/auth.models';

export type SenderRole = 'User' | 'Admin' | 'System';
export type MessageType = 'Text' | 'Image' | 'Document' | 'Voice' | 'System';
export type ConversationStatus = 'Open' | 'Closed';
export type CloseReason = 'ByUser' | 'ByAdmin' | 'Inactivity';

export interface AttachmentDto {
  readonly fileName: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  readonly durationSeconds: number | null;
}

export interface MessageDto {
  readonly id: string;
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
}

export interface MessagePage {
  readonly items: readonly MessageDto[];
  readonly hasMore: boolean;
}

export interface ConversationCustomer {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly isOnline: boolean;
  readonly lastSeenAt: string | null;
}

export interface MessagePreview {
  readonly id: string;
  readonly senderRole: SenderRole;
  readonly type: MessageType;
  readonly text: string | null;
  readonly sentAt: string;
}

export interface ConversationSummary {
  readonly id: string;
  readonly status: ConversationStatus;
  readonly createdAt: string;
  readonly lastMessageAt: string;
  readonly closedAt: string | null;
  readonly closeReason: CloseReason | null;
  readonly customer: ConversationCustomer;
  readonly lastMessage: MessagePreview | null;
  readonly unreadCount: number;
  readonly inactivityWarningSentAt: string | null;
}

export interface ConversationPage {
  readonly items: readonly ConversationSummary[];
  readonly nextCursor: string | null;
}

export interface ConversationListQuery {
  readonly status?: ConversationStatus;
  readonly search?: string;
  readonly cursor?: string;
  readonly limit?: number;
}

export interface InboxStats {
  readonly onlineCustomers: number;
  readonly openConversations: number;
  readonly unreadMessages: number;
}

export interface MessageStatus {
  readonly id: string;
  readonly deliveredAt: string | null;
  readonly seenAt: string | null;
}

export interface MessageStatusChange {
  readonly conversationId: string;
  readonly messages: readonly MessageStatus[];
}

export interface ConversationClosed {
  readonly conversationId: string;
  readonly closedAt: string;
  readonly reason: CloseReason;
}

export interface TypingChange {
  readonly conversationId: string;
  readonly userId: string;
  readonly role: UserRole;
  readonly isTyping: boolean;
}

export interface PresenceChange {
  readonly userId: string;
  readonly role: UserRole;
  readonly isOnline: boolean;
  readonly lastSeenAt: string | null;
}

export interface SupportStatus {
  readonly isOnline: boolean;
  readonly lastSeenAt: string | null;
}

export interface PublicChatSettings {
  readonly maxUserMessageLength: number;
  readonly maxFileSizeMb: number;
  readonly maxUserVoiceSeconds: number;
  readonly inactivityWarningSeconds: number;
  readonly inactivityCloseSeconds: number;
}

export interface ChatSettings {
  readonly maxUserMessageLength: number;
  readonly maxUserVoiceSeconds: number;
  readonly inactivityWarningSeconds: number;
  readonly inactivityCloseSeconds: number;
  readonly maxFileSizeMb: number;
}

export interface SendTextRequest {
  readonly conversationId: string;
  readonly clientMessageId: string;
  readonly text: string;
}
