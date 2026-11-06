import { TestBed } from '@angular/core/testing';
import { FieldError } from './field-error';

describe('FieldError', () => {
  function render(messages: readonly string[]) {
    const fixture = TestBed.createComponent(FieldError);
    fixture.componentRef.setInput('errorId', 'password-error');
    fixture.componentRef.setInput('messages', messages);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('#password-error');
  }

  it('lists each error on its own line with an icon, under the given id', () => {
    const list = render(['Use at least 8 characters.', 'Add a digit (0–9).']);

    const items = [...(list?.querySelectorAll('li') ?? [])];
    expect(list?.tagName).toBe('UL');
    expect(items.map((item) => item.textContent?.trim())).toEqual([
      'Use at least 8 characters.',
      'Add a digit (0–9).',
    ]);
    items.forEach((item) => expect(item.querySelector('app-icon')).not.toBeNull());
  });

  it('shows a single error as a list of one', () => {
    const list = render(['Enter an email like name@example.com.']);

    expect(list?.querySelectorAll('li').length).toBe(1);
  });
});
