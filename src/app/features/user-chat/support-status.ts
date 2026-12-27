import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { merge } from 'rxjs';
import { filter } from 'rxjs/operators';
import { ChatApi } from '../../core/chat/chat-api';
import { SupportStatus } from '../../core/chat/chat.models';
import { ChatRealtimeService } from '../../core/realtime/chat-realtime';
import { formatLastSeen } from '../../core/time/format-time';

/** Whether any agent is online, kept current from presence events. */
@Injectable()
export class SupportStatusStore {
  private readonly api = inject(ChatApi);
  private readonly state = signal<SupportStatus | null>(null);

  readonly status = this.state.asReadonly();

  constructor() {
    const realtime = inject(ChatRealtimeService);
    const subscription = merge(
      realtime.connected$,
      realtime.presenceChanged$.pipe(filter((change) => change.role === 'Admin')),
    ).subscribe(() => this.reload());
    inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
    this.reload();
  }

  private reload(): void {
    this.api.getSupportStatus().subscribe({
      next: (status) => this.state.set(status),
      error: () => undefined,
    });
  }
}

export function describeSupportStatus(status: SupportStatus | null, now: number): string {
  if (!status) {
    return 'Support team';
  }
  if (status.isOnline) {
    return 'Online · usually replies in a few minutes';
  }
  return status.lastSeenAt
    ? `Away · last seen ${formatLastSeen(status.lastSeenAt, now)}`
    : "Away · we'll reply as soon as we're back";
}
