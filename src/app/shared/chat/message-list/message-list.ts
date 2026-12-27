import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { LucideArrowDown } from '@lucide/angular';
import { PageActivity } from '../../../core/browser/page-activity';
import { ChatMessage, isIncoming } from '../../../core/chat/chat-message';
import { ConversationStore } from '../../../core/chat/conversation-store';
import { Clock } from '../../../core/time/clock';
import { formatClockTime } from '../../../core/time/format-time';
import { DialogService } from '../../ui/dialog/dialog-service';
import { Skeleton } from '../../ui/skeleton/skeleton';
import { Spinner } from '../../ui/spinner/spinner';
import { ImageLightbox, ImageLightboxData } from '../attachments/image-lightbox';
import { MessageBubble } from '../message-bubble/message-bubble';
import { TypingIndicator } from '../typing-indicator/typing-indicator';
import { buildChatRows } from './message-rows';

/** Within this distance of the end, the list counts as "at the bottom" and follows new messages. */
const BOTTOM_THRESHOLD_PX = 80;
/** Older messages start loading this close to the top. */
const LOAD_OLDER_THRESHOLD_PX = 160;
const SKELETON_ROWS = [
  { own: false, width: 'w-48' },
  { own: true, width: 'w-64' },
  { own: false, width: 'w-56' },
  { own: true, width: 'w-40' },
] as const;

/**
 * The conversation's messages. It sticks to the bottom while the reader is there, never moves
 * under someone reading history (a pill counts what arrived instead), keeps its place when older
 * messages load above, and marks messages seen only while they are actually on screen.
 */
@Component({
  selector: 'lc-message-list',
  imports: [LucideArrowDown, MessageBubble, Skeleton, Spinner, TypingIndicator],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative flex min-h-0 flex-1 flex-col' },
  template: `
    <div
      #scroller
      class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 sm:px-5"
      role="log"
      aria-label="Messages"
      [attr.aria-busy]="store().loadState() === 'loading' || store().loadingOlder()"
      tabindex="0"
      (scroll)="onScroll()"
    >
      <div #content class="flex min-h-full flex-col justify-end">
        @if (store().loadState() === 'loading') {
          <div class="space-y-3 py-4">
            @for (row of skeletonRows; track $index) {
              <div class="flex items-end gap-2" [class.justify-end]="row.own">
                @if (!row.own) {
                  <lc-skeleton shape="circle" class="size-6" />
                }
                <lc-skeleton shape="block" class="h-9 rounded-2xl" [class]="row.width" />
              </div>
            }
          </div>
        } @else {
          <div class="flex h-10 items-center justify-center">
            @if (store().loadingOlder()) {
              <lc-spinner class="text-fg-subtle" />
            } @else if (!store().hasMore() && rows().length > 0) {
              <p class="text-xs text-fg-subtle">This is the start of the conversation</p>
            }
          </div>

          @for (row of rows(); track row.key) {
            @switch (row.kind) {
              @case ('day') {
                <div class="sticky top-2 z-[1] my-3 flex justify-center" role="separator">
                  <span
                    class="rounded-full bg-surface px-2.5 py-0.5 text-xs font-medium text-fg-muted shadow-xs ring-1 ring-border"
                    >{{ row.label }}</span
                  >
                </div>
              }
              @case ('system') {
                <div class="my-3 flex animate-enter justify-center">
                  <p
                    class="max-w-[90%] rounded-2xl bg-surface-subtle px-3.5 py-1.5 text-center text-sm text-fg-muted ring-1 ring-inset ring-border sm:max-w-[75%]"
                  >
                    {{ row.message.text }}
                    <time
                      class="ml-1 text-xs text-fg-subtle"
                      [attr.datetime]="row.message.sentAt"
                      >{{ clockTime(row.message) }}</time
                    >
                  </p>
                </div>
              }
              @case ('message') {
                <lc-message-bubble
                  [row]="row"
                  [showSenderName]="showSenderNames()"
                  (retry)="store().retry(row.key)"
                  (discard)="store().discard(row.key)"
                  (openImage)="openImage(row.message)"
                />
              }
            }
          }

          @if (store().peerTyping()) {
            <lc-typing-indicator class="mt-3" [name]="peerName()" />
          }
        }
      </div>
    </div>

    @if (!atBottom() && store().loadState() === 'ready') {
      <button
        type="button"
        class="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 animate-enter items-center gap-1.5 rounded-full border border-border bg-surface-raised px-3 py-1.5 text-sm font-medium text-fg shadow-raised transition-colors duration-150 hover:bg-surface-hover"
        (click)="scrollToBottom(true)"
      >
        <svg lucideArrowDown [size]="14" />
        @if (newCount() > 0) {
          {{ newCount() }} new {{ newCount() === 1 ? 'message' : 'messages' }}
        } @else {
          Jump to latest
        }
      </button>
    }
  `,
})
export class MessageList {
  readonly store = input.required<ConversationStore>();
  /** The other side's name, for the typing indicator. */
  readonly peerName = input.required<string>();
  readonly showSenderNames = input(false);
  /** False while the list is hidden (another tab, another screen): nothing is marked seen. */
  readonly visible = input(true);

  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  private readonly content = viewChild<ElementRef<HTMLElement>>('content');
  private readonly clock = inject(Clock);
  private readonly pageActivity = inject(PageActivity);
  private readonly dialogs = inject(DialogService);

