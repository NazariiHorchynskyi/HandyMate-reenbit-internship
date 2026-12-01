import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CustomerListItemResponse, CustomersClient } from '../../../api/generated/api-client';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { JobService } from '../job.service';
import { NewJobPage } from './new-job-page';

/*
 * The New job page with the real Choose customer and Visit sheet (no `overrideComponent`), so the real `chosen` and
 * `closed` outputs are proven (the Visit sheet's `saved` and `deleted` in `new-job-page-visits.spec.ts`). The
 * server is stubbed at the client: the list has two Customers, one of them with no Address. Everything is found by
 * role, accessible name and visible text only.
 */

const ANA: CustomerListItemResponse = {
  id: 'id-ana',
  name: 'Ana Ruiz',
  email: 'ana.r@example.com',
  phones: ['5552345678'],
  firstAddress: '12 Oak St, Austin, TX',
};

/** No Address: its list row has no `firstAddress`. */
const BEN: CustomerListItemResponse = {
  id: 'id-ben',
  name: 'Ben Cole',
  email: 'ben.c@example.com',
  phones: [],
  firstAddress: undefined,
};

describe('NewJobPage with the real Choose customer and Visit sheet', () => {
  let fixture: ComponentFixture<NewJobPage>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        ToastService,
        { provide: JobService, useValue: { create: () => of(), visitsOn: () => of([]) } },
        {
          provide: CustomersClient,
          useValue: { listCustomers: () => of({ items: [ANA, BEN], archivedCount: 0 }) },
        },
      ],
    });
    fixture = TestBed.createComponent(NewJobPage);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    await settle();
  });

  afterEach(() => (fixture.nativeElement as HTMLElement).remove());

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  }

  function text(element: Element): string {
    return (element.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  /** The button whose accessible name is, or whose text starts with, `name`. */
  function button(name: string): HTMLButtonElement {
    const found = [...root().querySelectorAll('button')].find(
      (candidate) =>
        candidate.getAttribute('aria-label') === name ||
        text(candidate) === name ||
        text(candidate).startsWith(name),
    );
    if (!found) {
      throw new Error(`No button "${name}"`);
    }
    return found;
  }

  function dialogNamed(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find((candidate) => {
        const id = candidate.getAttribute('aria-labelledby') ?? '';
        const label = id ? root().querySelector(`[id="${id}"]`) : null;
        return label !== null && text(label) === name;
      }) ?? null
    );
  }

  async function tap(name: string): Promise<void> {
    button(name).click();
    await settle();
  }

  /** The text field labelled `name`. */
  function field(name: string): HTMLInputElement | HTMLTextAreaElement {
    const label = [...root().querySelectorAll('label')].find(
      (candidate) => text(candidate) === name,
    );
    const found = label ? root().querySelector<HTMLInputElement>(`[id="${label.htmlFor}"]`) : null;
    if (!found) {
      throw new Error(`No field "${name}"`);
    }
    return found;
  }

  async function type(name: string, value: string): Promise<void> {
    const element = field(name);
    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  it('shows the Customer picked in the real Choose customer on the Customer row', async () => {
    await tap('Choose customer');
    expect(dialogNamed('Choose customer')).not.toBeNull();
    expect(dialogNamed('New job')).toBeNull();

    await tap(ANA.name);

    expect(dialogNamed('Choose customer')).toBeNull();
    expect(dialogNamed('New job')).not.toBeNull();
    const row = text(button(ANA.name));
    expect(row).toContain(ANA.name);
    expect(row).toContain(ANA.email);
  });

  it('returns to the form with the Customer kept on "‹ New job" of the real Choose customer', async () => {
    await tap('Choose customer');
    await tap(ANA.name);

    await tap(ANA.name);
    expect(dialogNamed('Choose customer')).not.toBeNull();
    await tap('New job');

    expect(dialogNamed('Choose customer')).toBeNull();
    expect(dialogNamed('New job')).not.toBeNull();
    expect(text(button(ANA.name))).toContain(ANA.email);
  });

  it('fills the Address from the list row of the real Choose customer, and clears it for a row without one', async () => {
    await tap('Choose customer');
    await tap(ANA.name);

    expect(field('Address').value).toBe(ANA.firstAddress);

    await tap(ANA.name);
    await tap(BEN.name);

    expect(text(button(BEN.name))).toContain(BEN.email);
    expect(field('Address').value).toBe('');
  });

  it('keeps an Address edited by hand when the same Customer is picked again in the real Choose customer', async () => {
    await tap('Choose customer');
    await tap(ANA.name);
    await type('Address', '55 Typed St, Austin, TX');

    await tap(ANA.name);
    expect(dialogNamed('Choose customer')).not.toBeNull();
    await tap(ANA.name);

    expect(dialogNamed('New job')).not.toBeNull();
    expect(field('Address').value).toBe('55 Typed St, Austin, TX');
  });

  it('returns to the form on the ✕ of the real Visit sheet', async () => {
    await tap('Add visit');
    expect(dialogNamed('Add visit')).not.toBeNull();
    expect(dialogNamed('New job')).toBeNull();

    button('Close').click();
    await settle();

    expect(dialogNamed('Add visit')).toBeNull();
    expect(dialogNamed('New job')).not.toBeNull();
  });
});
