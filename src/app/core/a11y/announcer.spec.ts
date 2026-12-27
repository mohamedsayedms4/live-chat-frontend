import { TestBed } from '@angular/core/testing';
import { Announcer } from './announcer';

describe('Announcer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function region(politeness: string): HTMLElement | null {
    return document.body.querySelector(`:scope > [aria-live="${politeness}"]`);
  }

  it('reads messages from live regions placed directly in the body', () => {
    const announcer = TestBed.inject(Announcer);

    announcer.announce('Saved');
    announcer.announce('Upload failed', 'assertive');
    vi.runAllTimers();

    expect(region('polite')?.textContent).toBe('Saved');
    expect(region('assertive')?.textContent).toBe('Upload failed');
  });

  it('clears the region first so a repeated message is read again', () => {
    const announcer = TestBed.inject(Announcer);
    announcer.announce('Saved');
    vi.runAllTimers();

    announcer.announce('Saved');

    expect(region('polite')?.textContent).toBe('');
    vi.runAllTimers();
    expect(region('polite')?.textContent).toBe('Saved');
  });
});
