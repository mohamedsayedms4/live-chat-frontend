import { inject, Injectable } from '@angular/core';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { DocumentTitle } from '../browser/document-title';

@Injectable({ providedIn: 'root' })
export class AppTitleStrategy extends TitleStrategy {
  private readonly documentTitle = inject(DocumentTitle);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.documentTitle.setPage(this.buildTitle(snapshot) ?? null);
  }
}
