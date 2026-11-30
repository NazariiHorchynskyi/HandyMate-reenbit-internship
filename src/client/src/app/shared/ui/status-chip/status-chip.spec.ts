import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StatusChip, StatusFamily } from './status-chip';

/*
 * The status chip (Design Note 3.5-T2b, section 4.1): the word, the class of its family and an accessible name with
 * the word, so the colour is never the only signal. The colours themselves are not testable in jsdom.
 */

const FAMILIES: readonly StatusFamily[] = ['neutral', 'info', 'success', 'warning', 'danger'];

describe('StatusChip', () => {
  let fixture: ComponentFixture<StatusChip>;

  function host(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function show(word: string, family: StatusFamily): void {
    fixture = TestBed.createComponent(StatusChip);
    fixture.componentRef.setInput('word', word);
    fixture.componentRef.setInput('family', family);
    fixture.detectChanges();
  }

  it('shows the word with the class of its family and of no other family', () => {
    for (const family of FAMILIES) {
      show('Active', family);

      expect(host().textContent?.trim(), family).toBe('Active');
      expect(host().classList.contains(`chip-${family}`), family).toBe(true);
      for (const other of FAMILIES.filter((candidate) => candidate !== family)) {
        expect(host().classList.contains(`chip-${other}`), `${family} has ${other}`).toBe(false);
      }
    }
  });

  it('has an accessible name with the word: not hidden and no label in its place', () => {
    show('Canceled', 'danger');

    const hidden = [host(), ...host().querySelectorAll('*')].filter(
      (element) => element.getAttribute('aria-hidden') === 'true',
    );
    // The word itself names the chip (Design Note 3.5-T2b, decision 2): no aria-label in its place.
    expect(host().getAttribute('aria-label')).toBeNull();
    expect(host().getAttribute('aria-labelledby')).toBeNull();
    expect(host().querySelector('[aria-label], [aria-labelledby], [role="img"]')).toBeNull();
    expect(host().textContent?.trim() ?? '').toContain('Canceled');
    expect(hidden.some((element) => element.textContent?.includes('Canceled'))).toBe(false);
  });
});
