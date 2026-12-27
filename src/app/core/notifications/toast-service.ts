import { inject, Injectable, signal } from '@angular/core';
import { Announcer } from '../a11y/announcer';

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastOptions {
  readonly tone?: ToastTone;
  readonly title: string;
  readonly message?: string;
  /** How long the toast stays. Danger toasts stay until dismissed unless this is set. */
  readonly durationMs?: number;
}

export interface Toast {
  readonly id: number;
  readonly tone: ToastTone;
  readonly title: string;
  readonly message?: string;
}

interface DismissTimer {
  handle: ReturnType<typeof setTimeout> | null;
  remainingMs: number;
  startedAt: number;
}

const DEFAULT_DURATION_MS = 6000;
const MAX_VISIBLE_TOASTS = 4;

/**
 * Holds the toasts on screen and announces each one, through live regions that stay audible while
 * a modal dialog hides the rest of the page. Timers pause while a toast is hovered
 * or focused (WCAG 2.2.1).
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly announcer = inject(Announcer);
  private readonly items = signal<readonly Toast[]>([]);
  private readonly timers = new Map<number, DismissTimer>();
  private nextId = 0;

  readonly toasts = this.items.asReadonly();

  show(options: ToastOptions): number {
    const toast: Toast = {
      id: this.nextId++,
      tone: options.tone ?? 'info',
      title: options.title,
      message: options.message,
    };

    const visible = [...this.items(), toast];
    visible.slice(0, -MAX_VISIBLE_TOASTS).forEach((dropped) => this.clearTimer(dropped.id));
    this.items.set(visible.slice(-MAX_VISIBLE_TOASTS));
    this.announcer.announce(
      toast.message ? `${toast.title}. ${toast.message}` : toast.title,
      toast.tone === 'danger' ? 'assertive' : 'polite',
    );

    const durationMs = options.durationMs ?? (toast.tone === 'danger' ? null : DEFAULT_DURATION_MS);
    if (durationMs !== null) {
      this.timers.set(toast.id, { handle: null, remainingMs: durationMs, startedAt: 0 });
      this.resume(toast.id);
    }

    return toast.id;
  }

  dismiss(id: number): void {
    this.clearTimer(id);
    this.items.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }

  pause(id: number): void {
    const timer = this.timers.get(id);
    if (!timer?.handle) {
      return;
    }
    clearTimeout(timer.handle);
    timer.handle = null;
    timer.remainingMs -= Date.now() - timer.startedAt;
  }

  resume(id: number): void {
    const timer = this.timers.get(id);
    if (!timer || timer.handle) {
      return;
    }
    timer.startedAt = Date.now();
    timer.handle = setTimeout(() => this.dismiss(id), Math.max(timer.remainingMs, 0));
  }

  private clearTimer(id: number): void {
    const handle = this.timers.get(id)?.handle;
    if (handle) {
      clearTimeout(handle);
    }
    this.timers.delete(id);
  }
}
