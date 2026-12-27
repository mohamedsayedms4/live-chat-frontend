import { DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, InjectionToken, input } from '@angular/core';
import { LucideX } from '@lucide/angular';
import { IconButton } from '../icon-button/icon-button';

/** Ids the dialog container points at with aria-labelledby and aria-describedby. */
export interface DialogLabelIds {
  readonly title: string;
  readonly description: string;
}

export const DIALOG_LABEL_IDS = new InjectionToken<DialogLabelIds>('DIALOG_LABEL_IDS');

@Component({
  selector: 'lc-dialog-shell',
  imports: [IconButton, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] flex-col rounded-xl border border-border bg-surface-raised shadow-overlay',
  },
  template: `
    <header class="flex items-start gap-4 px-5 pt-5">
      <div class="min-w-0 flex-1">
        <h2 [attr.id]="labelIds?.title ?? null" class="text-lg">{{ title() }}</h2>
        @if (description(); as text) {
          <p [attr.id]="labelIds?.description ?? null" class="mt-1 text-base text-fg-muted">
            {{ text }}
          </p>
        }
      </div>
      <button lcIconButton label="Close" size="sm" class="-mr-1.5 -mt-1" (click)="close()">
        <svg lucideX />
      </button>
    </header>
    <div class="min-h-0 overflow-y-auto px-5 py-4 empty:p-2"><ng-content /></div>
    <footer class="flex justify-end gap-2 border-t border-border px-5 py-3.5 empty:hidden">
      <ng-content select="[lcDialogFooter]" />
    </footer>
  `,
})
export class DialogShell {
  readonly title = input.required<string>();
  readonly description = input<string>();

  protected readonly labelIds = inject(DIALOG_LABEL_IDS, { optional: true });
  private readonly dialogRef = inject(DialogRef);

  protected close(): void {
    this.dialogRef.close();
  }
}
