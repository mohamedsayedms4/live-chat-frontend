import { DestroyRef, inject, Injectable, signal } from '@angular/core';

const TICK_MS = 30_000;

/** The current time, refreshed often enough for relative times ("5 min ago") to stay right. */
@Injectable({ providedIn: 'root' })
export class Clock {
  private readonly current = signal(Date.now());

  readonly now = this.current.asReadonly();

  constructor() {
    const timer = setInterval(() => this.current.set(Date.now()), TICK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
