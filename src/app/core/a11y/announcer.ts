import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject, Injectable } from '@angular/core';

export type Politeness = 'polite' | 'assertive';

/** Long enough for screen readers to notice the region was cleared, so a repeated message is read again. */
const ANNOUNCE_DELAY_MS = 100;

/**
 * Reads short messages to screen readers. The live regions sit directly in the body, outside the
 * app root, so they stay audible while a modal dialog hides the rest of the page.
 */
@Injectable({ providedIn: 'root' })
export class Announcer {
  private readonly document = inject(DOCUMENT);
  private readonly regions: Readonly<Record<Politeness, HTMLElement>> = {
    polite: this.createRegion('polite'),
    assertive: this.createRegion('assertive'),
  };

  constructor() {
    inject(DestroyRef).onDestroy(() =>
      Object.values(this.regions).forEach((region) => region.remove()),
    );
  }

  announce(message: string, politeness: Politeness = 'polite'): void {
    const region = this.regions[politeness];
    region.textContent = '';
    setTimeout(() => (region.textContent = message), ANNOUNCE_DELAY_MS);
  }

  private createRegion(politeness: Politeness): HTMLElement {
    const region = this.document.createElement('div');
    region.className = 'sr-only';
    region.setAttribute('aria-live', politeness);
    region.setAttribute('aria-atomic', 'true');
    this.document.body.append(region);
    return region;
  }
}
