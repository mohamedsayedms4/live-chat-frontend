import { TestBed } from '@angular/core/testing';
import { ToastService } from './toast-service';

const DEFAULT_DURATION_MS = 6000;

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = TestBed.inject(ToastService);
  });

  afterEach(() => vi.useRealTimers());

  it('dismisses a toast after its duration', () => {
    service.show({ title: 'Saved' });

    vi.advanceTimersByTime(DEFAULT_DURATION_MS);

    expect(service.toasts()).toEqual([]);
  });

  it('keeps danger toasts until they are dismissed', () => {
    const id = service.show({ tone: 'danger', title: 'Upload failed' });

    vi.advanceTimersByTime(DEFAULT_DURATION_MS * 10);
    expect(service.toasts()).toHaveLength(1);

    service.dismiss(id);
    expect(service.toasts()).toEqual([]);
  });

  it('pauses the timer while the toast is in use and resumes with the time left', () => {
    const id = service.show({ title: 'Saved', durationMs: 1000 });

    vi.advanceTimersByTime(600);
    service.pause(id);
    vi.advanceTimersByTime(5000);
    expect(service.toasts()).toHaveLength(1);

    service.resume(id);
    vi.advanceTimersByTime(399);
    expect(service.toasts()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(service.toasts()).toEqual([]);
  });

  it('keeps only the newest toasts on screen', () => {
    for (const title of ['1', '2', '3', '4', '5']) {
      service.show({ title });
    }

    expect(service.toasts().map((toast) => toast.title)).toEqual(['2', '3', '4', '5']);
  });
});
