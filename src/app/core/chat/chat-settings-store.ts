import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { merge } from 'rxjs';
import { ChatRealtimeService } from '../realtime/chat-realtime';
import { ChatApi } from './chat-api';
import { PublicChatSettings } from './chat.models';

/** The chat limits, loaded once per connection and updated live when an agent changes them. */
@Injectable({ providedIn: 'root' })
export class ChatSettingsStore {
  private readonly api = inject(ChatApi);
  private readonly state = signal<PublicChatSettings | null>(null);

  readonly settings = this.state.asReadonly();

  constructor() {
    const realtime = inject(ChatRealtimeService);
    const subscription = merge(
      realtime.settingsChanged$,
      // Settings may have changed while the connection was down.
      realtime.connected$,
    ).subscribe((settings) => (settings ? this.state.set(settings) : this.reload()));
    inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
  }

  reload(): void {
    this.api.getPublicSettings().subscribe({
      next: (settings) => this.state.set(settings),
      error: () => undefined,
    });
  }
}
