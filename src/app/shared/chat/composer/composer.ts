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
  untracked,
  viewChild,
} from '@angular/core';
import {
  LucideFileText,
  LucideMic,
  LucidePaperclip,
  LucideSendHorizontal,
  LucideTrash2,
  LucideX,
} from '@lucide/angular';
import { Announcer } from '../../../core/a11y/announcer';
import {
  ATTACHMENT_ACCEPT,
  attachmentKind,
  checkAttachment,
  formatFileSize,
  rejectionMessage,
} from '../../../core/chat/attachment-rules';
import { MESSAGE_STORAGE_MAX_LENGTH } from '../../../core/chat/chat-limits';
import { ConversationStore } from '../../../core/chat/conversation-store';
import { ToastService } from '../../../core/notifications/toast-service';
import { formatDuration } from '../../../core/time/format-time';
import { CharCounter } from '../../ui/char-counter/char-counter';
import { IconButton } from '../../ui/icon-button/icon-button';
import { RECORDER_FAILURE_MESSAGES, VoiceRecorder } from '../voice/voice-recorder';
import { WAVEFORM_BARS } from '../voice/waveform';

interface TrayFile {
  readonly id: number;
  readonly file: File;
  readonly kind: 'Image' | 'Document';
  readonly previewUrl: string | null;
}

/** The textarea grows with its content up to this height, then scrolls. */
const MAX_TEXTAREA_HEIGHT_PX = 160;
const MAX_TRAY_FILES = 10;
/** Agents see the counter only once they get close to the storage limit. */
const AGENT_COUNTER_RATIO = 0.8;
/** Held at least this long, the mic records until released ("hold to record"). */
const HOLD_TO_RECORD_MS = 350;
/** Sliding this far left while holding cancels the recording. */
const SWIPE_CANCEL_PX = 80;
/** The countdown turns to a warning colour this close to the voice limit. */
const VOICE_WARNING_SECONDS = 10;

let nextTrayId = 0;
let nextComposerId = 0;

