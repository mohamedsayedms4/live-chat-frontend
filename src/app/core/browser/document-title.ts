import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { APP_NAME } from '../config/app-config';

/**
 * The browser tab title: the page name, prefixed with a count of unread messages while there are
 * any, as in "(3) Inbox · Live Chat".
 */
@Injectable({ providedIn: 'root' })
export class DocumentTitle {
  private readonly title = inject(Title);
  private readonly page = signal<string | null>(null);
  private readonly badge = signal(0);

  readonly text = computed(() => {
    const page = this.page();
    const base = page ? `${page} · ${APP_NAME}` : APP_NAME;
    const count = this.badge();
    return count > 0 ? `(${count}) ${base}` : base;
  });

  constructor() {
    effect(() => this.title.setTitle(this.text()));
  }

  setPage(page: string | null): void {
    this.page.set(page);
  }

  setBadge(count: number): void {
    this.badge.set(Math.max(0, count));
  }
}
