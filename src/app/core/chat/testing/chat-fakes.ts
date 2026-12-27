import { NEVER, of } from 'rxjs';
import { CurrentUser } from '../../auth/auth.models';
import { ChatRealtimeService } from '../../realtime/chat-realtime';
import { AttachmentLoader } from '../attachment-loader';
import { ChatApi } from '../chat-api';
import { ConversationSummary, MessageDto, MessagePage, SendTextRequest } from '../chat.models';
import { ConversationStore, ConversationStoreContext } from '../conversation-store';

export const CONVERSATION_ID = 'c-1';

export const customer: CurrentUser = {
  id: 'u-1',
  fullName: 'Sara Ali',
  email: 'sara@example.com',
  role: 'User',
};

export const agent: CurrentUser = {
  id: 'a-1',
  fullName: 'Nora Support',
  email: 'nora@example.com',
  role: 'Admin',
};

export function summary(changes: Partial<ConversationSummary> = {}): ConversationSummary {
  return {
    id: CONVERSATION_ID,
    status: 'Open',
    createdAt: '2026-12-27T10:00:00Z',
    lastMessageAt: '2026-12-27T10:00:00Z',
    closedAt: null,
    closeReason: null,
    customer: {
      id: customer.id,
      fullName: customer.fullName,
      email: customer.email,
      isOnline: true,
      lastSeenAt: null,
    },
    lastMessage: null,
    unreadCount: 0,
    inactivityWarningSentAt: null,
    ...changes,
  };
}

export function message(changes: Partial<MessageDto> = {}): MessageDto {
  return {
    id: 'm-1',
    conversationId: CONVERSATION_ID,
    clientMessageId: null,
    senderId: agent.id,
    senderRole: 'Admin',
    senderName: agent.fullName,
    type: 'Text',
    text: 'Hello',
    attachment: null,
    sentAt: '2026-12-27T10:00:00Z',
    deliveredAt: null,
    seenAt: null,
    ...changes,
  };
}

/** The server's copy of a text this browser sent. */
export function savedText(request: SendTextRequest, id: string): MessageDto {
  return message({
    id,
    clientMessageId: request.clientMessageId,
    senderId: customer.id,
    senderRole: 'User',
    senderName: customer.fullName,
    text: request.text,
  });
}

export interface FakeChat {
  readonly store: ConversationStore;
  readonly realtime: {
    sendText: ReturnType<typeof vi.fn<(request: SendTextRequest) => Promise<MessageDto>>>;
    markSeen: ReturnType<typeof vi.fn<(conversationId: string, upTo: string) => Promise<void>>>;
    markDelivered: ReturnType<
      typeof vi.fn<(conversationId: string, upTo: string) => Promise<void>>
    >;
    setTyping: ReturnType<
      typeof vi.fn<(conversationId: string, isTyping: boolean) => Promise<void>>
    >;
  };
  readonly api: {
    getConversation: ReturnType<typeof vi.fn>;
    getMessages: ReturnType<typeof vi.fn>;
    uploadAttachment: ReturnType<typeof vi.fn>;
  };
  readonly reportError: ReturnType<typeof vi.fn<(message: string) => void>>;
}

/** A store wired to fakes: the hub answers through the spies, REST returns the given page. */
export function createFakeChat(
  viewer: CurrentUser = customer,
  page: MessagePage = { items: [], hasMore: false },
): FakeChat {
  const realtime = {
    sendText: vi.fn<(request: SendTextRequest) => Promise<MessageDto>>(),
    markSeen: vi.fn<(conversationId: string, upTo: string) => Promise<void>>(() =>
      Promise.resolve(),
    ),
    markDelivered: vi.fn<(conversationId: string, upTo: string) => Promise<void>>(() =>
      Promise.resolve(),
    ),
    setTyping: vi.fn<(conversationId: string, isTyping: boolean) => Promise<void>>(() =>
      Promise.resolve(),
    ),
  };
  const api = {
    getConversation: vi.fn(() => of(summary())),
    getMessages: vi.fn(() => of(page)),
    // Uploads stay in flight until the test cancels them.
    uploadAttachment: vi.fn(() => NEVER),
  };
  const reportError = vi.fn<(message: string) => void>();
  const context: ConversationStoreContext = {
    api: api as unknown as ChatApi,
    realtime: realtime as unknown as ChatRealtimeService,
    attachments: { remember: vi.fn() } as unknown as AttachmentLoader,
    viewer,
    reportError,
  };
  return { store: new ConversationStore(CONVERSATION_ID, context), realtime, api, reportError };
}
