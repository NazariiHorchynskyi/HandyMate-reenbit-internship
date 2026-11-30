import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LOAD_ERROR_TEXT, LOAD_ERROR_TITLE, LoadError } from './load-error';

describe('LoadError', () => {
  let fixture: ComponentFixture<LoadError>;

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(LoadError);
    fixture.detectChanges();
  });

  it('announces a bold title and a grey line, then an outlined Try again button', () => {
    const alert = root().querySelector('[role="alert"]')!;

    expect(alert.querySelector('h2')?.textContent?.trim()).toBe("Couldn't load.");
    expect(alert.querySelector('p')?.textContent?.trim()).toBe('Check your signal and try again.');
    expect(LOAD_ERROR_TITLE).toBe("Couldn't load.");
    expect(LOAD_ERROR_TEXT).toBe('Check your signal and try again.');
    const retry = root().querySelector<HTMLButtonElement>('button')!;
    expect(retry.textContent?.trim()).toBe('Try again');
    expect(retry.type).toBe('button');
  });

  it('emits retry on Try again', () => {
    const retried = vi.fn();
    fixture.componentInstance.retry.subscribe(retried);

    root().querySelector('button')!.click();

    expect(retried).toHaveBeenCalledOnce();
  });

  it('shows the words it is given, and no line when the text is empty', () => {
    fixture.componentRef.setInput('title', "Couldn't load your visits.");
    fixture.componentRef.setInput('text', '');
    fixture.detectChanges();

    expect(root().querySelector('h2')?.textContent?.trim()).toBe("Couldn't load your visits.");
    expect(root().querySelector('p')).toBeNull();
  });
});
