import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
} from '@angular/core';
import {
  LucideCircleAlert,
  LucideCircleCheck,
  LucideInfo,
  LucideTriangleAlert,
  LucideX,
} from '@lucide/angular';
import { IconButton } from '../icon-button/icon-button';
import { ToastService, ToastTone } from '../../../core/notifications/toast-service';

const ICON_CLASSES: Readonly<Record<ToastTone, string>> = {
  info: 'text-accent-text',
  success: 'text-success-text',
  warning: 'text-warning-text',
  danger: 'text-danger-text',
};

@Component({
  selector: 'lc-toast-host',
  imports: [
    IconButton,
    LucideCircleAlert,
    LucideCircleCheck,
    LucideInfo,
    LucideTriangleAlert,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    popover: 'manual',
    class:
      'pointer-events-none fixed inset-x-0 top-auto bottom-0 m-0 h-auto w-auto max-w-none overflow-visible border-0 bg-transparent p-4 text-fg sm:p-6',
    role: 'region',
    'aria-label': 'Notifications',
  },
  template: `
    <ol class="flex flex-col items-center gap-2 sm:items-end">
      @for (toast of toastService.toasts(); track toast.id) {
        <li
          class="pointer-events-auto w-full max-w-sm"
          animate.enter="animate-enter"
          animate.leave="animate-leave"
          (mouseenter)="toastService.pause(toast.id)"
          (mouseleave)="toastService.resume(toast.id)"
          (focusin)="toastService.pause(toast.id)"
          (focusout)="toastService.resume(toast.id)"
        >
          <div
            class="flex items-start gap-3 rounded-lg border border-border bg-surface-raised p-3.5 shadow-overlay"
          >
            <span class="mt-0.5 shrink-0" [class]="iconClasses[toast.tone]">
              @switch (toast.tone) {
                @case ('success') {
                  <svg lucideCircleCheck />
                }
                @case ('warning') {
                  <svg lucideTriangleAlert />
                }
                @case ('danger') {
                  <svg lucideCircleAlert />
                }
                @default {
                  <svg lucideInfo />
                }
              }
            </span>
            <div class="min-w-0 flex-1">
              <p class="text-base font-medium text-fg">{{ toast.title }}</p>
              @if (toast.message; as message) {
                <p class="mt-0.5 text-sm text-fg-muted">{{ message }}</p>
              }
            </div>
            <button
              lcIconButton
              label="Dismiss"
              size="sm"
              class="-my-1 -mr-1.5"
              (click)="toastService.dismiss(toast.id)"
            >
              <svg lucideX />
            </button>
          </div>
        </li>
      }
    </ol>
  `,
})
/**
 * Shows the toast stack. CDK overlays (dialogs, menus) render in the browser's top layer, so the
 * stack is a manual popover too and comes to the front whenever a toast is added. Screen readers
 * hear toasts through the ToastService's announcer, not from this markup.
 */
export class ToastHost {
  protected readonly toastService = inject(ToastService);
  protected readonly iconClasses = ICON_CLASSES;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private shownCount = 0;

  constructor() {
    afterNextRender(() => this.bringToFront());
    afterRenderEffect(() => {
      const count = this.toastService.toasts().length;
      if (count > this.shownCount) {
        this.bringToFront();
      }
      this.shownCount = count;
    });
  }

  private bringToFront(): void {
    if (typeof this.host.showPopover !== 'function') {
      return;
    }
    if (this.host.matches(':popover-open')) {
      this.host.hidePopover();
    }
    this.host.showPopover();
  }
}
