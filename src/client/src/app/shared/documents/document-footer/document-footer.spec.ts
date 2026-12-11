import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { controlsNamed, isInactive, text } from '../documents.testing';
import { DocumentFooter } from './document-footer';

/*
 * The shared link footer of the Estimate and the Invoice screens (Design Note 5.3-T2, decisions 1 and 4, option D1):
 * **Generate link** while there is no link, else "The link works until MM/DD/YYYY." and **Copy link**, in the sticky
 * action bar. It knows no status: each screen decides when to show it, and Revise stays with the Estimate's own footer.
 * A host binds the inputs. Found by visible text and accessible name only.
 *
 * Red by design until the build (5.3-T2, step 3).
 */

@Component({
  selector: 'app-document-footer-host',
  imports: [DocumentFooter],
  template: `
    <app-document-footer
      [link]="link()"
      [worksUntil]="worksUntil()"
      [generating]="generating()"
      (generateRequested)="generated = generated + 1"
      (copyRequested)="copied = copied + 1"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class FooterHost {
  readonly link = signal<string | null>(null);
  readonly worksUntil = signal<string | null>(null);
  readonly generating = signal(false);
  readonly footer = viewChild.required(DocumentFooter);
  generated = 0;
  copied = 0;
}

describe('DocumentFooter', () => {
  let fixture: ComponentFixture<FooterHost>;

  beforeEach(() => {
    fixture = TestBed.createComponent(FooterHost);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
  });

  afterEach(() => (fixture.nativeElement as HTMLElement).remove());

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function button(name: string): HTMLElement | null {
    return controlsNamed(root(), name)[0] ?? null;
  }

  it('with no link shows Generate link in the sticky action bar, and a tap asks for it once', async () => {
    await render();

    const generate = button('Generate link');
    expect(generate, 'Generate link').not.toBeNull();
    expect(generate!.closest('app-sticky-action-bar'), 'in the sticky action bar').not.toBeNull();
    expect(button('Copy link')).toBeNull();
    expect(text(root())).not.toContain('works until');

    generate!.click();

    expect(fixture.componentInstance.generated).toBe(1);
  });

  it('while generating keeps Generate link in the Tab order but inactive and busy, and a tap does nothing', async () => {
    fixture.componentInstance.generating.set(true);
    await render();

    const generate = button('Generate link');
    expect(generate, 'Generate link').not.toBeNull();
    expect(isInactive(generate!)).toBe(true);
    expect(generate!.getAttribute('aria-busy')).toBe('true');

    generate!.click();

    expect(fixture.componentInstance.generated).toBe(0);
  });

  it('with a link shows "The link works until …" and Copy link, which asks for the copy', async () => {
    fixture.componentInstance.link.set('https://app.example.com/i/q7Lm2Xv9TzR4kWb8Nc1PdA');
    fixture.componentInstance.worksUntil.set('12/15/2026');
    await render();

    expect(text(root())).toContain('The link works until 12/15/2026.');
    const copyLink = button('Copy link');
    expect(copyLink, 'Copy link').not.toBeNull();
    expect(copyLink!.closest('app-sticky-action-bar'), 'in the sticky action bar').not.toBeNull();
    expect(button('Generate link')).toBeNull();

    copyLink!.click();

    expect(fixture.componentInstance.copied).toBe(1);
    expect(fixture.componentInstance.generated).toBe(0);
  });

  it('focusCopy moves the focus to Copy link', async () => {
    fixture.componentInstance.link.set('https://app.example.com/i/q7Lm2Xv9TzR4kWb8Nc1PdA');
    await render();

    fixture.componentInstance.footer().focusCopy();

    expect(button('Copy link'), 'Copy link').not.toBeNull();
    expect(document.activeElement).toBe(button('Copy link'));
  });

  it('never shows Revise', async () => {
    await render();
    expect(button('Revise')).toBeNull();

    fixture.componentInstance.link.set('https://app.example.com/i/q7Lm2Xv9TzR4kWb8Nc1PdA');
    await render();
    expect(button('Revise')).toBeNull();
  });
});
