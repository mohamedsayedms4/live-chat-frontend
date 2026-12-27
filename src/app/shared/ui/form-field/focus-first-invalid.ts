import { afterNextRender, Injector } from '@angular/core';

/** Moves focus to the first invalid control once the error states have rendered. */
export function focusFirstInvalid(container: HTMLElement, injector: Injector): void {
  afterNextRender(() => container.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), {
    injector,
  });
}
