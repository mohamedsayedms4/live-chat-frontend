import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  Renderer2,
  signal,
} from '@angular/core';
import { LucideEye, LucideEyeOff } from '@lucide/angular';
import { IconButton } from '../icon-button/icon-button';

@Component({
  selector: 'lc-password-toggle',
  imports: [IconButton, LucideEye, LucideEyeOff],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button lcIconButton type="button" size="sm" [label]="label()" (click)="toggle()">
      @if (visible()) {
        <svg lucideEyeOff />
      } @else {
        <svg lucideEye />
      }
    </button>
  `,
})
export class PasswordToggle {
  readonly target = input.required<HTMLInputElement>({ alias: 'for' });

  protected readonly visible = signal(false);
  protected readonly label = computed(() => (this.visible() ? 'Hide password' : 'Show password'));

  constructor() {
    const renderer = inject(Renderer2);
    effect(() =>
      renderer.setAttribute(this.target(), 'type', this.visible() ? 'text' : 'password'),
    );
  }

  protected toggle(): void {
    this.visible.update((visible) => !visible);
  }
}
