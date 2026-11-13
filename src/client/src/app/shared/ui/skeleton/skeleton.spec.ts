import { TestBed } from '@angular/core/testing';
import { Skeleton } from './skeleton';

describe('Skeleton', () => {
  it('is an empty block hidden from screen readers', () => {
    const fixture = TestBed.createComponent(Skeleton);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.getAttribute('aria-hidden')).toBe('true');
    expect(host.childElementCount).toBe(0);
    expect(host.textContent).toBe('');
  });
});
