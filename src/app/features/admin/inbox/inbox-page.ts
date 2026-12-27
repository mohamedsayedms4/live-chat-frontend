import { BreakpointObserver } from '@angular/cdk/layout';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  Signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs/operators';
import {
  LucideBellRing,
  LucideInbox,
  LucideMessagesSquare,
  LucideSearch,
  LucideUsers,
  LucideVolume2,
  LucideVolumeX,
  LucideX,
} from '@lucide/angular';
import { DocumentTitle } from '../../../core/browser/document-title';
import { SEARCH_MAX_LENGTH } from '../../../core/chat/chat-limits';
import { ConversationStatus } from '../../../core/chat/chat.models';
import { ConversationStores } from '../../../core/chat/conversation-stores';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { Button } from '../../../shared/ui/button/button';
import { EmptyState, EmptyStateIcon } from '../../../shared/ui/empty-state/empty-state';
import { IconButton } from '../../../shared/ui/icon-button/icon-button';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { AgentAlerts } from './agent-alerts';
import { AgentChatPane } from './agent-chat-pane';
import { CHAT_QUERY_PARAM, ChatTabs } from './chat-tabs';
import { ConversationListItem } from './conversation-list-item';
import { InboxStore } from './inbox-store';

/** Two chats fit side by side from this width. */
const SPLIT_VIEW_QUERY = '(min-width: 1280px)';
/** Below this width the list and the chat are two screens. */
const SINGLE_SCREEN_QUERY = '(max-width: 767.98px)';
const LIST_SKELETON_ROWS = 6;

const STATUS_TABS: readonly { readonly status: ConversationStatus; readonly label: string }[] = [
  { status: 'Open', label: 'Active' },
  { status: 'Closed', label: 'Closed' },
];

@Component({
  selector: 'lc-inbox-page',
  imports: [
    AgentChatPane,
    Avatar,
    Button,
    ConversationListItem,
    EmptyState,
    EmptyStateIcon,
    IconButton,
    LucideBellRing,
    LucideInbox,
    LucideMessagesSquare,
    LucideSearch,
    LucideUsers,
    LucideVolume2,
    LucideVolumeX,
    LucideX,
    RouterLink,
    Skeleton,
    Spinner,
  ],
  providers: [InboxStore, ChatTabs, AgentAlerts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex min-h-0 flex-1 flex-col',
    '(document:keydown)': 'onDocumentKeydown($event)',
  },
  templateUrl: './inbox-page.html',
})
export class InboxPage {
  protected readonly inbox = inject(InboxStore);
  protected readonly chatTabs = inject(ChatTabs);
  protected readonly alerts = inject(AgentAlerts);
  private readonly stores = inject(ConversationStores);
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('search');

  protected readonly statusTabs = STATUS_TABS;
  protected readonly searchMaxLength = SEARCH_MAX_LENGTH;
  protected readonly chatParam = CHAT_QUERY_PARAM;
  protected readonly skeletonRows = Array.from({ length: LIST_SKELETON_ROWS }, (_, index) => index);

  private readonly injector = inject(Injector);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly wide = this.matches(SPLIT_VIEW_QUERY);
  private readonly singleScreen = this.matches(SINGLE_SCREEN_QUERY);

  protected readonly activeId = this.chatTabs.activeId;
  /** The chats on screen: the active one, and on wide screens the one used before it. */
  protected readonly panes = computed(() => {
    const active = this.activeId();
    if (!active) {
      return [];
    }
    const secondary = this.wide() ? this.chatTabs.secondaryId() : null;
    if (!secondary) {
      return [active];
    }
    // Side by side in tab order, so switching between the two visible chats doesn't swap them.
    const tabOrder = this.chatTabs.tabs().map((store) => store.conversationId);
    return [active, secondary].sort((a, b) => tabOrder.indexOf(a) - tabOrder.indexOf(b));
  });
  protected readonly paneStores = computed(() => this.panes().map((id) => this.stores.get(id)));

  constructor() {
    const documentTitle = inject(DocumentTitle);
    effect(() => documentTitle.setBadge(this.inbox.stats()?.unreadMessages ?? 0));
    effect(() => this.alerts.visibleConversationIds.set(this.panes()));
    this.alerts.onNotificationClick = (id) => this.chatTabs.open(id);

    inject(DestroyRef).onDestroy(() => documentTitle.setBadge(0));
  }

  protected setStatus(status: ConversationStatus): void {
    this.inbox.status.set(status);
  }

  protected onSearch(event: Event): void {
    this.inbox.search.set((event.target as HTMLInputElement).value);
  }

  protected clearSearch(): void {
    this.inbox.search.set('');
    this.searchInput()?.nativeElement.focus();
  }

  protected onListScroll(event: Event): void {
    const list = event.target as HTMLElement;
    const nearEnd = list.scrollHeight - list.scrollTop - list.clientHeight < list.clientHeight / 2;
    if (nearEnd && this.inbox.hasMore()) {
      void this.inbox.loadMore();
    }
  }

  protected onDocumentKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (this.activeId() && this.singleScreen()) {
        this.chatTabs.showList();
      }
      afterNextRender(() => this.searchInput()?.nativeElement.focus(), {
        injector: this.injector,
      });
    }
  }

  private matches(query: string): Signal<boolean> {
    return toSignal(this.breakpoints.observe(query).pipe(map((state) => state.matches)), {
      initialValue: this.breakpoints.isMatched(query),
    });
  }
}
