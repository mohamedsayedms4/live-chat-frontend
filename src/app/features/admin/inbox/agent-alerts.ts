import { DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { filter } from 'rxjs/operators';
import { PageActivity } from '../../../core/browser/page-activity';
import { MessageDto } from '../../../core/chat/chat.models';
import { ChatRealtimeService } from '../../../core/realtime/chat-realtime';

export type NotificationAccess = NotificationPermission | 'unsupported';

const MUTED_STORAGE_KEY = 'lc-inbox-muted';
const NOTIFICATION_PREVIEW_LENGTH = 120;
const CHIME_NOTES_HZ = [880, 1320] as const;
const CHIME_NOTE_SECONDS = 0.12;
const CHIME_VOLUME = 0.08;
const CHIME_ATTACK_SECONDS = 0.01;
/** Exponential ramps can't reach zero; this is inaudible. */
const SILENT_GAIN = 0.0001;
/** Enough to recognise a message announced twice (a retried send) without growing for ever. */
const REMEMBERED_MESSAGES = 200;

const ATTACHMENT_PREVIEW: Readonly<Record<string, string>> = {
  Image: 'Sent an image',
  Document: 'Sent a document',
  Voice: 'Sent a voice message',
};

/**
 * Tells the agent about customer messages they can't see: a short chime unless the chat is on
 * screen, and a system notification while the tab is hidden (only once they allowed it).
 */
@Injectable()
export class AgentAlerts {
  private readonly pageActivity = inject(PageActivity);
  private readonly window = inject(DOCUMENT).defaultView;
  private audioContext: AudioContext | null = null;
  private readonly alertedIds = new Set<string>();

  readonly muted = signal(this.readMuted());
  readonly notificationAccess = signal<NotificationAccess>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );
  /** The chats currently on screen; set by the inbox page. */
  readonly visibleConversationIds = signal<readonly string[]>([]);

  /** Called when the agent clicks a system notification. */
  onNotificationClick: (conversationId: string) => void = () => undefined;

  constructor() {
    const subscription = inject(ChatRealtimeService)
      .messageReceived$.pipe(filter((message) => message.senderRole === 'User'))
      .subscribe((message) => this.alert(message));

    inject(DestroyRef).onDestroy(() => {
      subscription.unsubscribe();
      void this.audioContext?.close();
    });
  }

  toggleMuted(): void {
    this.muted.update((muted) => !muted);
    this.window?.localStorage.setItem(MUTED_STORAGE_KEY, String(this.muted()));
  }

  async requestNotifications(): Promise<void> {
    if (typeof Notification === 'undefined') {
      return;
    }
    this.notificationAccess.set(await Notification.requestPermission());
  }

  private alert(message: MessageDto): void {
    if (!this.rememberFirstSight(message.id)) {
      return;
    }

    const onScreen =
      this.pageActivity.isActive() &&
      this.visibleConversationIds().includes(message.conversationId);
    if (onScreen) {
      return;
    }

    if (!this.muted()) {
      this.chime();
    }
    if (!this.pageActivity.isVisible() && this.notificationAccess() === 'granted') {
      this.notify(message);
    }
  }

  private rememberFirstSight(messageId: string): boolean {
    if (this.alertedIds.has(messageId)) {
      return false;
    }
    this.alertedIds.add(messageId);
    if (this.alertedIds.size > REMEMBERED_MESSAGES) {
      const oldest = this.alertedIds.values().next().value;
      if (oldest !== undefined) {
        this.alertedIds.delete(oldest);
      }
    }
    return true;
  }

  private notify(message: MessageDto): void {
    const body =
      message.type === 'Text'
        ? (message.text ?? '').slice(0, NOTIFICATION_PREVIEW_LENGTH)
        : (ATTACHMENT_PREVIEW[message.type] ?? 'New message');
    const notification = new Notification(message.senderName ?? 'New message', {
      body,
      tag: message.conversationId,
    });
    notification.onclick = () => {
      this.window?.focus();
      this.onNotificationClick(message.conversationId);
      notification.close();
    };
  }

  /** Two soft notes made with Web Audio, so there is no sound file to ship. */
  private chime(): void {
    try {
      this.audioContext ??= new AudioContext();
      const context = this.audioContext;
      void context.resume();
      CHIME_NOTES_HZ.forEach((frequency, index) => {
        const start = context.currentTime + index * CHIME_NOTE_SECONDS;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(CHIME_VOLUME, start + CHIME_ATTACK_SECONDS);
        gain.gain.exponentialRampToValueAtTime(SILENT_GAIN, start + CHIME_NOTE_SECONDS * 2);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(start);
        oscillator.stop(start + CHIME_NOTE_SECONDS * 2);
      });
    } catch {
      // Sound is a nicety; the badge and the list still show the message.
    }
  }

  private readMuted(): boolean {
    try {
      return this.window?.localStorage.getItem(MUTED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }
}
