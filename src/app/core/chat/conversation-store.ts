import { HttpEventType } from '@angular/common/http';
import { computed, signal } from '@angular/core';
import { firstValueFrom, Subscription } from 'rxjs';
import { CurrentUser } from '../auth/auth.models';
import { newId } from '../browser/new-id';
import { toApiError } from '../http/api-error';
import { ChatRealtimeService } from '../realtime/chat-realtime';
import { toHubError } from '../realtime/hub-error';
import { AttachmentLoader } from './attachment-loader';
import { ChatApi } from './chat-api';
import { MESSAGE_PAGE_SIZE } from './chat-limits';
import {
  ChatMessage,
  clientKey,
  compareMessages,
  fromDto,
  isIncoming,
  OutgoingState,
  withStatus,
} from './chat-message';
import {
  ConversationClosed,
  ConversationSummary,
  MessageDto,
  MessagePage,
  MessageStatus,
  MessageType,
  PresenceChange,
} from './chat.models';

/** What a store needs from the app, passed in so a store is a plain object that is easy to test. */
export interface ConversationStoreContext {
  readonly api: ChatApi;
  readonly realtime: ChatRealtimeService;
  readonly attachments: AttachmentLoader;
  readonly viewer: CurrentUser;
  /** Shows an error the person has to know about, such as a rejected upload. */
  readonly reportError: (message: string) => void;
}

export type LoadState = 'loading' | 'ready' | 'error';

export interface VoiceNote {
  readonly blob: Blob;
  readonly fileName: string;
  readonly durationSeconds: number;
}

/** How often "typing" is repeated while the person keeps typing. */
const TYPING_REFRESH_MS = 3_000;
/** How long after the last key press "stopped typing" is sent. */
const TYPING_IDLE_MS = 2_500;
/** Hides the other side's typing indicator if their "stopped typing" never arrives. */
const PEER_TYPING_TIMEOUT_MS = 8_000;

const CONVERSATION_CLOSED_CODE = 'conversation.closed';

/**
 * One conversation as this browser sees it: its summary, the loaded messages and what this
 * browser is still sending. Messages show up at once with a pending tick and are matched to the
 * saved copy by their client id, so a retry or an echo from another tab never duplicates them.
 */
export class ConversationStore {
  private readonly summaryState = signal<ConversationSummary | null>(null);
  private readonly messageState = signal<readonly ChatMessage[]>([]);
  private readonly hasMoreState = signal(false);
  private readonly loadStateValue = signal<LoadState>('loading');
  private readonly loadingOlderState = signal(false);
  private readonly peerTypingState = signal(false);

  readonly summary = this.summaryState.asReadonly();
  readonly messages = this.messageState.asReadonly();
  readonly hasMore = this.hasMoreState.asReadonly();
  readonly loadState = this.loadStateValue.asReadonly();
  readonly loadingOlder = this.loadingOlderState.asReadonly();
  readonly peerTyping = this.peerTypingState.asReadonly();
  readonly draft = signal('');

  readonly isOpen = computed(() => this.summaryState()?.status === 'Open');
  readonly images = computed(() =>
    this.messageState().filter((message) => message.type === 'Image'),
  );
  readonly unseenCount = computed(
    () =>
      this.messageState().filter(
        (message) => message.id && !message.seenAt && isIncoming(message, this.viewer.role),
      ).length,
  );

  /** Where the list was scrolled to, so a tab comes back to the same place; null is the bottom. */
  scrollTop: number | null = null;

