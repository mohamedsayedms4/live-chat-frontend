import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { firstValueFrom, merge } from 'rxjs';
import { filter } from 'rxjs/operators';
import { ChatApi } from '../../../core/chat/chat-api';
import { CONVERSATION_PAGE_SIZE } from '../../../core/chat/chat-limits';
import {
  ConversationStatus,
  ConversationSummary,
  InboxStats,
  PresenceChange,
} from '../../../core/chat/chat.models';
import { ToastService } from '../../../core/notifications/toast-service';
import { ChatRealtimeService } from '../../../core/realtime/chat-realtime';

export type ListState = 'loading' | 'ready' | 'error';

const SEARCH_DEBOUNCE_MS = 250;
/** Several events often arrive together (a message, its receipt, presence): fetch stats once. */
const STATS_DEBOUNCE_MS = 400;

/**
 * The agent's conversation list (Active or Closed, optionally searched) and the header stats,
 * kept current from real-time events and re-fetched after every reconnect.
 */
@Injectable()
export class InboxStore {
  private readonly api = inject(ChatApi);
  private readonly toasts = inject(ToastService);

  readonly status = signal<ConversationStatus>('Open');
  readonly search = signal('');

  private readonly itemsState = signal<readonly ConversationSummary[]>([]);
  private readonly listState = signal<ListState>('loading');
  private readonly cursor = signal<string | null>(null);
  private readonly loadingMoreState = signal(false);
  private readonly statsState = signal<InboxStats | null>(null);

  readonly items = this.itemsState.asReadonly();
  readonly state = this.listState.asReadonly();
  readonly hasMore = computed(() => this.cursor() !== null);
  readonly loadingMore = this.loadingMoreState.asReadonly();
  readonly stats = this.statsState.asReadonly();

  private requestVersion = 0;
  private statsTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect((onCleanup) => {
      this.status();
      const search = this.search().trim();
      const timer = setTimeout(
        () => untracked(() => void this.reload()),
        search ? SEARCH_DEBOUNCE_MS : 0,
      );
      onCleanup(() => clearTimeout(timer));
    });

    const realtime = inject(ChatRealtimeService);
    const subscriptions = [
      realtime.conversationUpdated$.subscribe((summary) => this.upsert(summary)),
      realtime.conversationClosed$.subscribe((event) => {
        const known = this.itemsState().find((item) => item.id === event.conversationId);
        if (known) {
          this.upsert({
            ...known,
            status: 'Closed',
            closedAt: event.closedAt,
            closeReason: event.reason,
          });
        } else if (this.status() === 'Closed') {
          void this.reload();
        }
      }),
      realtime.presenceChanged$
        .pipe(filter((change) => change.role === 'User'))
        .subscribe((change) => this.applyPresence(change)),
      realtime.connected$.subscribe(() => void this.reload()),
      merge(
        realtime.conversationUpdated$,
        realtime.conversationClosed$,
        realtime.presenceChanged$,
      ).subscribe(() => this.scheduleStats()),
    ];

    inject(DestroyRef).onDestroy(() => {
      subscriptions.forEach((subscription) => subscription.unsubscribe());
      if (this.statsTimer !== null) {
        clearTimeout(this.statsTimer);
      }
    });
  }

  async reload(): Promise<void> {
    const version = ++this.requestVersion;
    if (this.itemsState().length === 0) {
      this.listState.set('loading');
    }
    void this.loadStats();

    try {
      const page = await firstValueFrom(this.api.getConversations(this.query()));
      if (version === this.requestVersion) {
        this.itemsState.set(page.items);
        this.cursor.set(page.nextCursor);
        this.listState.set('ready');
      }
    } catch {
      if (version === this.requestVersion) {
        this.listState.set('error');
      }
    }
  }

  async loadMore(): Promise<void> {
    const cursor = this.cursor();
    if (!cursor || this.loadingMoreState()) {
      return;
    }

    const version = this.requestVersion;
    this.loadingMoreState.set(true);
    try {
      const page = await firstValueFrom(this.api.getConversations({ ...this.query(), cursor }));
      if (version === this.requestVersion) {
        const known = new Set(this.itemsState().map((item) => item.id));
        this.itemsState.update((items) => [
          ...items,
          ...page.items.filter((item) => !known.has(item.id)),
        ]);
        this.cursor.set(page.nextCursor);
      }
    } catch {
      this.toasts.show({
        tone: 'danger',
        title: "More conversations couldn't be loaded. Please try again.",
      });
    } finally {
      this.loadingMoreState.set(false);
    }
  }

  find(conversationId: string): ConversationSummary | undefined {
    return this.itemsState().find((item) => item.id === conversationId);
  }

  /** Puts a changed conversation in its place: newest activity first, only in its own tab. */
  private upsert(summary: ConversationSummary): void {
    const others = this.itemsState().filter((item) => item.id !== summary.id);
    const belongs = summary.status === this.status() && this.matchesSearch(summary);
    this.itemsState.set(belongs ? [...others, summary].sort(byLatestActivity) : others);
  }

  private applyPresence(change: PresenceChange): void {
    this.itemsState.update((items) =>
      items.map((item) =>
        item.customer.id === change.userId
          ? {
              ...item,
              customer: {
                ...item.customer,
                isOnline: change.isOnline,
                lastSeenAt: change.lastSeenAt,
              },
            }
          : item,
      ),
    );
  }

  private matchesSearch(summary: ConversationSummary): boolean {
    const term = this.search().trim().toLowerCase();
    return (
      !term ||
      summary.customer.fullName.toLowerCase().includes(term) ||
      summary.customer.email.toLowerCase().includes(term)
    );
  }

  private query(): { status: ConversationStatus; search?: string; limit: number } {
    const search = this.search().trim();
    return { status: this.status(), limit: CONVERSATION_PAGE_SIZE, ...(search ? { search } : {}) };
  }

  private scheduleStats(): void {
    if (this.statsTimer !== null) {
      clearTimeout(this.statsTimer);
    }
    this.statsTimer = setTimeout(() => void this.loadStats(), STATS_DEBOUNCE_MS);
  }

  private async loadStats(): Promise<void> {
    try {
      this.statsState.set(await firstValueFrom(this.api.getInboxStats()));
    } catch {
      // Keep the last numbers; the next event tries again.
    }
  }
}

function byLatestActivity(first: ConversationSummary, second: ConversationSummary): number {
  return Date.parse(second.lastMessageAt) - Date.parse(first.lastMessageAt);
}
