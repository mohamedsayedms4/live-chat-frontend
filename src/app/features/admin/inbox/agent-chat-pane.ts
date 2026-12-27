import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { LucideArrowLeft, LucideLock } from '@lucide/angular';
import { ChatSettingsStore } from '../../../core/chat/chat-settings-store';
import { CloseReason } from '../../../core/chat/chat.models';
import { ConversationStore } from '../../../core/chat/conversation-store';
import { toApiError } from '../../../core/http/api-error';
import { ToastService } from '../../../core/notifications/toast-service';
import { Clock } from '../../../core/time/clock';
import { formatFullDateTime, formatLastSeen } from '../../../core/time/format-time';
import {
  ChatPanel,
  ChatPanelClosed,
  ChatPanelHeader,
} from '../../../shared/chat/chat-panel/chat-panel';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { Badge } from '../../../shared/ui/badge/badge';
import { Button } from '../../../shared/ui/button/button';
import { DialogService } from '../../../shared/ui/dialog/dialog-service';
import { IconButton } from '../../../shared/ui/icon-button/icon-button';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';

const DEFAULT_MAX_FILE_SIZE_MB = 10;

const CLOSED_BY: Readonly<Record<CloseReason, string>> = {
  ByUser: 'The customer ended this chat',
  ByAdmin: 'An agent closed this chat',
  Inactivity: 'Closed after the customer stopped replying',
};

/** One open chat in the agent's inbox: who it is with, the messages, and closing it. */
@Component({
  selector: 'lc-agent-chat-pane',
  imports: [
    Avatar,
    Badge,
    Button,
    ChatPanel,
    ChatPanelClosed,
    ChatPanelHeader,
    IconButton,
    LucideArrowLeft,
    LucideLock,
    Skeleton,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col bg-surface' },
  template: `
    <lc-chat-panel
      [store]="store()"
      [peerName]="customerName()"
      [visible]="visible()"
      [maxFileSizeMb]="maxFileSizeMb()"
    >
      <header
        lcChatPanelHeader
        class="flex min-h-16 items-center gap-3 border-b border-border px-3 py-2.5 sm:px-4"
      >
        <button lcIconButton label="Back to conversations" class="md:hidden" (click)="back.emit()">
          <svg lucideArrowLeft />
        </button>
        @if (store().summary(); as summary) {
          <lc-avatar
            [name]="summary.customer.fullName"
            [presence]="summary.customer.isOnline ? 'online' : 'offline'"
            aria-hidden="true"
          />
          <div class="min-w-0 flex-1">
            <h2 class="flex items-center gap-2 text-base">
              <span class="truncate">{{ summary.customer.fullName }}</span>
              @if (summary.status === 'Closed') {
                <lc-badge>Closed</lc-badge>
              }
            </h2>
            <p class="truncate text-sm text-fg-muted">
              <span [class.text-success-text]="summary.customer.isOnline">{{
                presenceText()
              }}</span>
              · {{ summary.customer.email }}
            </p>
          </div>
          @if (summary.status === 'Open') {
            <button
              lcButton
              variant="secondary"
              size="sm"
              [loading]="closing()"
              (click)="confirmClose()"
            >
              Close chat
            </button>
          }
        } @else {
          <lc-skeleton shape="circle" class="size-10" />
          <div class="flex-1 space-y-2">
            <lc-skeleton class="w-32" />
            <lc-skeleton class="w-48" />
          </div>
        }
      </header>

      <div
        lcChatPanelClosed
        class="flex items-center gap-3 border-t border-border bg-surface-subtle px-4 py-3.5"
        role="status"
      >
        <span
          class="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-fg-muted shadow-xs"
        >
          <svg lucideLock [size]="14" />
        </span>
        <p class="text-sm text-fg-muted">{{ closedText() }}. This conversation is read-only.</p>
      </div>
    </lc-chat-panel>
  `,
})
export class AgentChatPane {
  readonly store = input.required<ConversationStore>();
  readonly visible = input(true);
  readonly back = output<void>();

  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly clock = inject(Clock);
  private readonly settings = inject(ChatSettingsStore).settings;

  protected readonly closing = signal(false);
  protected readonly maxFileSizeMb = computed(
    () => this.settings()?.maxFileSizeMb ?? DEFAULT_MAX_FILE_SIZE_MB,
  );
  protected readonly customerName = computed(
    () => this.store().summary()?.customer.fullName ?? 'Customer',
  );
  protected readonly presenceText = computed(() => {
    const customer = this.store().summary()?.customer;
    if (!customer || customer.isOnline) {
      return 'Online';
    }
    return customer.lastSeenAt
      ? `Last seen ${formatLastSeen(customer.lastSeenAt, this.clock.now())}`
      : 'Offline';
  });
  protected readonly closedText = computed(() => {
    const summary = this.store().summary();
    const reason = summary?.closeReason ? CLOSED_BY[summary.closeReason] : 'This chat is closed';
    return summary?.closedAt ? `${reason} on ${formatFullDateTime(summary.closedAt)}` : reason;
  });

  protected async confirmClose(): Promise<void> {
    const store = this.store();
    const confirmed = await firstValueFrom(
      this.dialogs.confirm({
        title: `Close the chat with ${this.customerName()}?`,
        message: 'They will see that the chat was closed and can start a new one.',
        confirmLabel: 'Close chat',
        tone: 'danger',
      }),
    );
    if (!confirmed) {
      return;
    }

    this.closing.set(true);
    try {
      await store.close();
      this.toasts.show({ tone: 'success', title: 'Chat closed' });
      this.focusMessages();
    } catch (error) {
      this.toasts.show({ tone: 'danger', title: toApiError(error).message });
    } finally {
      this.closing.set(false);
    }
  }

  /** The Close button is gone once the chat is closed, so keyboard focus moves to the messages. */
  private focusMessages(): void {
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>('[role="log"]')?.focus(),
      { injector: this.injector },
    );
  }
}
