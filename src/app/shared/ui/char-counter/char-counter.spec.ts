import { TestBed } from '@angular/core/testing';
import { CharCounter } from './char-counter';

function render(count: number, max: number): HTMLElement {
  const fixture = TestBed.createComponent(CharCounter);
  fixture.componentRef.setInput('count', count);
  fixture.componentRef.setInput('max', max);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('CharCounter', () => {
  it('shows the count against the limit', () => {
    expect(render(120, 500).textContent).toContain('120/500');
  });

  it('turns to the warning tone at 90% of the limit', () => {
    expect(render(450, 500).classList).toContain('text-warning-text');
  });

  it('turns to the error tone and announces the overflow above the limit', () => {
    const element = render(503, 500);

    expect(element.classList).toContain('text-danger-text');
    expect(element.textContent).toContain('3 characters over the limit');
  });
});
