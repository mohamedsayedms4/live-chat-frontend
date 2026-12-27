import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  LucideCircleAlert,
  LucideCircleCheck,
  LucideInfo,
  LucideTriangleAlert,
} from '@lucide/angular';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

const TONE_CLASSES: Readonly<Record<AlertTone, string>> = {
  info: 'border-accent/20 bg-accent-soft text-accent-text',
  success: 'border-success/25 bg-success-soft text-success-text',
  warning: 'border-warning/30 bg-warning-soft text-warning-text',
  danger: 'border-danger/25 bg-danger-soft text-danger-text',
};

@Component({
  selector: 'lc-alert',
  imports: [LucideCircleAlert, LucideCircleCheck, LucideInfo, LucideTriangleAlert],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex gap-2.5 rounded-lg border px-3.5 py-3 text-sm',
    '[class]': 'toneClasses()',
    '[attr.role]': 'role()',
  },
  template: `
    @switch (tone()) {
      @case ('success') {
        <svg lucideCircleCheck class="mt-0.5 shrink-0" />
      }
      @case ('warning') {
        <svg lucideTriangleAlert class="mt-0.5 shrink-0" />
      }
      @case ('danger') {
        <svg lucideCircleAlert class="mt-0.5 shrink-0" />
      }
      @default {
        <svg lucideInfo class="mt-0.5 shrink-0" />
      }
    }
    <div class="min-w-0 flex-1">
      @if (title(); as heading) {
        <p class="font-semibold">{{ heading }}</p>
      }
      <div><ng-content /></div>
    </div>
  `,
})
export class Alert {
  readonly tone = input<AlertTone>('info');
  readonly title = input<string>();

  protected readonly toneClasses = computed(() => TONE_CLASSES[this.tone()]);
  protected readonly role = computed(() =>
    this.tone() === 'danger' || this.tone() === 'warning' ? 'alert' : 'status',
  );
}
