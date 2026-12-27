import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';
import { APP_NAME } from '../../../core/config/app-config';

@Component({
  selector: 'lc-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap' },
  template: `
    <span
      class="grid size-8 place-items-center rounded-[0.625rem] bg-accent text-accent-fg shadow-xs"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" class="size-5">
        <path
          fill="currentColor"
          d="M5 7.5A3.5 3.5 0 0 1 8.5 4h7A3.5 3.5 0 0 1 19 7.5v4a3.5 3.5 0 0 1-3.5 3.5H11l-4.2 3.3c-.5.4-1.3 0-1.3-.6V15A3.5 3.5 0 0 1 5 11.5z"
        />
        <circle cx="9.75" cy="9.5" r="1.15" class="fill-accent" />
        <circle cx="14.25" cy="9.5" r="1.15" class="fill-accent" />
      </svg>
    </span>
    @if (!iconOnly()) {
      <span class="text-lg font-semibold tracking-[-0.02em] text-fg">{{ appName }}</span>
    } @else {
      <span class="sr-only">{{ appName }}</span>
    }
  `,
})
export class Logo {
  readonly iconOnly = input(false, { transform: booleanAttribute });

  protected readonly appName = APP_NAME;
}
