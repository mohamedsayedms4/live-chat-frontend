import { ChangeDetectionStrategy, Component, Directive, input } from '@angular/core';

@Directive({ selector: '[lcEmptyStateIcon]' })
export class EmptyStateIcon {}

@Component({
  selector: 'lc-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mx-auto flex max-w-sm animate-enter flex-col items-center px-4 text-center' },
  template: `
    <div class="relative mb-6 grid size-14 place-items-center" aria-hidden="true">
      <span
        class="absolute -inset-3 rounded-[1.375rem] border border-dashed border-border-strong opacity-70"
      ></span>
      <span
        class="relative grid size-14 place-items-center rounded-2xl border border-border bg-surface text-accent-text shadow-raised"
      >
        <ng-content select="[lcEmptyStateIcon]" />
      </span>
    </div>
    @if (headingLevel() === 1) {
      <h1 class="text-lg">{{ title() }}</h1>
    } @else {
      <h2 class="text-lg">{{ title() }}</h2>
    }
    @if (description(); as text) {
      <p class="mt-1.5 text-balance text-base text-fg-muted">{{ text }}</p>
    }
    <div class="mt-5 flex flex-wrap justify-center gap-2 empty:hidden">
      <ng-content />
    </div>
  `,
})
export class EmptyState {
  readonly title = input.required<string>();
  readonly description = input<string>();
  /** Use 1 when the empty state is the whole page, so the page still has a main heading. */
  readonly headingLevel = input<1 | 2>(2);
}
