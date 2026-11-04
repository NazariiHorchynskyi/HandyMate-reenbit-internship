import { TestBed } from '@angular/core/testing';
import { FieldError } from './field-error';

describe('FieldError', () => {
  it('shows the words with an icon under the given id', () => {
    const fixture = TestBed.createComponent(FieldError);
    fixture.componentRef.setInput('errorId', 'email-error');
    fixture.componentRef.setInput('message', 'Enter an email like name@example.com.');
    fixture.detectChanges();

    const line = (fixture.nativeElement as HTMLElement).querySelector('#email-error');
    expect(line?.textContent?.trim()).toBe('Enter an email like name@example.com.');
    expect(line?.querySelector('app-icon')).not.toBeNull();
  });
});
