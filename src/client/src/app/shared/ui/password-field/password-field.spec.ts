import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, form, readonly } from '@angular/forms/signals';
import { PasswordField } from './password-field';

@Component({
  imports: [FormField, PasswordField],
  template: `
    <label for="pw">New password</label>
    <app-password-field
      [formField]="form.password"
      inputId="pw"
      hintId="pw-hint"
      errorId="pw-error"
      [errorShown]="errorShown()"
    />
  `,
})
class HostComponent {
  readonly model = signal({ password: '' });
  readonly locked = signal(false);
  readonly errorShown = signal(false);
  readonly form = form(this.model, (path) => {
    readonly(path, () => this.locked());
  });
}

describe('PasswordField', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  beforeEach(async () => {
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  function input(): HTMLInputElement {
    return fixture.nativeElement.querySelector('input') as HTMLInputElement;
  }

  function toggle(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('button') as HTMLButtonElement;
  }

  function toggleText(): string {
    return toggle().textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  async function type(value: string) {
    input().value = value;
    input().dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it('renders one password input with the given id, so the label works', () => {
    expect(input().id).toBe('pw');
    expect(input().type).toBe('password');
    expect(input().getAttribute('autocomplete')).toBe('new-password');
    expect(input().getAttribute('autocapitalize')).toBe('none');
    expect(input().getAttribute('spellcheck')).toBe('false');
    expect(input().placeholder).toBe('************');
    expect(fixture.nativeElement.querySelector('label[for="pw"]')).not.toBeNull();
  });

  it('hints a new password to password managers by default', () => {
    expect(input().getAttribute('autocomplete')).toBe('new-password');
  });

  it('sets the autocomplete hint the page asks for on the input, not on the host', async () => {
    const fieldFixture = TestBed.createComponent(PasswordField);
    fieldFixture.componentRef.setInput('inputId', 'x');
    fieldFixture.componentRef.setInput('autocomplete', 'current-password');
    await fieldFixture.whenStable();

    expect(fieldFixture.nativeElement.querySelector('input').getAttribute('autocomplete')).toBe(
      'current-password',
    );
    expect(fieldFixture.nativeElement.getAttribute('autocomplete')).toBeNull();
  });

  it('writes what is typed into the form model', async () => {
    await type('Abcdefg1');

    expect(host.model().password).toBe('Abcdefg1');
  });

  it('shows what the model holds', async () => {
    host.model.set({ password: 'FromModel1' });
    await fixture.whenStable();

    expect(input().value).toBe('FromModel1');
  });

  it('shows and hides the password without losing it', async () => {
    await type('Secret123');
    expect(toggleText()).toBe('Show password');
    expect(toggle().getAttribute('aria-controls')).toBe('pw');
    expect(toggle().type).toBe('button');

    toggle().click();
    await fixture.whenStable();
    expect(input().type).toBe('text');
    expect(toggleText()).toBe('Hide password');

    toggle().click();
    await fixture.whenStable();
    expect(input().type).toBe('password');
    expect(toggleText()).toBe('Show password');
    expect(input().value).toBe('Secret123');
  });

  it('is read-only while the form says so, and still shows the password', async () => {
    await type('Secret123');

    host.locked.set(true);
    await fixture.whenStable();

    expect(input().readOnly).toBe(true);
    expect(input().value).toBe('Secret123');

    host.locked.set(false);
    await fixture.whenStable();
    expect(input().readOnly).toBe(false);
  });

  it('points to the hint, and to the errors only while the page shows them', async () => {
    expect(input().getAttribute('aria-describedby')).toBe('pw-hint');
    expect(input().getAttribute('aria-invalid')).toBeNull();

    host.errorShown.set(true);
    await fixture.whenStable();

    expect(input().getAttribute('aria-describedby')).toBe('pw-hint pw-error');
    expect(input().getAttribute('aria-invalid')).toBe('true');
  });

  it('is focused by focusBoundControl()', () => {
    host.form.password().focusBoundControl();

    expect(document.activeElement).toBe(input());
  });

  it('marks the field as touched when the user leaves it', async () => {
    expect(host.form.password().touched()).toBe(false);

    input().dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    expect(host.form.password().touched()).toBe(true);
  });

  it('does not copy native attributes of its host onto the input', async () => {
    const fieldFixture = TestBed.createComponent(PasswordField);
    fieldFixture.componentRef.setInput('inputId', 'x');
    fieldFixture.nativeElement.setAttribute('aria-label', 'host label');
    await fieldFixture.whenStable();

    expect(fieldFixture.nativeElement.querySelector('input').getAttribute('aria-label')).toBeNull();
  });
});
