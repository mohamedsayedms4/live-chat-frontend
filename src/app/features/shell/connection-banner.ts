import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LucideWifiOff } from '@lucide/angular';
import { ChatRealtimeService } from '../../core/realtime/chat-realtime';
import { Spinner } from '../../shared/ui/spinner/spinner';

/** A thin bar under the header while the live connection is down. */
@Component({
  selector: 'lc-connection-banner',
  imports: [LucideWifiOff, Spinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status', class: 'block' },
  template: `
    @switch (status()) {
      @case ('reconnecting') {
        <p
          class="flex animate-fade-in items-center justify-center gap-2 border-b border-warning/30 bg-warning-soft px-4 py-1.5 text-sm text-warning-text"
        >
          <lc-spinner class="size-3.5" />
          Reconnecting… Messages you send will go out once you're back.
        </p>
      }
      @case ('offline') {
        <p
          class="flex animate-fade-in items-center justify-center gap-2 border-b border-border bg-surface-subtle px-4 py-1.5 text-sm text-fg-muted"
        >
          <svg lucideWifiOff [size]="14" />
          You're offline. We'll reconnect as soon as the network is back.
        </p>
      }
    }
  `,
})
export class ConnectionBanner {
  protected readonly status = inject(ChatRealtimeService).status;
}
