import { DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';

/**
 * Whether the person is looking at the app: the tab is visible and the window has focus.
 * Messages only count as seen while this is true.
 */
@Injectable({ providedIn: 'root' })
export class PageActivity {
  private readonly document = inject(DOCUMENT);
  private readonly active = signal(this.isActiveNow());
  private readonly visible = signal(this.document.visibilityState === 'visible');

  readonly isActive = this.active.asReadonly();
  readonly isVisible = this.visible.asReadonly();

  constructor() {
    const window = this.document.defaultView;
    const update = (): void => {
      this.active.set(this.isActiveNow());
      this.visible.set(this.document.visibilityState === 'visible');
    };

    this.document.addEventListener('visibilitychange', update);
    window?.addEventListener('focus', update);
    window?.addEventListener('blur', update);

    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('visibilitychange', update);
      window?.removeEventListener('focus', update);
      window?.removeEventListener('blur', update);
    });
  }

  private isActiveNow(): boolean {
    return this.document.visibilityState === 'visible' && this.document.hasFocus();
  }
}
