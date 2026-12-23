import { TestBed } from '@angular/core/testing';
import { TOAST_DURATION_MS, ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [ToastService] });
    service = TestBed.inject(ToastService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows nothing before the first show', () => {
    expect(service.toast()).toBeNull();
  });

  it('lasts 6 seconds', () => {
    expect(TOAST_DURATION_MS).toBe(6000);
  });

  it('shows the message, still there at 5.9 s, and gone at 6 s', () => {
    service.show('Saved.');
    expect(service.toast()?.message).toBe('Saved.');

    vi.advanceTimersByTime(5900);
    expect(service.toast()?.message).toBe('Saved.');

    vi.advanceTimersByTime(100);
    expect(service.toast()).toBeNull();
  });

  it('is a done toast unless the call names its kind (BUG-066)', () => {
    service.show('Saved.');
    expect(service.toast()).toMatchObject({ message: 'Saved.', kind: 'done' });

    service.show('This job already has an estimate.', 'changed');
    expect(service.toast()).toMatchObject({
      message: 'This job already has an estimate.',
      kind: 'changed',
    });

    service.show("Couldn't open. Check your signal and try again.", 'no-signal');
    expect(service.toast()?.kind).toBe('no-signal');
  });

  it('replaces the toast, and the timer of the first one does not hide the second', () => {
    service.show('A');
    vi.advanceTimersByTime(4000);
    service.show('B');
    expect(service.toast()?.message).toBe('B');

    // 6 s after A, 2 s after B.
    vi.advanceTimersByTime(2000);
    expect(service.toast()?.message).toBe('B');

    // B lasts 6 s from its own call.
    vi.advanceTimersByTime(3900);
    expect(service.toast()?.message).toBe('B');
    vi.advanceTimersByTime(100);
    expect(service.toast()).toBeNull();
  });

  it('keeps one timer at a time', () => {
    service.show('A');
    service.show('B');
    service.show('C');

    expect(vi.getTimerCount()).toBe(1);
  });

  it('restarts the timer for the same text, with a new id', () => {
    service.show('Saved.');
    const first = service.toast();
    vi.advanceTimersByTime(4000);
    service.show('Saved.');
    const second = service.toast();

    expect(second?.message).toBe('Saved.');
    expect(second?.id).not.toBe(first?.id);

    vi.advanceTimersByTime(5900);
    expect(service.toast()?.message).toBe('Saved.');
    vi.advanceTimersByTime(100);
    expect(service.toast()).toBeNull();
  });

  it('clears the timer when the service is destroyed', () => {
    service.show('Saved.');
    expect(vi.getTimerCount()).toBe(1);

    TestBed.resetTestingModule();

    expect(vi.getTimerCount()).toBe(0);
  });
});
