import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastOutlet } from './toast-outlet';
import { TOAST_DURATION_MS, ToastService } from './toast.service';

describe('ToastOutlet', () => {
  let fixture: ComponentFixture<ToastOutlet>;
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [ToastService] });
    service = TestBed.inject(ToastService);
    fixture = TestBed.createComponent(ToastOutlet);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const host = () => fixture.nativeElement as HTMLElement;
  const blocks = () => [...host().querySelectorAll('.toast')];

  function show(message: string): void {
    service.show(message);
    fixture.detectChanges();
  }

  it('is a polite, atomic live region before any toast, with nothing in it', () => {
    expect(host().getAttribute('role')).toBe('status');
    expect(host().getAttribute('aria-live')).toBe('polite');
    expect(host().getAttribute('aria-atomic')).toBe('true');
    expect(host().children.length).toBe(0);
  });

  it('adds the text inside the live region, which stays the same element', () => {
    show('Saved.');

    expect(blocks().map((block) => block.textContent?.trim())).toEqual(['Saved.']);
    expect(blocks()[0].parentElement).toBe(host());
    expect(host().getAttribute('role')).toBe('status');
  });

  it('holds its text and one decorative check icon: no button, link or role', () => {
    show('Saved.');

    const block = blocks()[0];
    expect(block.textContent?.trim()).toBe('Saved.');
    const icons = [...block.querySelectorAll('svg')];
    expect(icons.length).toBe(1);
    expect(icons[0].closest('[aria-hidden="true"]')).not.toBeNull();
    expect(block.querySelector('button, a, [role]')).toBeNull();
    expect(block.getAttribute('role')).toBeNull();
  });

  it('holds only its text, with no icon, for a toast shown with icon: false (a failure or a notice)', () => {
    service.show("Couldn't load.", { icon: false });
    fixture.detectChanges();

    const block = blocks()[0];
    expect(block.textContent?.trim()).toBe("Couldn't load.");
    expect(block.querySelector('svg')).toBeNull();
  });

  it('replaces the block with the next toast instead of adding a second one', () => {
    show('A');
    show('B');

    expect(blocks().map((block) => block.textContent?.trim())).toEqual(['B']);
  });

  it('removes the block when the toast expires, and keeps the live region', () => {
    show('Saved.');

    vi.advanceTimersByTime(TOAST_DURATION_MS);
    fixture.detectChanges();

    expect(blocks()).toEqual([]);
    expect(host().getAttribute('role')).toBe('status');
  });
});
