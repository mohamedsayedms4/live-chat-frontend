import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideRotateCw, LucideX } from '@lucide/angular';
import { deliveryState } from '../../../core/chat/chat-message';
import { formatClockTime, formatFullDateTime } from '../../../core/time/format-time';
import { Avatar } from '../../ui/avatar/avatar';
import { DocumentAttachment } from '../attachments/document-attachment';
import { ImageAttachment } from '../attachments/image-attachment';
import { MessageRow } from '../message-list/message-rows';
import { VoicePlayer } from '../voice/voice-player';
import { MessageTicks } from './message-ticks';

const PERCENT = 100;

@Component({
  selector: 'lc-message-bubble',
  imports: [
    Avatar,
    DocumentAttachment,
    ImageAttachment,
    LucideRotateCw,
    LucideX,
    MessageTicks,
    VoicePlayer,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'group flex animate-enter items-end gap-2',
    '[class.justify-end]': 'row().own',
    '[class.mt-3]': 'row().startsGroup',
    '[class.mt-0.5]': '!row().startsGroup',
  },
  template: `
    @let message = row().message;
    @if (!row().own) {
      @if (row().endsGroup) {
        <lc-avatar [name]="message.senderName ?? 'Support'" size="xs" aria-hidden="true" />
      } @else {
        <span class="w-6 shrink-0" aria-hidden="true"></span>
      }
    }

    @if (row().own && !row().endsGroup) {
      <time
        class="self-center text-xs text-fg-subtle opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
        [attr.datetime]="message.sentAt"
        [title]="fullTime()"
        >{{ time() }}</time
      >
    }

    <div class="flex min-w-0 max-w-[78%] flex-col" [class.items-end]="row().own">
      @if (showSenderName() && row().startsGroup && !row().own) {
        <p class="mb-1 px-1 text-xs font-medium text-fg-muted">{{ message.senderName }}</p>
      }

      <div class="relative">
        @switch (message.type) {
          @case ('Image') {
            <lc-image-attachment [message]="message" (opened)="openImage.emit()" />
          }
          @case ('Document') {
            <lc-document-attachment [message]="message" [own]="row().own" />
          }
          @case ('Voice') {
            <lc-voice-player [message]="message" [own]="row().own" />
          }
          @default {
            <!-- textContent keeps the text exactly as typed: no template whitespace under pre-wrap. -->
            <p
              class="whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-base [overflow-wrap:anywhere]"
              [class]="bubbleClasses()"
              [textContent]="message.text"
            ></p>
          }
        }

        @if (uploadPercent(); as percent) {
          <div
            class="absolute inset-x-2 bottom-2 flex items-center gap-2 rounded-lg bg-surface-raised/95 px-2 py-1.5 shadow-raised"
          >
            <div
              class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-subtle"
              role="progressbar"
              aria-label="Upload progress"
              [attr.aria-valuenow]="percent"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <div
                class="h-full rounded-full bg-accent transition-[width] duration-200"
                [style.width.%]="percent"
              ></div>
            </div>
            <span class="w-8 text-right text-xs tabular-nums text-fg-muted">{{ percent }}%</span>
            <button
              type="button"
              class="grid size-6 place-items-center rounded-full text-fg-muted hover:bg-surface-hover hover:text-fg"
              aria-label="Cancel upload"
              (click)="discard.emit()"
            >
              <svg lucideX [size]="14" />
            </button>
          </div>
        }
      </div>

      @if (state() === 'failed') {
        <p
          class="mt-1 flex flex-wrap items-center justify-end gap-x-2 px-1 text-xs text-danger-text"
        >
          <lc-message-ticks state="failed" />
          <span>{{ message.outgoing?.error ?? 'Not sent' }}</span>
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded font-medium underline-offset-2 hover:underline"
            (click)="retry.emit()"
          >
            <svg lucideRotateCw [size]="12" /> Retry
          </button>
          <button
            type="button"
            class="rounded font-medium text-fg-muted underline-offset-2 hover:underline"
            (click)="discard.emit()"
          >
            Discard
          </button>
        </p>
      } @else if (row().endsGroup) {
        <p class="mt-1 flex items-center gap-1 px-1 text-xs text-fg-subtle">
          <time [attr.datetime]="message.sentAt" [title]="fullTime()">{{ time() }}</time>
          @if (row().own) {
            <lc-message-ticks [state]="state()" />
          }
        </p>
      }
    </div>

    @if (!row().own && !row().endsGroup) {
      <time
        class="self-center text-xs text-fg-subtle opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
        [attr.datetime]="message.sentAt"
        [title]="fullTime()"
        >{{ time() }}</time
      >
    }
  `,
})
export class MessageBubble {
  readonly row = input.required<MessageRow>();
  readonly showSenderName = input(false);

  readonly retry = output<void>();
  readonly discard = output<void>();
  readonly openImage = output<void>();

  protected readonly state = computed(() => deliveryState(this.row().message));
  protected readonly time = computed(() => formatClockTime(this.row().message.sentAt));
  protected readonly fullTime = computed(() => formatFullDateTime(this.row().message.sentAt));

  /** The corner next to the sender's side is tighter, and so is the top one inside a group. */
  protected readonly bubbleClasses = computed(() => {
    const { own, startsGroup } = this.row();
    if (own) {
      return `bg-accent text-accent-fg rounded-br-md ${startsGroup ? '' : 'rounded-tr-md'}`;
    }
    return `bg-surface-subtle text-fg rounded-bl-md ${startsGroup ? '' : 'rounded-tl-md'}`;
  });

  /** 1–100 while an attachment uploads; null otherwise. */
  protected readonly uploadPercent = computed(() => {
    const outgoing = this.row().message.outgoing;
    if (outgoing?.status !== 'sending' || outgoing.progress === null) {
      return null;
    }
    return Math.max(1, Math.round(outgoing.progress * PERCENT));
  });
}
