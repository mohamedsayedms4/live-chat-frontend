import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  contentChild,
  input,
  TemplateRef,
} from '@angular/core';
import { Theme } from '../../../core/theme/theme-store';

/** Renders its template twice, once per theme, so both can be reviewed side by side. */
@Component({
  selector: 'lc-theme-preview',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block scroll-mt-24' },
  template: `
    <div class="mb-4">
      <h2 class="text-xl">{{ title() }}</h2>
      @if (description(); as text) {
        <p class="mt-1 max-w-2xl text-base text-fg-muted">{{ text }}</p>
      }
    </div>
    <div class="grid gap-4 xl:grid-cols-2">
      @for (theme of themes; track theme) {
        <div
          [attr.data-theme]="theme"
          class="relative min-w-0 rounded-xl border border-border bg-canvas px-6 pb-6 pt-11"
        >
          <span
            class="absolute left-5 top-4 text-xs font-medium uppercase tracking-wider text-fg-subtle"
            >{{ theme }}</span
          >
          <ng-container [ngTemplateOutlet]="content()" />
        </div>
      }
    </div>
  `,
})
export class ThemePreview {
  readonly title = input.required<string>();
  readonly description = input<string>();

  protected readonly content = contentChild.required(TemplateRef);
  protected readonly themes: readonly Theme[] = ['light', 'dark'];
}
