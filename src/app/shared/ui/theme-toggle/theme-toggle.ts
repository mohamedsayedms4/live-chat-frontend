import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { LucideMoon, LucideSun } from '@lucide/angular';
import { ThemeStore } from '../../../core/theme/theme-store';
import { IconButton } from '../icon-button/icon-button';

@Component({
  selector: 'lc-theme-toggle',
  imports: [IconButton, LucideMoon, LucideSun],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      lcIconButton
      type="button"
      tooltipPosition="bottom"
      [label]="label()"
      (click)="themeStore.toggle()"
    >
      @if (isDark()) {
        <svg lucideSun />
      } @else {
        <svg lucideMoon />
      }
    </button>
  `,
})
export class ThemeToggle {
  protected readonly themeStore = inject(ThemeStore);
  protected readonly isDark = computed(() => this.themeStore.theme() === 'dark');
  protected readonly label = computed(() =>
    this.isDark() ? 'Switch to light theme' : 'Switch to dark theme',
  );
}
