import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  LucideDownload,
  LucideFile,
  LucideFileSpreadsheet,
  LucideFileText,
  LucidePresentation,
} from '@lucide/angular';
import { AttachmentLoader } from '../../../core/chat/attachment-loader';
import { extensionOf, formatFileSize } from '../../../core/chat/attachment-rules';
import { ChatMessage } from '../../../core/chat/chat-message';
import { ToastService } from '../../../core/notifications/toast-service';
import { IconButton } from '../../ui/icon-button/icon-button';

type DocumentIcon = 'text' | 'sheet' | 'slides' | 'file';

const ICON_BY_EXTENSION: Readonly<Record<string, DocumentIcon>> = {
  '.pdf': 'text',
  '.docx': 'text',
  '.txt': 'text',
  '.xlsx': 'sheet',
  '.pptx': 'slides',
};

@Component({
  selector: 'lc-document-attachment',
  imports: [
    IconButton,
    LucideDownload,
    LucideFile,
    LucideFileSpreadsheet,
    LucideFileText,
    LucidePresentation,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex w-64 max-w-full items-center gap-3 rounded-xl p-2.5',
    '[class]': 'own() ? "bg-accent-soft" : "bg-surface-subtle ring-1 ring-inset ring-border"',
  },
  template: `
    <span
      class="grid size-10 shrink-0 place-items-center rounded-lg bg-surface text-accent-text shadow-xs"
      aria-hidden="true"
    >
      @switch (icon()) {
        @case ('sheet') {
          <svg lucideFileSpreadsheet [size]="20" />
        }
        @case ('slides') {
          <svg lucidePresentation [size]="20" />
        }
        @case ('text') {
          <svg lucideFileText [size]="20" />
        }
        @default {
          <svg lucideFile [size]="20" />
        }
      }
    </span>
    <div class="min-w-0 flex-1">
      <p class="truncate text-sm font-medium text-fg" [title]="fileName()">{{ fileName() }}</p>
      <p class="text-xs text-fg-muted">{{ details() }}</p>
    </div>
    @if (message().id) {
      <button
        lcIconButton
        size="sm"
        [label]="'Download ' + fileName()"
        [disabled]="downloading()"
        (click)="download()"
      >
        <svg lucideDownload />
      </button>
    }
  `,
})
export class DocumentAttachment {
  readonly message = input.required<ChatMessage>();
  readonly own = input(false);

  private readonly loader = inject(AttachmentLoader);
  private readonly document = inject(DOCUMENT);
  private readonly toasts = inject(ToastService);
  protected readonly downloading = signal(false);

  protected readonly fileName = computed(() => this.message().attachment?.fileName ?? 'File');
  protected readonly icon = computed<DocumentIcon>(
    () => ICON_BY_EXTENSION[extensionOf(this.fileName())] ?? 'file',
  );
  protected readonly details = computed(() => {
    const extension = extensionOf(this.fileName()).slice(1).toUpperCase();
    const size = formatFileSize(this.message().attachment?.sizeBytes ?? 0);
    return extension ? `${extension} · ${size}` : size;
  });

  protected async download(): Promise<void> {
    const id = this.message().id;
    if (!id) {
      return;
    }

    this.downloading.set(true);
    try {
      const link = this.document.createElement('a');
      link.href = await this.loader.load(id);
      link.download = this.fileName();
      link.click();
    } catch {
      this.toasts.show({ tone: 'danger', title: "The file couldn't be downloaded." });
    } finally {
      this.downloading.set(false);
    }
  }
}
