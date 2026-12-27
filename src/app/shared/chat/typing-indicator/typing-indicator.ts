import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Avatar } from '../../ui/avatar/avatar';

@Component({
  selector: 'lc-typing-indicator',
  imports: [Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex animate-enter items-end gap-2' },
  template: `
    <lc-avatar [name]="name()" size="xs" aria-hidden="true" />
    <div class="flex gap-1 rounded-2xl rounded-bl-md bg-surface-subtle px-3.5 py-3">
      <span class="size-1.5 animate-typing rounded-full bg-fg-subtle"></span>
      <span
        class="size-1.5 animate-typing rounded-full bg-fg-subtle [animation-delay:150ms]"
      ></span>
      <span
        class="size-1.5 animate-typing rounded-full bg-fg-subtle [animation-delay:300ms]"
      ></span>
    </div>
    <span class="sr-only">{{ name() }} is typing</span>
  `,
})
export class TypingIndicator {
  readonly name = input.required<string>();
}
