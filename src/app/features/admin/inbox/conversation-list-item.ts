import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ConversationSummary, MessagePreview } from '../../../core/chat/chat.models';
import { Clock } from '../../../core/time/clock';
import { formatFullDateTime, formatShortAge } from '../../../core/time/format-time';
import { Avatar } from '../../../shared/ui/avatar/avatar';

const ATTACHMENT_LABELS: Readonly<Record<string, string>> = {
  Image: 'Image',
  Document: 'Document',
  Voice: 'Voice message',
};

/** Unread counts above this show as "99+". */
const MAX_BADGE_COUNT = 99;

@Component({
  selector: 'lc-conversation-list-item',
  imports: [Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @let item = conversation();
    <div class="flex items-start gap-3">
      <lc-avatar
        [name]="item.customer.fullName"
        [presence]="item.customer.isOnline ? 'online' : 'offline'"
        aria-hidden="true"
      />
      <div class="min-w-0 flex-1">
        <div class="flex items-baseline gap-2">
          <p class="min-w-0 flex-1 truncate text-base" [class.font-semibold]="unread()">
            {{ item.customer.fullName }}
          </p>
          <time
            class="shrink-0 text-xs tabular-nums"
            [class]="unread() ? 'font-medium text-accent-text' : 'text-fg-subtle'"
            [attr.datetime]="item.lastMessageAt"
            [title]="fullTime()"
            >{{ age() }}</time
          >
        </div>
        <div class="mt-0.5 flex items-center gap-2">
          <p
            class="min-w-0 flex-1 truncate text-sm"
            [class]="unread() ? 'text-fg' : 'text-fg-muted'"
          >
            {{ preview() }}
          </p>
          @if (unread()) {
            <span
              class="grid h-5 min-w-5 shrink-0 animate-scale-in place-items-center rounded-full bg-accent px-1.5 text-xs font-semibold tabular-nums text-accent-fg"
            >
              {{ badge() }}
              <span class="sr-only">unread</span>
            </span>
          }
        </div>
      </div>
    </div>
  `,
})
export class ConversationListItem {
  readonly conversation = input.required<ConversationSummary>();

  private readonly clock = inject(Clock);

  protected readonly unread = computed(() => this.conversation().unreadCount > 0);
  protected readonly badge = computed(() => {
    const count = this.conversation().unreadCount;
    return count > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(count);
  });
  protected readonly age = computed(() =>
    formatShortAge(this.conversation().lastMessageAt, this.clock.now()),
  );
  protected readonly fullTime = computed(() =>
    formatFullDateTime(this.conversation().lastMessageAt),
  );
  protected readonly preview = computed(() => describePreview(this.conversation().lastMessage));
}

function describePreview(message: MessagePreview | null): string {
  if (!message) {
    return 'No messages yet';
  }
  const content = ATTACHMENT_LABELS[message.type] ?? message.text ?? '';
  return message.senderRole === 'Admin' ? `You: ${content}` : content;
}
