import {
  ConnectedPosition,
  createFlexibleConnectedPositionStrategy,
  createOverlayRef,
  createRepositionScrollStrategy,
  OverlayRef,
} from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { DestroyRef, Directive, ElementRef, inject, Injector, input } from '@angular/core';
import { filter } from 'rxjs';
import { TooltipPanel } from './tooltip-panel';

export type TooltipPosition = 'top' | 'bottom' | 'left' | 'right';

const SHOW_DELAY_MS = 350;
const HIDE_DELAY_MS = 120;
const OFFSET_PX = 8;
const VIEWPORT_MARGIN_PX = 8;

const ABOVE: ConnectedPosition = {
  originX: 'center',
  originY: 'top',
  overlayX: 'center',
  overlayY: 'bottom',
  offsetY: -OFFSET_PX,
};
const BELOW: ConnectedPosition = {
  originX: 'center',
  originY: 'bottom',
  overlayX: 'center',
  overlayY: 'top',
  offsetY: OFFSET_PX,
};
const START: ConnectedPosition = {
  originX: 'start',
  originY: 'center',
  overlayX: 'end',
  overlayY: 'center',
  offsetX: -OFFSET_PX,
};
const END: ConnectedPosition = {
  originX: 'end',
  originY: 'center',
  overlayX: 'start',
  overlayY: 'center',
  offsetX: OFFSET_PX,
};

const POSITIONS: Readonly<Record<TooltipPosition, ConnectedPosition[]>> = {
  top: [ABOVE, BELOW],
  bottom: [BELOW, ABOVE],
  left: [START, END],
  right: [END, START],
};

let nextTooltipId = 0;

/**
 * Shows a short label on hover and keyboard focus. It stays open while the pointer is over it and
 * closes on Escape from anywhere, so it meets WCAG 1.4.13 (content on hover or focus).
 */
@Directive({
  selector: '[lcTooltip]',
  host: {
    '(mouseenter)': 'scheduleShow()',
    '(mouseleave)': 'scheduleHide()',
    '(focusin)': 'scheduleShow()',
    '(focusout)': 'hide()',
    '(click)': 'hide()',
  },
})
export class Tooltip {
  readonly text = input.required<string>({ alias: 'lcTooltip' });
  readonly position = input<TooltipPosition>('top', { alias: 'lcTooltipPosition' });

  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly tooltipId = `lc-tooltip-${nextTooltipId++}`;
  private overlayRef: OverlayRef | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.clearTimer();
      this.overlayRef?.dispose();
    });
  }

  protected scheduleShow(): void {
    this.clearTimer();
    this.timer = setTimeout(() => this.show(), SHOW_DELAY_MS);
  }

  /** Waits briefly so the pointer can move from the host onto the tooltip. */
  protected scheduleHide(): void {
    this.clearTimer();
    this.timer = setTimeout(() => this.hide(), HIDE_DELAY_MS);
  }

  protected hide(): void {
    this.clearTimer();
    if (!this.overlayRef?.hasAttached()) {
      return;
    }
    this.overlayRef.detach();
    this.toggleDescribedBy(false);
  }

  private show(): void {
    const text = this.text();
    if (!text || this.overlayRef?.hasAttached()) {
      return;
    }

    this.overlayRef ??= this.createOverlay();
    const panel = this.overlayRef.attach(new ComponentPortal(TooltipPanel, null, this.injector));
    panel.setInput('text', text);
    panel.setInput('tooltipId', this.tooltipId);

    if (this.host.nativeElement.getAttribute('aria-label') !== text) {
      this.toggleDescribedBy(true);
    }
  }

  private createOverlay(): OverlayRef {
    const positionStrategy = createFlexibleConnectedPositionStrategy(this.injector, this.host)
      .withPositions(POSITIONS[this.position()])
      .withFlexibleDimensions(false)
      .withViewportMargin(VIEWPORT_MARGIN_PX);

    const overlayRef = createOverlayRef(this.injector, {
      positionStrategy,
      scrollStrategy: createRepositionScrollStrategy(this.injector),
    });

    overlayRef
      .keydownEvents()
      .pipe(filter((event) => event.key === 'Escape'))
      .subscribe(() => this.hide());
    overlayRef.overlayElement.addEventListener('mouseenter', () => this.clearTimer());
    overlayRef.overlayElement.addEventListener('mouseleave', () => this.scheduleHide());

    return overlayRef;
  }

  /** Adds or removes only this tooltip's id, keeping any description the host already has. */
  private toggleDescribedBy(described: boolean): void {
    const element = this.host.nativeElement;
    const ids = (element.getAttribute('aria-describedby') ?? '')
      .split(/\s+/)
      .filter((id) => id && id !== this.tooltipId);

    if (described) {
      ids.push(this.tooltipId);
    }

    if (ids.length > 0) {
      element.setAttribute('aria-describedby', ids.join(' '));
    } else {
      element.removeAttribute('aria-describedby');
    }
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
