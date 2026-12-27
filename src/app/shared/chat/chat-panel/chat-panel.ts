import { ChangeDetectionStrategy, Component, Directive, input, viewChild } from '@angular/core';
import { LucideUpload } from '@lucide/angular';
import { ConversationStore } from '../../../core/chat/conversation-store';
import { FileDrop } from '../attachments/file-drop';
import { Composer } from '../composer/composer';
import { MessageList } from '../message-list/message-list';

/** Projected above the messages. */
@Directive({ selector: '[lcChatPanelHeader]' })
export class ChatPanelHeader {}

/** Projected between the messages and the composer, such as the inactivity countdown. */
@Directive({ selector: '[lcChatPanelNotice]' })
export class ChatPanelNotice {}

/** Projected in place of the composer once the conversation is closed. */
@Directive({ selector: '[lcChatPanelClosed]' })
export class ChatPanelClosed {}

/** A conversation: messages, composer and file drop. Customers and agents both use it. */
@Component({
  selector: 'lc-chat-panel',
  imports: [Composer, FileDrop, LucideUpload, MessageList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative flex min-h-0 flex-1 flex-col' },
  template: `
    <ng-content select="[lcChatPanelHeader]" />

    <div
      class="relative flex min-h-0 flex-1 flex-col"
      lcFileDrop
      #drop="lcFileDrop"
      (filesDropped)="store().isOpen() && composer()?.addFiles($event)"
    >
      <lc-message-list
        [store]="store()"
        [peerName]="peerName()"
        [showSenderNames]="showSenderNames()"
        [visible]="visible()"
      />

      <ng-content select="[lcChatPanelNotice]" />

      @if (store().isOpen()) {
        <lc-composer
          [store]="store()"
          [maxLength]="maxLength()"
          [maxVoiceSeconds]="maxVoiceSeconds()"
          [maxFileSizeMb]="maxFileSizeMb()"
        />
      } @else if (store().loadState() === 'ready') {
        <ng-content select="[lcChatPanelClosed]" />
      }

      @if (drop.dragging() && store().isOpen()) {
        <div
          class="pointer-events-none absolute inset-2 z-10 grid animate-fade-in place-items-center rounded-xl border-2 border-dashed border-accent bg-surface/90 backdrop-blur-sm"
        >
          <div class="flex flex-col items-center gap-2 text-accent-text">
            <svg lucideUpload [size]="24" />
            <p class="text-base font-medium">Drop files to send</p>
            <p class="text-xs text-fg-muted">Up to {{ maxFileSizeMb() }} MB each</p>
          </div>
        </div>
      }
    </div>
  `,
})
export class ChatPanel {
  readonly store = input.required<ConversationStore>();
  readonly peerName = input.required<string>();
  readonly showSenderNames = input(false);
  readonly visible = input(true);
  readonly maxLength = input<number | null>(null);
  readonly maxVoiceSeconds = input<number | null>(null);
  readonly maxFileSizeMb = input.required<number>();

  protected readonly composer = viewChild(Composer);
}
