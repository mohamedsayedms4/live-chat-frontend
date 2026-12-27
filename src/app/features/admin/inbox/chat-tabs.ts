import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs/operators';
import { ConversationStore } from '../../../core/chat/conversation-store';
import { ConversationStores } from '../../../core/chat/conversation-stores';

/** More tabs than this and the least recently used one closes. */
export const MAX_OPEN_TABS = 6;

export const CHAT_QUERY_PARAM = 'chat';

/**
 * The agent's open chats. The active one lives in the URL (?chat=id), so it survives a reload and
 * the back button works; the others stay open, each keeping its own store, draft and scroll.
 */
@Injectable()
export class ChatTabs {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly stores = inject(ConversationStores);

  /** Open tabs in the order they were opened. */
  private readonly openIds = signal<readonly string[]>([]);
  /** The same ids, most recently focused first. */
  private readonly recentIds = signal<readonly string[]>([]);

  readonly activeId = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get(CHAT_QUERY_PARAM))),
    { initialValue: null },
  );
  readonly tabs = computed<readonly ConversationStore[]>(() =>
    this.openIds().map((id) => this.stores.get(id)),
  );
  /** The tab shown next to the active one on wide screens. */
  readonly secondaryId = computed(
    () => this.recentIds().find((id) => id !== this.activeId()) ?? null,
  );

  constructor() {
    effect(() => {
      const id = this.activeId();
      if (id) {
        untracked(() => this.track(id));
      }
    });

    inject(DestroyRef).onDestroy(() => this.openIds().forEach((id) => this.stores.release(id)));
  }

  open(conversationId: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [CHAT_QUERY_PARAM]: conversationId },
    });
  }

  /** Back to the list on small screens; the tab stays open. */
  showList(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  close(conversationId: string): void {
    this.openIds.update((ids) => ids.filter((id) => id !== conversationId));
    this.recentIds.update((ids) => ids.filter((id) => id !== conversationId));
    this.stores.release(conversationId);

    if (this.activeId() === conversationId) {
      const next = this.recentIds()[0];
      if (next) {
        this.open(next);
      } else {
        this.showList();
      }
    }
  }

  private track(conversationId: string): void {
    if (!this.openIds().includes(conversationId)) {
      const evicted = this.openIds().length >= MAX_OPEN_TABS ? this.recentIds().at(-1) : undefined;
      if (evicted) {
        this.close(evicted);
      }
      this.openIds.update((ids) => [...ids, conversationId]);
    }
    this.recentIds.update((ids) => [conversationId, ...ids.filter((id) => id !== conversationId)]);
  }
}