  protected readonly skeletonRows = SKELETON_ROWS;
  protected readonly atBottom = signal(true);
  protected readonly newCount = signal(0);
  protected readonly rows = computed(() =>
    buildChatRows(this.store().messages(), this.store().viewer.role, this.clock.now()),
  );

  private renderedStore: ConversationStore | null = null;
  private firstKey: string | null = null;
  private lastKey: string | null = null;
  private scrollHeight = 0;

  constructor() {
    afterRenderEffect(() => this.followContent(this.store(), this.store().messages()));

    effect(() => {
      const canSee = this.visible() && this.pageActivity.isActive() && this.atBottom();
      this.store().messages();
      if (canSee && this.store().loadState() === 'ready') {
        this.store().markSeen();
      }
    });

    effect((onCleanup) => {
      const content = this.content()?.nativeElement;
      if (!content) {
        return;
      }
      // Images and the typing indicator change the height after render: stay at the bottom.
      const observer = new ResizeObserver(() => {
        if (this.atBottom()) {
          this.scrollToBottom(false);
        }
      });
      observer.observe(content);
      onCleanup(() => observer.disconnect());
    });

    inject(DestroyRef).onDestroy(() => this.store().stopTyping());
  }

  scrollToBottom(smooth: boolean): void {
    const element = this.scroller().nativeElement;
    element.scrollTo({ top: element.scrollHeight, behavior: smooth ? 'smooth' : 'instant' });
    this.newCount.set(0);
  }

  protected onScroll(): void {
    const element = this.scroller().nativeElement;
    const atBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight < BOTTOM_THRESHOLD_PX;
    this.atBottom.set(atBottom);
    if (atBottom) {
      this.newCount.set(0);
    }

    const store = this.store();
    store.scrollTop = atBottom ? null : element.scrollTop;
    if (element.scrollTop < LOAD_OLDER_THRESHOLD_PX) {
      void store.loadOlder();
    }
  }

  protected clockTime(message: ChatMessage): string {
    return formatClockTime(message.sentAt);
  }

  protected openImage(message: ChatMessage): void {
    const images = this.store().images();
    const index = images.findIndex((image) => image.key === message.key);
    if (message.id && index >= 0) {
      this.dialogs.open<ImageLightbox, ImageLightboxData>(ImageLightbox, { images, index });
    }
  }

  /** Runs after each render that changed the messages, to keep the reader's place. */
  private followContent(store: ConversationStore, messages: readonly ChatMessage[]): void {
    const element = this.scroller().nativeElement;
    const firstKey = messages[0]?.key ?? null;
    const lastKey = messages.at(-1)?.key ?? null;

    if (store !== this.renderedStore) {
      this.renderedStore = store;
      this.newCount.set(0);
      this.restore(store, element);
    } else if (lastKey !== this.lastKey) {
      this.followNewMessages(store, messages, element);
    } else if (firstKey !== this.firstKey && this.scrollHeight > 0) {
      // Older messages were added above: keep the same messages in view.
      element.scrollTop += element.scrollHeight - this.scrollHeight;
    }

    if (store.loadState() === 'ready' && element.scrollHeight <= element.clientHeight) {
      void store.loadOlder();
    }

    this.firstKey = firstKey;
    this.lastKey = lastKey;
    this.scrollHeight = element.scrollHeight;
  }

  private restore(store: ConversationStore, element: HTMLElement): void {
    if (store.scrollTop === null) {
      element.scrollTop = element.scrollHeight;
      this.atBottom.set(true);
    } else {
      element.scrollTop = store.scrollTop;
      this.onScroll();
    }
  }

  private followNewMessages(
    store: ConversationStore,
    messages: readonly ChatMessage[],
    element: HTMLElement,
  ): void {
    const previousIndex = messages.findIndex((message) => message.key === this.lastKey);
    const added = messages.slice(previousIndex + 1);
    const sentHere = added.some((message) => message.outgoing !== null);

    if (this.atBottom() || sentHere || this.lastKey === null) {
      this.scrollToBottom(this.lastKey !== null);
      return;
    }

    const incoming = added.filter((message) => isIncoming(message, store.viewer.role)).length;
    this.newCount.update((count) => count + incoming);
  }
}
