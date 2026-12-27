import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { LucideImageOff } from '@lucide/angular';
import { AttachmentLoader } from '../../../core/chat/attachment-loader';
import { ChatMessage } from '../../../core/chat/chat-message';

interface ImageSource {
  readonly id: string | null;
  readonly file: Blob | null;
}

/**
 * A fixed-size thumbnail that starts blurred and sharpens once the image has loaded. While the
 * file is still uploading it shows the local copy.
 */
@Component({
  selector: 'lc-image-attachment',
  imports: [LucideImageOff],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <button
      type="button"
      class="relative block h-44 w-60 max-w-full overflow-hidden rounded-xl bg-surface-subtle ring-1 ring-inset ring-border"
      [attr.aria-label]="'Open image ' + (message().attachment?.fileName ?? '')"
      [disabled]="!url() || failed()"
      (click)="opened.emit()"
    >
      @if (url(); as src) {
        <img
          [src]="src"
          alt=""
          class="size-full object-cover transition-[filter,opacity,transform] duration-500 ease-out"
          [class]="loaded() ? 'scale-100 opacity-100 blur-0' : 'scale-105 opacity-70 blur-lg'"
          (load)="loaded.set(true)"
          (error)="failed.set(true)"
        />
      }
      @if (failed()) {
        <span class="absolute inset-0 grid place-items-center gap-1 text-fg-subtle">
          <span class="flex flex-col items-center gap-1 text-xs">
            <svg lucideImageOff [size]="20" />
            Image unavailable
          </span>
        </span>
      } @else if (!loaded()) {
        <span class="lc-shimmer absolute inset-0 animate-shimmer opacity-60"></span>
      }
    </button>
  `,
})
export class ImageAttachment {
  readonly message = input.required<ChatMessage>();
  readonly opened = output<void>();

  private readonly loader = inject(AttachmentLoader);
  protected readonly url = signal<string | null>(null);
  protected readonly loaded = signal(false);
  protected readonly failed = signal(false);

  private readonly source = computed<ImageSource>(
    () => ({ id: this.message().id, file: this.message().outgoing?.file ?? null }),
    { equal: (first, second) => first.id === second.id && first.file === second.file },
  );

  constructor() {
    let localUrl: string | null = null;
    const revokeLocal = (): void => {
      if (localUrl) {
        URL.revokeObjectURL(localUrl);
        localUrl = null;
      }
    };

    effect(() => {
      const { id, file } = this.source();
      untracked(() => {
        if (id) {
          this.loader.load(id).then(
            (url) => {
              this.url.set(url);
              revokeLocal();
            },
            () => this.failed.set(true),
          );
        } else if (file && !localUrl) {
          localUrl = URL.createObjectURL(file);
          this.url.set(localUrl);
        }
      });
    });

    inject(DestroyRef).onDestroy(revokeLocal);
  }
}