@Component({
  selector: 'lc-composer',
  imports: [
    CharCounter,
    IconButton,
    LucideFileText,
    LucideMic,
    LucidePaperclip,
    LucideSendHorizontal,
    LucideTrash2,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block border-t border-border bg-surface px-3 pb-3 pt-2.5 sm:px-4' },
  templateUrl: './composer.html',
})
export class Composer {
  readonly store = input.required<ConversationStore>();
  /** The customer's character limit; null for agents, who get the storage limit. */
  readonly maxLength = input<number | null>(null);
  /** The customer's voice note limit in seconds; null for agents. */
  readonly maxVoiceSeconds = input<number | null>(null);
  readonly maxFileSizeMb = input.required<number>();
  readonly placeholder = input('Write a message…');

  private readonly toasts = inject(ToastService);
  private readonly announcer = inject(Announcer);
  private readonly textarea = viewChild<ElementRef<HTMLTextAreaElement>>('textarea');

  protected readonly helpId = `lc-composer-help-${nextComposerId++}`;
  protected readonly accept = ATTACHMENT_ACCEPT;
  protected readonly canRecord = VoiceRecorder.isSupported();
  protected readonly tray = signal<readonly TrayFile[]>([]);
  protected readonly recorder = new VoiceRecorder((elapsed) => this.stopAtLimit(elapsed));

  protected readonly draft = computed(() => this.store().draft());
  protected readonly length = computed(() => this.draft().length);
  protected readonly limit = computed(() => this.maxLength() ?? MESSAGE_STORAGE_MAX_LENGTH);
  protected readonly overLimit = computed(() => this.length() > this.limit());
  protected readonly showCounter = computed(
    () => this.maxLength() !== null || this.length() >= this.limit() * AGENT_COUNTER_RATIO,
  );
  protected readonly hasContent = computed(
    () => this.draft().trim().length > 0 || this.tray().length > 0,
  );
  protected readonly canSend = computed(() => this.hasContent() && !this.overLimit());
  protected readonly isRecording = computed(() => this.recorder.state() !== 'idle');
  /** The right-hand button: send when there is something to send, otherwise the microphone. */
  protected readonly micMode = computed(
    () => this.isRecording() || (!this.hasContent() && this.canRecord),
  );
  protected readonly recordingLevels = computed(() => {
    const levels = this.recorder.levels();
    return [...Array<number>(Math.max(0, WAVEFORM_BARS - levels.length)).fill(0), ...levels];
  });
  protected readonly elapsedLabel = computed(() =>
    formatDuration(Math.floor(this.recorder.elapsedSeconds())),
  );
  protected readonly remainingSeconds = computed(() => {
    const max = this.maxVoiceSeconds();
    return max === null ? null : Math.max(0, Math.ceil(max - this.recorder.elapsedSeconds()));
  });
  protected readonly remainingWarning = computed(
    () => (this.remainingSeconds() ?? Number.POSITIVE_INFINITY) <= VOICE_WARNING_SECONDS,
  );

  private pressStartedAt: number | null = null;
  private pressStartX = 0;
  private suppressNextClick = false;

  constructor() {
    // Each conversation keeps its own draft: resize when switching between them or after sending.
    afterRenderEffect(() => {
      this.draft();
      this.resize();
    });

    effect(() => {
      this.store();
      untracked(() => {
        this.recorder.cancel();
        this.clearTray();
      });
    });

    inject(DestroyRef).onDestroy(() => {
      this.recorder.cancel();
      this.clearTray();
    });
  }

  focus(): void {
    this.textarea()?.nativeElement.focus();
  }

  /** Adds files from the picker, a drop or a paste, refusing the ones the server would refuse. */
  addFiles(files: Iterable<File>): void {
    const accepted: TrayFile[] = [];
    for (const file of files) {
      const rejection = checkAttachment(file, this.maxFileSizeMb());
      const kind = attachmentKind(file.name);
      if (rejection || !kind) {
        this.toasts.show({
          tone: 'danger',
          title: `${file.name} can't be sent`,
          message: rejectionMessage(rejection ?? 'type', this.maxFileSizeMb()),
        });
        continue;
      }
      accepted.push({
        id: nextTrayId++,
        file,
        kind,
        previewUrl: kind === 'Image' ? URL.createObjectURL(file) : null,
      });
    }

    const room = MAX_TRAY_FILES - this.tray().length;
    if (accepted.length > room) {
      accepted.slice(room).forEach(revokePreview);
      this.toasts.show({
        tone: 'warning',
        title: `You can send up to ${MAX_TRAY_FILES} files at a time.`,
      });
    }
    if (room > 0 && accepted.length > 0) {
      this.tray.update((tray) => [...tray, ...accepted.slice(0, room)]);
      this.announcer.announce(
        `${Math.min(accepted.length, room)} file(s) ready to send. Press Enter to send.`,
      );
      this.focus();
    }
  }

  protected removeFromTray(item: TrayFile): void {
    revokePreview(item);
    this.tray.update((tray) => tray.filter((candidate) => candidate.id !== item.id));
    this.focus();
  }

  protected fileSize(file: File): string {
    return formatFileSize(file.size);
  }

  protected onInput(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.store().draft.set(value);
    if (value.trim()) {
      this.store().notifyTyping();
    } else {
      this.store().stopTyping();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      this.send();
    }
  }

  protected onPaste(event: ClipboardEvent): void {
    const files = Array.from(event.clipboardData?.files ?? []);
    if (files.length > 0) {
      event.preventDefault();
      this.addFiles(files);
    }
  }

  protected onPicked(input: HTMLInputElement): void {
    this.addFiles(Array.from(input.files ?? []));
    input.value = '';
  }

  protected send(): void {
    if (!this.canSend()) {
      if (this.overLimit()) {
        this.announcer.announce(`Your message is over the ${this.limit()} character limit.`);
      }
      return;
    }

    const store = this.store();
    const text = this.draft().trim();
    if (text) {
      store.sendText(text);
    }
    for (const item of this.tray()) {
      store.sendFile(item.file, item.kind);
    }

    store.draft.set('');
    this.clearTray();
    this.focus();
  }

  // The action button records on a long press (released to send, slid left to cancel) or toggles
  // recording on a click, so it works with a mouse, touch and the keyboard alike.

  protected onActionPointerDown(event: PointerEvent): void {
    if (!this.micMode() || this.isRecording() || event.button !== 0) {
      return;
    }
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    // Event times, not handler times: a busy main thread must not turn a click into a hold.
    this.pressStartedAt = event.timeStamp;
    this.pressStartX = event.clientX;
    void this.startRecording();
  }

  protected onActionPointerMove(event: PointerEvent): void {
    if (this.pressStartedAt !== null && event.clientX - this.pressStartX < -SWIPE_CANCEL_PX) {
      this.pressStartedAt = null;
      this.cancelRecording();
    }
  }

  protected onActionPointerUp(event: PointerEvent): void {
    if (this.pressStartedAt === null) {
      return;
    }
    const held = event.timeStamp - this.pressStartedAt >= HOLD_TO_RECORD_MS;
    this.pressStartedAt = null;
    this.suppressNextClick = true;
    if (held) {
      void this.finishRecording();
    }
  }

  /** The browser took the pointer (a scroll, a permission prompt): keep recording, by click. */
  protected onActionPointerCancel(): void {
    this.pressStartedAt = null;
  }

  protected onActionClick(): void {
    if (this.suppressNextClick) {
      this.suppressNextClick = false;
      return;
    }
    if (!this.micMode()) {
      this.send();
    } else if (this.isRecording()) {
      void this.finishRecording();
    } else {
      void this.startRecording();
    }
  }

  protected cancelRecording(): void {
    this.recorder.cancel();
    this.announcer.announce('Recording cancelled');
  }

  protected onRecordingKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.isRecording()) {
      event.preventDefault();
      this.cancelRecording();
    }
  }

  private async startRecording(): Promise<void> {
    this.store().stopTyping();
    const failure = await this.recorder.start();
    if (failure) {
      this.pressStartedAt = null;
      this.toasts.show({
        tone: 'warning',
        title: 'Microphone unavailable',
        message: RECORDER_FAILURE_MESSAGES[failure],
      });
    } else if (this.recorder.state() === 'recording') {
      this.announcer.announce('Recording. Press the send button to send, Escape to cancel.');
    }
  }

  private async finishRecording(): Promise<void> {
    const note = await this.recorder.finish(this.maxVoiceSeconds());
    if (note) {
      this.store().sendVoice(note);
    } else {
      this.announcer.announce('Recording too short, not sent');
    }
  }

  private stopAtLimit(elapsedSeconds: number): void {
    const max = this.maxVoiceSeconds();
    if (max !== null && elapsedSeconds >= max) {
      this.pressStartedAt = null;
      void this.finishRecording();
      this.toasts.show({
        tone: 'info',
        title: 'Voice message sent',
        message: `Voice messages can be up to ${formatDuration(max)} long.`,
      });
    }
  }

  private resize(): void {
    const element = this.textarea()?.nativeElement;
    if (!element) {
      return;
    }
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, MAX_TEXTAREA_HEIGHT_PX)}px`;
  }

  private clearTray(): void {
    this.tray().forEach(revokePreview);
    this.tray.set([]);
  }
}

function revokePreview(item: TrayFile): void {
  if (item.previewUrl) {
    URL.revokeObjectURL(item.previewUrl);
  }
}
