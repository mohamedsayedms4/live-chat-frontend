import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  LucideDynamicIcon,
  LucideIcon,
  LucideMonitor,
  LucideMoon,
  LucideSun,
} from '@lucide/angular';
import { ThemePreference, ThemeStore } from '../../../core/theme/theme-store';

interface ThemeOption {
  readonly value: ThemePreference;
  readonly label: string;
  readonly icon: LucideIcon;
}

@Component({
  selector: 'lc-theme-switcher',
  imports: [LucideDynamicIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      role="group"
      aria-label="Theme"
      class="inline-flex rounded-lg border border-border bg-surface-subtle p-0.5"
    >
      @for (option of options; track option.value) {
        <button
          type="button"
          class="inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors duration-150"
          [class]="
            themeStore.preference() === option.value
              ? 'bg-surface text-fg shadow-xs'
              : 'text-fg-muted hover:text-fg'
          "
          [attr.aria-pressed]="themeStore.preference() === option.value"
          (click)="themeStore.setPreference(option.value)"
        >
          <svg [lucideIcon]="option.icon" [size]="14" />
          {{ option.label }}
        </button>
      }
    </div>
  `,
})
export class ThemeSwitcher {
  protected readonly themeStore = inject(ThemeStore);
  protected readonly options: readonly ThemeOption[] = [
    { value: 'light', label: 'Light', icon: LucideSun },
    { value: 'dark', label: 'Dark', icon: LucideMoon },
    { value: 'system', label: 'System', icon: LucideMonitor },
  ];
}
