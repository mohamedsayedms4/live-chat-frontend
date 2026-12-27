import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'lc-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block size-4 animate-spin', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 24 24" fill="none" class="size-full">
      <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity="0.25" stroke-width="3" />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        stroke-width="3"
        stroke-linecap="round"
      />
    </svg>
  `,
})
export class Spinner {}
