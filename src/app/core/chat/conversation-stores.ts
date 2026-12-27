import { DestroyRef, effect, inject, Injectable, untracked } from '@angular/core';
import { AuthStore } from '../auth/auth-store';
import { ToastService } from '../notifications/toast-service';
import { ChatRealtimeService } from '../realtime/chat-realtime';
import { AttachmentLoader } from './attachment-loader';
import { ChatApi } from './chat-api';
import { isIncoming } from './chat-message';
import { MessageDto } from './chat.models';
import { ConversationStore } from './conversation-store';

/**
 * The open conversation stores, keyed by id, and the one place real-time events are routed to
 * them. A store keeps its messages, draft and scroll position until it is released, so an agent
 * switching between tabs finds each chat as they left it.
 */
@Injectable({ providedIn: 'root' })
export class ConversationStores {
  private readonly api = inject(ChatApi);
  private readonly realtime = inject(ChatRealtimeService);
  private readonly attachments = inject(AttachmentLoader);
  private readonly authStore = inject(AuthStore);
  private readonly toasts = inject(ToastService);
  private readonly stores = new Map<string, ConversationStore>();

  constructor() {
    const realtime = this.realtime;
    const subscriptions = [
      realtime.messageReceived$.subscribe((message) => this.receive(message)),
      realtime.messageStatusChanged$.subscribe((change) =>
        this.stores.get(change.conversationId)?.applyStatuses(change.messages),
      ),
      realtime.conversationUpdated$.subscribe((summary) =>
        this.stores.get(summary.id)?.applySummary(summary),
      ),
      realtime.conversationClosed$.subscribe((event) =>
        this.stores.get(event.conversationId)?.applyClosed(event),
      ),
      realtime.presenceChanged$.subscribe((change) =>
        this.stores.forEach((store) => store.applyPresence(change)),
      ),
      realtime.typingChanged$.subscribe((event) => {
        if (event.userId !== this.authStore.user()?.id) {
          this.stores.get(event.conversationId)?.applyTyping(event.isTyping);
        }
      }),
      // Anything may have happened while the connection was down; what failed meanwhile goes out now.
      realtime.connected$.subscribe(() => this.stores.forEach((store) => void this.resync(store))),
    ];

    effect(() => {
      this.authStore.user();
      untracked(() => this.releaseAll());
    });

    inject(DestroyRef).onDestroy(() => {
      subscriptions.forEach((subscription) => subscription.unsubscribe());
      this.releaseAll();
    });
  }

  /** The store for a conversation, created and loaded on first use. */
  get(conversationId: string): ConversationStore {
    let store = this.stores.get(conversationId);
    if (!store) {
      const viewer = this.authStore.user();
      if (!viewer) {
        throw new Error('A conversation store needs a signed-in user.');
      }
      store = new ConversationStore(conversationId, {
        api: this.api,
        realtime: this.realtime,
        attachments: this.attachments,
        viewer,
        reportError: (message) => this.toasts.show({ tone: 'danger', title: message }),
      });
      this.stores.set(conversationId, store);
      void store.load();
    }
    return store;
  }

  release(conversationId: string): void {
    this.stores.get(conversationId)?.dispose();
    this.stores.delete(conversationId);
  }

  /** Reloads first, so a message that was saved before the connection dropped isn't sent again. */
  private async resync(store: ConversationStore): Promise<void> {
    await store.load();
    store.resendAfterReconnect();
  }

  /** Delivered means this browser got the message, whether or not the chat is on screen. */
  private receive(message: MessageDto): void {
    const viewer = this.authStore.user();
    if (viewer && isIncoming(message, viewer.role)) {
      this.realtime.markDelivered(message.conversationId, message.id).catch(() => undefined);
    }
    this.stores.get(message.conversationId)?.applyMessage(message);
  }

  private releaseAll(): void {
    this.stores.forEach((store) => store.dispose());
    this.stores.clear();
  }
}
