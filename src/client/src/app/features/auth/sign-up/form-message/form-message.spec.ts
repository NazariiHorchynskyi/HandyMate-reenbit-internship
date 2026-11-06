import { TestBed } from '@angular/core/testing';
import { SignUpFormMessage } from './form-message';

describe('SignUpFormMessage', () => {
  it('is an alert with an icon and the words, and takes focus', () => {
    const fixture = TestBed.createComponent(SignUpFormMessage);
    fixture.componentRef.setInput('message', 'Too many attempts.');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    fixture.componentInstance.focus();

    expect(host.getAttribute('role')).toBe('alert');
    expect(host.textContent?.trim()).toBe('Too many attempts.');
    expect(host.querySelector('app-icon')).not.toBeNull();
    expect(document.activeElement).toBe(host);
  });
});
