import { DestroyRef, effect, inject, Injectable, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthStore } from '../auth/auth-store';
import { ChatApi } from './chat-api';

/**
 * Files are never public: they are fetched with the session's token and shown through object
 * URLs, cached per message so scrolling and switching tabs don't download them again.
 */
@Injectable({ providedIn: 'root' })
export class AttachmentLoader {
  private readonly api = inject(ChatApi);
  private readonly urls = new Map<string, Promise<string>>();

  constructor() {
    const authStore = inject(AuthStore);
    effect(() => {
      if (!authStore.user()) {
        untracked(() => this.clear());
      }
    });
    inject(DestroyRef).onDestroy(() => this.clear());
  }

  load(messageId: string): Promise<string> {
    let url = this.urls.get(messageId);
    if (!url) {
      url = firstValueFrom(this.api.downloadAttachment(messageId)).then((blob) =>
        URL.createObjectURL(blob),
      );
      url.catch(() => this.urls.delete(messageId));
      this.urls.set(messageId, url);
    }
    return url;
  }

  /** Reuses a file this browser just uploaded instead of downloading it again. */
  remember(messageId: string, file: Blob): void {
    if (!this.urls.has(messageId)) {
      this.urls.set(messageId, Promise.resolve(URL.createObjectURL(file)));
    }
  }

  private clear(): void {
    for (const url of this.urls.values()) {
      void url.then(
        (value) => URL.revokeObjectURL(value),
        () => undefined,
      );
    }
    this.urls.clear();
  }
}
