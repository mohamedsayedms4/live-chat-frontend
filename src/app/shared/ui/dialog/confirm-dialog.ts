import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Button } from '../button/button';
import { DialogShell } from './dialog-shell';

export interface ConfirmDialogData {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly tone?: 'primary' | 'danger';
}

@Component({
  selector: 'lc-confirm-dialog',
  imports: [Button, DialogShell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <lc-dialog-shell [title]="data.title" [description]="data.message">
      <ng-container ngProjectAs="[lcDialogFooter]">
        <button lcButton variant="secondary" cdkFocusInitial (click)="close(false)">
          {{ data.cancelLabel ?? 'Cancel' }}
        </button>
        <button
          lcButton
          [variant]="data.tone === 'danger' ? 'danger' : 'primary'"
          (click)="close(true)"
        >
          {{ data.confirmLabel }}
        </button>
      </ng-container>
    </lc-dialog-shell>
  `,
})
export class ConfirmDialog {
  protected readonly data = inject<ConfirmDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);

  protected close(confirmed: boolean): void {
    this.dialogRef.close(confirmed);
  }
}
