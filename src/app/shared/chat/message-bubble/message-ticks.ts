import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideCheck, LucideCheckCheck, LucideCircleAlert, LucideClock } from '@lucide/angular';
import { DeliveryState } from '../../../core/chat/chat-message';

const LABELS: Readonly<Record<DeliveryState, string>> = {
  sending: 'Sending',
  failed: 'Not sent',
  sent: 'Sent',
  delivered: 'Delivered',
  seen: 'Seen',
};

/** Pending clock, then one tick (sent), two ticks (delivered) and accent ticks (seen). */
@Component({
  selector: 'lc-message-ticks',
  imports: [LucideCheck, LucideCheckCheck, LucideCircleAlert, LucideClock],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex', role: 'img', '[attr.aria-label]': 'labels[state()]' },
  template: `
    @switch (state()) {
      @case ('sending') {
        <svg lucideClock class="animate-fade-in text-fg-subtle" [size]="13" />
      }
      @case ('failed') {
        <svg lucideCircleAlert class="animate-scale-in text-danger-text" [size]="14" />
      }
      @case ('sent') {
        <svg lucideCheck class="animate-scale-in text-fg-subtle" [size]="14" />
      }
      @case ('delivered') {
        <svg lucideCheckCheck class="animate-scale-in text-fg-subtle" [size]="14" />
      }
      @case ('seen') {
        <svg lucideCheckCheck class="animate-scale-in text-accent-text" [size]="14" />
      }
    }
  `,
})
export class MessageTicks {
  readonly state = input.required<DeliveryState>();

  protected readonly labels = LABELS;
}
