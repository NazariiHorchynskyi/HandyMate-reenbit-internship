import { TestBed } from '@angular/core/testing';
import { text } from '../documents.testing';
import { DocumentComment } from './document-comment';

/*
 * The quoted comment of a Rejected Estimate (Design Note 4.6-T2 tests, section 4.2): the Customer's first name only
 * (the BA, 4 Dec). A business Customer's name waits for the BA (section 4.4), so only a person's name is tested.
 */

describe('DocumentComment', () => {
  it.each(['Dana Pryor', '  Dana   Pryor ', 'Dana'])(
    'starts with the first name of "%s" and shows the comment in straight quotes (BUG-030) as plain text',
    async (customerName) => {
      const fixture = TestBed.createComponent(DocumentComment);
      fixture.componentRef.setInput('customerName', customerName);
      fixture.componentRef.setInput('comment', 'Can you do <b>$250</b>?');
      fixture.detectChanges();
      await fixture.whenStable();

      const root = fixture.nativeElement as HTMLElement;
      const shown = text(root);
      expect(shown.startsWith('Dana asked:'), shown).toBe(true);
      expect(shown).not.toContain('Pryor');
      expect(shown).toContain('"Can you do <b>$250</b>?"');
      expect(root.querySelector('b')).toBeNull();
    },
  );

  it('keeps the line breaks of the comment (white-space: pre-line, Design Note 4.8-T2 risk 10)', async () => {
    const fixture = TestBed.createComponent(DocumentComment);
    fixture.componentRef.setInput('customerName', 'Dana Pryor');
    fixture.componentRef.setInput('comment', 'Skip the hedge.\nCall me first.');
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.detectChanges();
    await fixture.whenStable();

    const comment = (fixture.nativeElement as HTMLElement).querySelector('.comment')!;
    expect(getComputedStyle(comment).whiteSpace).toBe('pre-line');
    expect(comment.textContent).toContain('Skip the hedge.\nCall me first.');
    (fixture.nativeElement as HTMLElement).remove();
  });
});
