import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'lc-tooltip-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'tooltip',
    '[id]': 'tooltipId()',
    class:
      'block max-w-64 animate-fade-in rounded-md bg-fg px-2 py-1 text-xs font-medium text-canvas shadow-overlay',
  },
  template: `{{ text() }}`,
})
export class TooltipPanel {
  readonly text = input.required<string>();
  readonly tooltipId = input.required<string>();
}