  private readonly uploads = new Map<string, Subscription>();
  /** Receipts that arrived before the message they belong to. */
  private readonly earlyStatuses = new Map<string, MessageStatus>();
  private seenRequestedFor: string | null = null;
  private deliveredRequestedFor: string | null = null;
  private typingSentAt = 0;
  private typingIdleTimer: ReturnType<typeof setTimeout> | null = null;
  private peerTypingTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    readonly conversationId: string,
    private readonly context: ConversationStoreContext,
  ) {}

  get viewer(): CurrentUser {
    return this.context.viewer;
  }

  /** Loads the summary and the latest messages; on a reload, merges them with what is shown. */
  async load(): Promise<void> {
    if (this.loadStateValue() === 'error') {
      this.loadStateValue.set('loading');
    }

    try {
      const [summary, page] = await Promise.all([
        firstValueFrom(this.context.api.getConversation(this.conversationId)),
        firstValueFrom(this.context.api.getMessages(this.conversationId, MESSAGE_PAGE_SIZE)),
      ]);
      this.summaryState.set(summary);
      this.mergeLatest(page);
      this.loadStateValue.set('ready');
      this.acknowledgeDelivered();
    } catch {
      if (this.loadStateValue() !== 'ready') {
        this.loadStateValue.set('error');
      }
    }
  }

  async loadOlder(): Promise<void> {
    const oldest = this.messageState().find((message) => message.id !== null);
    if (!oldest?.id || !this.hasMoreState() || this.loadingOlderState()) {
      return;
    }

    this.loadingOlderState.set(true);
    try {
      const page = await firstValueFrom(
        this.context.api.getMessages(this.conversationId, MESSAGE_PAGE_SIZE, oldest.id),
      );
      this.merge(page.items.map(fromDto));
      this.hasMoreState.set(page.hasMore);
    } catch {
      this.context.reportError("Older messages couldn't be loaded. Please try again.");
    } finally {
      this.loadingOlderState.set(false);
    }
  }

  sendText(text: string): void {
    const message = this.createOutgoing('Text', { text });
    this.stopTyping();
    void this.deliverText(message);
  }

  sendFile(file: File, type: Extract<MessageType, 'Image' | 'Document'>): void {
    const message = this.createOutgoing(type, {
      attachment: {
        fileName: file.name,
        contentType: file.type,
        sizeBytes: file.size,
        durationSeconds: null,
      },
      file,
    });
    this.upload(message);
  }

  sendVoice(note: VoiceNote): void {
    const message = this.createOutgoing('Voice', {
      attachment: {
        fileName: note.fileName,
        contentType: note.blob.type,
        sizeBytes: note.blob.size,
        durationSeconds: note.durationSeconds,
      },
      file: note.blob,
    });
    this.upload(message);
  }

  /** Sends a failed message again with the same client id, so the server never saves it twice. */
  retry(key: string): void {
    const message = this.find(key);
    if (message?.outgoing?.status !== 'failed') {
      return;
    }

    const sending = this.updateOutgoing(key, {
      status: 'sending',
      error: null,
      progress: null,
      resendOnReconnect: false,
    });
    if (!sending) {
      return;
    }
    if (sending.outgoing?.file) {
      this.upload(sending);
    } else {
      void this.deliverText(sending);
    }
  }

  /** Sends again what failed while the connection was down; called once it is back. */
  resendAfterReconnect(): void {
    this.messageState()
      .filter(
        (message) => message.outgoing?.status === 'failed' && message.outgoing.resendOnReconnect,
      )
      .forEach((message) => this.retry(message.key));
  }

  /** Drops a message that failed, or cancels one that is still uploading. */
  discard(key: string): void {
    this.uploads.get(key)?.unsubscribe();
    this.uploads.delete(key);
    this.messageState.update((messages) =>
      messages.filter((message) => message.key !== key || message.id !== null),
    );
  }

  async close(): Promise<void> {
    const summary = await firstValueFrom(this.context.api.closeConversation(this.conversationId));
    this.summaryState.set(summary);
    this.stopTyping();
  }

  /** Tells the other side that every message up to the newest one has been read. */
  markSeen(): void {
    const newest = this.newestIncoming();
    if (!newest?.id || newest.seenAt || this.seenRequestedFor === newest.id) {
      return;
    }

    const messageId = newest.id;
    this.seenRequestedFor = messageId;
    this.context.realtime.markSeen(this.conversationId, messageId).catch(() => {
      if (this.seenRequestedFor === messageId) {
        this.seenRequestedFor = null;
      }
    });
  }

  /** Called on every edit of the draft: "typing" goes out at most every few seconds. */
  notifyTyping(): void {
    if (!this.isOpen()) {
      return;
    }

    const now = Date.now();
    if (now - this.typingSentAt > TYPING_REFRESH_MS) {
      this.typingSentAt = now;
      this.context.realtime.setTyping(this.conversationId, true).catch(() => undefined);
    }

    this.clearTimer(this.typingIdleTimer);
    this.typingIdleTimer = setTimeout(() => this.stopTyping(), TYPING_IDLE_MS);
  }

  stopTyping(): void {
    this.clearTimer(this.typingIdleTimer);
    this.typingIdleTimer = null;
    if (this.typingSentAt === 0) {
      return;
    }
    this.typingSentAt = 0;
    this.context.realtime.setTyping(this.conversationId, false).catch(() => undefined);
  }

  applyMessage(dto: MessageDto): void {
    this.merge([fromDto(dto)]);

    if (isIncoming(dto, this.viewer.role)) {
      this.setPeerTyping(false);
    }

    if (dto.senderRole === 'System') {
      // The inactivity warning and closing are announced by system messages.
      void this.reloadSummary();
    } else {
      this.patchSummary({ lastMessageAt: dto.sentAt, inactivityWarningSentAt: null });
    }
  }

  applyStatuses(statuses: readonly MessageStatus[]): void {
    const byId = new Map(statuses.map((status) => [status.id, status]));
    const known = new Set<string>();

    this.messageState.update((messages) =>
      messages.map((message) => {
        const status = message.id ? byId.get(message.id) : undefined;
        if (!status) {
          return message;
        }
        known.add(status.id);
        return withStatus(message, status);
      }),
    );

    for (const status of statuses) {
      if (!known.has(status.id)) {
        this.earlyStatuses.set(status.id, status);
      }
    }
  }

  applySummary(summary: ConversationSummary): void {
    this.summaryState.set(summary);
  }

  applyClosed(event: ConversationClosed): void {
    this.patchSummary({
      status: 'Closed',
      closedAt: event.closedAt,
      closeReason: event.reason,
      inactivityWarningSentAt: null,
    });
    this.setPeerTyping(false);
    this.stopTyping();
  }

  applyTyping(isTyping: boolean): void {
    this.setPeerTyping(isTyping);
  }

  applyPresence(change: PresenceChange): void {
    this.summaryState.update((summary) =>
      summary?.customer.id === change.userId
        ? {
            ...summary,
            customer: {
              ...summary.customer,
              isOnline: change.isOnline,
              lastSeenAt: change.lastSeenAt,
            },
          }
        : summary,
    );
  }

  dispose(): void {
    this.uploads.forEach((subscription) => subscription.unsubscribe());
    this.uploads.clear();
    this.clearTimer(this.peerTypingTimer);
    this.stopTyping();
  }

  private createOutgoing(
    type: MessageType,
    content: Partial<Pick<ChatMessage, 'text' | 'attachment'>> & { readonly file?: Blob },
  ): ChatMessage {
    const clientMessageId = newId();
    const message: ChatMessage = {
      key: clientKey(this.viewer.id, clientMessageId),
      id: null,
      conversationId: this.conversationId,
      clientMessageId,
      senderId: this.viewer.id,
      senderRole: this.viewer.role,
      senderName: this.viewer.fullName,
      type,
      text: content.text ?? null,
      attachment: content.attachment ?? null,
      sentAt: new Date().toISOString(),
      deliveredAt: null,
      seenAt: null,
      outgoing: {
        status: 'sending',
        error: null,
        progress: content.file ? 0 : null,
        file: content.file ?? null,
        resendOnReconnect: false,
      },
    };
    this.messageState.update((messages) => [...messages, message]);
    return message;
  }

  private async deliverText(message: ChatMessage): Promise<void> {
    const clientMessageId = message.clientMessageId;
    if (!clientMessageId) {
      return;
    }

    try {
      const saved = await this.context.realtime.sendText({
        conversationId: this.conversationId,
        clientMessageId,
        text: message.text ?? '',
      });
      this.applyMessage(saved);
    } catch (error) {
      const hubError = toHubError(error);
      this.updateOutgoing(message.key, {
        status: 'failed',
        error: hubError.message,
        resendOnReconnect: hubError.connectionLost,
      });
      if (hubError.code === CONVERSATION_CLOSED_CODE) {
        void this.reloadSummary();
      }
    }
  }

  private upload(message: ChatMessage): void {
    const file = message.outgoing?.file;
    const attachment = message.attachment;
    const clientMessageId = message.clientMessageId;
    if (!file || !attachment || !clientMessageId) {
      return;
    }

    const key = message.key;
    const subscription = this.context.api
      .uploadAttachment({
        conversationId: this.conversationId,
        clientMessageId,
        file,
        fileName: attachment.fileName,
        durationSeconds: attachment.durationSeconds ?? undefined,
      })
      .subscribe({
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            this.updateOutgoing(key, { progress: event.loaded / event.total });
          } else if (event.type === HttpEventType.Response && event.body) {
            this.context.attachments.remember(event.body.id, file);
            this.applyMessage(event.body);
          }
        },
        error: (error: unknown) => {
          this.uploads.delete(key);
          const apiError = toApiError(error);
          const networkError = apiError.status === 0;
          this.updateOutgoing(key, {
            status: 'failed',
            error: apiError.message,
            resendOnReconnect: networkError,
          });
          if (!networkError) {
            this.context.reportError(apiError.message);
          }
        },
        complete: () => this.uploads.delete(key),
      });
    this.uploads.set(key, subscription);
  }

  /** Adds or updates messages by key. A saved copy replaces the pending one. */
  private merge(incoming: readonly ChatMessage[]): void {
    if (incoming.length === 0) {
      return;
    }

    const byKey = new Map(this.messageState().map((message) => [message.key, message]));
    for (const message of incoming) {
      const current = byKey.get(message.key);
      let merged = current ? withStatus(message, current) : message;
      const early = message.id ? this.earlyStatuses.get(message.id) : undefined;
      if (early) {
        merged = withStatus(merged, early);
        this.earlyStatuses.delete(early.id);
      }
      byKey.set(message.key, merged);
    }

    this.messageState.set([...byKey.values()].sort(compareMessages));
  }

  /**
   * Merges the newest page. When it doesn't reach the messages already shown (many arrived while
   * offline), it replaces them instead, so the list never has a hole in the middle.
   */
  private mergeLatest(page: MessagePage): void {
    const shown = this.messageState().filter((message) => message.id !== null);
    const fetched = page.items.map(fromDto);
    const overlaps = fetched.some((message) =>
      shown.some((existing) => existing.id === message.id),
    );

    if (shown.length === 0 || (!overlaps && page.hasMore)) {
      this.messageState.update((messages) => messages.filter((message) => message.id === null));
      this.hasMoreState.set(page.hasMore);
    }
    this.merge(fetched);
  }

  private async reloadSummary(): Promise<void> {
    try {
      this.summaryState.set(
        await firstValueFrom(this.context.api.getConversation(this.conversationId)),
      );
    } catch {
      // The next event or reconnect brings it up to date.
    }
  }

  private acknowledgeDelivered(): void {
    const newest = this.newestIncoming();
    if (!newest?.id || newest.deliveredAt || this.deliveredRequestedFor === newest.id) {
      return;
    }
    this.deliveredRequestedFor = newest.id;
    this.context.realtime
      .markDelivered(this.conversationId, newest.id)
      .catch(() => (this.deliveredRequestedFor = null));
  }

  private newestIncoming(): ChatMessage | undefined {
    const messages = this.messageState();
    for (let index = messages.length - 1; index >= 0; index--) {
      const message = messages[index];
      if (message.id !== null && isIncoming(message, this.viewer.role)) {
        return message;
      }
    }
    return undefined;
  }

  private find(key: string): ChatMessage | undefined {
    return this.messageState().find((message) => message.key === key);
  }

  private updateOutgoing(key: string, changes: Partial<OutgoingState>): ChatMessage | undefined {
    let updated: ChatMessage | undefined;
    this.messageState.update((messages) =>
      messages.map((message) => {
        if (message.key !== key || !message.outgoing) {
          return message;
        }
        updated = { ...message, outgoing: { ...message.outgoing, ...changes } };
        return updated;
      }),
    );
    return updated;
  }

  private patchSummary(changes: Partial<ConversationSummary>): void {
    this.summaryState.update((summary) => (summary ? { ...summary, ...changes } : summary));
  }

  private setPeerTyping(isTyping: boolean): void {
    this.clearTimer(this.peerTypingTimer);
    this.peerTypingState.set(isTyping);
    if (isTyping) {
      this.peerTypingTimer = setTimeout(
        () => this.peerTypingState.set(false),
        PEER_TYPING_TIMEOUT_MS,
      );
    }
  }

  private clearTimer(timer: ReturnType<typeof setTimeout> | null): void {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}
