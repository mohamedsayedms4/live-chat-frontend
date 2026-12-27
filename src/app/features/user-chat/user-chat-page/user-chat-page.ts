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
  signal,
  viewChild,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { filter } from 'rxjs/operators';
import { LucideLock, LucideMessageSquarePlus, LucideMessagesSquare } from '@lucide/angular';
import { AuthStore } from '../../../core/auth/auth-store';
import { DocumentTitle } from '../../../core/browser/document-title';
import { ChatApi } from '../../../core/chat/chat-api';
import { ChatSettingsStore } from '../../../core/chat/chat-settings-store';
import { CloseReason } from '../../../core/chat/chat.models';
import { ConversationStore } from '../../../core/chat/conversation-store';
import { ConversationStores } from '../../../core/chat/conversation-stores';
import { toApiError } from '../../../core/http/api-error';
import { ToastService } from '../../../core/notifications/toast-service';
import { ChatRealtimeService } from '../../../core/realtime/chat-realtime';
import { Clock } from '../../../core/time/clock';
import { formatFullDateTime } from '../../../core/time/format-time';
import {
  ChatPanel,
  ChatPanelClosed,
  ChatPanelHeader,
  ChatPanelNotice,
} from '../../../shared/chat/chat-panel/chat-panel';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { Button } from '../../../shared/ui/button/button';
import { DialogService } from '../../../shared/ui/dialog/dialog-service';
import { EmptyState, EmptyStateIcon } from '../../../shared/ui/empty-state/empty-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { InactivityBanner } from '../inactivity-banner';
import { describeSupportStatus, SupportStatusStore } from '../support-status';

type Phase = 'loading' | 'landing' | 'chat' | 'error';

const SUPPORT_NAME = 'Support team';
/** Fallback until the public settings arrive. */
const DEFAULT_MAX_FILE_SIZE_MB = 10;

const CLOSED_TEXT: Readonly<Record<CloseReason, string>> = {
  ByUser: 'You ended this chat',
  ByAdmin: 'Our team closed this chat',
  Inactivity: 'This chat was closed due to inactivity',
};

@Component({
  selector: 'lc-user-chat-page',
  imports: [
    Avatar,
    Button,
    ChatPanel,
    ChatPanelClosed,
    ChatPanelHeader,
    ChatPanelNotice,
    EmptyState,
    EmptyStateIcon,
    InactivityBanner,
    LucideLock,
    LucideMessageSquarePlus,
    LucideMessagesSquare,
    Skeleton,
  ],
  providers: [SupportStatusStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  templateUrl: './user-chat-page.html',
})
export class UserChatPage {
  private readonly api = inject(ChatApi);
  private readonly stores = inject(ConversationStores);
  private readonly authStore = inject(AuthStore);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly clock = inject(Clock);
  private readonly support = inject(SupportStatusStore);
  private readonly settingsStore = inject(ChatSettingsStore);
  private readonly injector = inject(Injector);
  private readonly startNewChatButton = viewChild('startNewChat', {
    read: ElementRef<HTMLButtonElement>,
  });

  protected readonly supportName = SUPPORT_NAME;
  protected readonly phase = signal<Phase>('loading');
  protected readonly starting = signal(false);
  protected readonly closing = signal(false);
  protected readonly store = signal<ConversationStore | null>(null);
  protected readonly settings = this.settingsStore.settings;
  protected readonly maxFileSizeMb = computed(
    () => this.settings()?.maxFileSizeMb ?? DEFAULT_MAX_FILE_SIZE_MB,
  );
  protected readonly supportOnline = computed(() => this.support.status()?.isOnline ?? false);
  protected readonly supportText = computed(() =>
    describeSupportStatus(this.support.status(), this.clock.now()),
  );
  protected readonly greeting = computed(() => {
    const firstName = this.authStore.user()?.fullName.split(' ')[0];
    return firstName ? `Hi ${firstName}, how can we help?` : 'How can we help?';
  });
  protected readonly closedText = computed(() => {
    const summary = this.store()?.summary();
    if (!summary?.closeReason) {
      return 'This chat is closed';
    }
    const when = summary.closedAt ? ` on ${formatFullDateTime(summary.closedAt)}` : '';
    return `${CLOSED_TEXT[summary.closeReason]}${when}.`;
  });

  constructor() {
    const realtime = inject(ChatRealtimeService);
    const documentTitle = inject(DocumentTitle);
    const viewerId = this.authStore.user()?.id;

    const subscriptions = [
      // A chat started in another tab opens here too.
      realtime.conversationUpdated$
        .pipe(filter((summary) => summary.status === 'Open' && summary.customer.id === viewerId))
        .subscribe((summary) => this.show(summary.id)),
      realtime.connected$.subscribe(() => {
        if (this.phase() !== 'chat') {
          void this.findOpenConversation();
        }
      }),
    ];

    effect(() => documentTitle.setBadge(this.store()?.unseenCount() ?? 0));

    inject(DestroyRef).onDestroy(() => {
      subscriptions.forEach((subscription) => subscription.unsubscribe());
      documentTitle.setBadge(0);
      const store = this.store();
      if (store) {
        this.stores.release(store.conversationId);
      }
    });

    void this.findOpenConversation();
  }

  protected async startChat(): Promise<void> {
    if (this.starting()) {
      return;
    }
    this.starting.set(true);
    try {
      const summary = await firstValueFrom(this.api.startConversation());
      this.show(summary.id);
      this.store()?.applySummary(summary);
    } catch (error) {
      this.toasts.show({ tone: 'danger', title: toApiError(error).message });
    } finally {
      this.starting.set(false);
    }
  }

  protected async confirmClose(): Promise<void> {
    const store = this.store();
    const confirmed = await firstValueFrom(
      this.dialogs.confirm({
        title: 'End this chat?',
        message: "You won't be able to send more messages here. You can start a new chat any time.",
        confirmLabel: 'End chat',
        tone: 'danger',
      }),
    );
    if (!confirmed || !store) {
      return;
    }

    this.closing.set(true);
    try {
      await store.close();
      // The End chat button is gone now; the next step is starting a new chat.
      afterNextRender(() => this.startNewChatButton()?.nativeElement.focus(), {
        injector: this.injector,
      });
    } catch (error) {
      this.toasts.show({ tone: 'danger', title: toApiError(error).message });
    } finally {
      this.closing.set(false);
    }
  }

  protected retry(): void {
    void this.findOpenConversation();
  }

  private async findOpenConversation(): Promise<void> {
    try {
      const page = await firstValueFrom(this.api.getConversations({ status: 'Open', limit: 1 }));
      const open = page.items[0];
      if (open) {
        this.show(open.id);
      } else if (this.phase() !== 'chat') {
        this.phase.set('landing');
      }
    } catch {
      if (this.phase() === 'loading') {
        this.phase.set('error');
      }
    }
  }

  private show(conversationId: string): void {
    const current = this.store();
    if (current?.conversationId !== conversationId) {
      if (current) {
        this.stores.release(current.conversationId);
      }
      this.store.set(this.stores.get(conversationId));
    }
    this.phase.set('chat');
  }
}
