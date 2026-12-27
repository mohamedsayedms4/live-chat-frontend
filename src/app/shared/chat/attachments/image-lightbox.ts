import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { LucideChevronLeft, LucideChevronRight, LucideDownload, LucideX } from '@lucide/angular';
import { AttachmentLoader } from '../../../core/chat/attachment-loader';
import { ChatMessage } from '../../../core/chat/chat-message';
import { formatFullDateTime } from '../../../core/time/format-time';
import { IconButton } from '../../ui/icon-button/icon-button';
import { DIALOG_LABEL_IDS } from '../../ui/dialog/dialog-shell';

export interface ImageLightboxData {
  readonly images: readonly ChatMessage[];
  readonly index: number;
}

/** A full-size image viewer: arrow keys move between the chat's images, Escape closes it. */
@Component({
  selector: 'lc-image-lightbox',
  imports: [IconButton, LucideChevronLeft, LucideChevronRight, LucideDownload, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-6xl flex-col overflow-hidden rounded-xl bg-surface-raised shadow-overlay',
    '(keydown.arrowleft)': 'move(-1)',
    '(keydown.arrowright)': 'move(1)',
  },
  template: `
    <header class="flex items-center gap-3 border-b border-border px-4 py-2.5">
      <div class="min-w-0 flex-1">
        <h2 [attr.id]="labelIds?.title ?? null" class="truncate text-base">
          {{ current().attachment?.fileName }}
        </h2>
        <p [attr.id]="labelIds?.description ?? null" class="truncate text-xs text-fg-muted">
          {{ position() }} · {{ current().senderName ?? 'You' }} · {{ sentAt() }}
        </p>
      </div>
      @if (url(); as href) {
        <a
          lcIconButton
          label="Download image"
          [href]="href"
          [attr.download]="current().attachment?.fileName"
        >
          <svg lucideDownload />
        </a>
      }
      <button lcIconButton label="Close" (click)="close()"><svg lucideX /></button>
    </header>

    <div class="relative grid min-h-0 flex-1 place-items-center bg-canvas p-4">
      @if (url(); as src) {
        <img
          [src]="src"
          [alt]="current().attachment?.fileName ?? 'Image'"
          class="max-h-full max-w-full animate-fade-in rounded-md object-contain"
        />
      } @else {
        <span class="lc-shimmer block size-64 animate-shimmer rounded-lg"></span>
      }

      @if (images.length > 1) {
        <button
          lcIconButton
          variant="outline"
          label="Previous image"
          class="absolute left-3 top-1/2 -translate-y-1/2 rounded-full"
          [disabled]="index() === 0"
          (click)="move(-1)"
        >
          <svg lucideChevronLeft />
        </button>
        <button
          lcIconButton
          variant="outline"
          label="Next image"
          class="absolute right-3 top-1/2 -translate-y-1/2 rounded-full"
          [disabled]="index() === images.length - 1"
          (click)="move(1)"
        >
          <svg lucideChevronRight />
        </button>
      }
    </div>
  `,
})
export class ImageLightbox {
  private readonly data = inject<ImageLightboxData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef);
  private readonly loader = inject(AttachmentLoader);
  protected readonly labelIds = inject(DIALOG_LABEL_IDS, { optional: true });

  protected readonly images = this.data.images.filter((image) => image.id !== null);
  protected readonly index = signal(
    Math.max(
      0,
      this.images.findIndex((image) => image.key === this.data.images[this.data.index]?.key),
    ),
  );
  protected readonly current = computed(() => this.images[this.index()]);
  protected readonly url = signal<string | null>(null);
  protected readonly position = computed(() => `${this.index() + 1} of ${this.images.length}`);
  protected readonly sentAt = computed(() => formatFullDateTime(this.current().sentAt));

  constructor() {
    effect(() => {
      const id = this.current().id;
      untracked(() => {
        this.url.set(null);
        if (id) {
          this.loader.load(id).then(
            (url) => this.current().id === id && this.url.set(url),
            () => undefined,
          );
        }
      });
    });
  }

  protected move(step: number): void {
    this.index.update((index) => Math.min(Math.max(index + step, 0), this.images.length - 1));
  }

  protected close(): void {
    this.dialogRef.close();
  }
}
