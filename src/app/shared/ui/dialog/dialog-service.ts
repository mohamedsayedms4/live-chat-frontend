import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { ComponentType } from '@angular/cdk/portal';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ConfirmDialog, ConfirmDialogData } from './confirm-dialog';
import { DIALOG_LABEL_IDS, DialogLabelIds } from './dialog-shell';

let nextDialogId = 0;

@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly dialog = inject(Dialog);

  open<TComponent, TData = unknown, TResult = unknown>(
    component: ComponentType<TComponent>,
    data?: TData,
  ): DialogRef<TResult, TComponent> {
    const dialogId = `lc-dialog-${nextDialogId++}`;
    const labelIds: DialogLabelIds = {
      title: `${dialogId}-title`,
      description: `${dialogId}-description`,
    };

    return this.dialog.open<TResult, TData, TComponent>(component, {
      data,
      ariaLabelledBy: labelIds.title,
      ariaDescribedBy: labelIds.description,
      providers: [{ provide: DIALOG_LABEL_IDS, useValue: labelIds }],
      panelClass: 'lc-dialog-panel',
      backdropClass: 'lc-dialog-backdrop',
      autoFocus: 'first-tabbable',
      restoreFocus: true,
    });
  }

  confirm(data: ConfirmDialogData): Observable<boolean> {
    return this.open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, data).closed.pipe(
      map((result) => result === true),
    );
  }
}
