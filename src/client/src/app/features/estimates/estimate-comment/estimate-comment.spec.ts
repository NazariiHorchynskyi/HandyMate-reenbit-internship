import { TestBed } from '@angular/core/testing';
import { text } from '../estimates.testing';
import { EstimateComment } from './estimate-comment';

/*
 * The quoted comment of a Rejected Estimate (Design Note 4.6-T2 tests, section 4.2): the Customer's first name only
 * (the BA, 4 Dec). A business Customer's name waits for the BA (section 4.4), so only a person's name is tested.
 */

describe('EstimateComment', () => {
  it.each(['Dana Pryor', '  Dana   Pryor ', 'Dana'])(
    'starts with the first name of "%s" and shows the comment in quotes as plain text',
    async (customerName) => {
      const fixture = TestBed.createComponent(EstimateComment);
      fixture.componentRef.setInput('customerName', customerName);
      fixture.componentRef.setInput('comment', 'Can you do <b>$250</b>?');
      fixture.detectChanges();
      await fixture.whenStable();

      const root = fixture.nativeElement as HTMLElement;
      const shown = text(root);
      expect(shown.startsWith('Dana asked:'), shown).toBe(true);
      expect(shown).not.toContain('Pryor');
      expect(shown).toContain('“Can you do <b>$250</b>?”');
      expect(root.querySelector('b')).toBeNull();
    },
  );
});
