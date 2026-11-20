import { DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { SwaggerException } from '../../../api/generated/api-client';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CatalogItem, CatalogItemType, TaxStatus } from '../catalog-item';
import { CatalogItemService } from '../catalog-item.service';
import { MyItemsPage } from './my-items-page';

/**
 * Delete an item (Design Note 2.4-T6b; layouts and note of 2.4-T6a): from the item menu and from the Edit item form,
 * through the confirm dialog. The page owns the whole flow, so the form case is a page test too: the form only emits
 * `deleteRequested` (2.4-T5b), and these tests emit it on the `app-item-form` the page shows (2.4-T5c).
 */

const AC_REPAIR: CatalogItem = {
  id: 'id-ac',
  name: 'AC repair',
  unitPrice: 1234.56,
  type: CatalogItemType.Service,
  taxStatus: TaxStatus.NotTaxable,
  version: 0,
};

const PAINT: CatalogItem = {
  id: 'id-paint',
  name: 'Paint touch-up',
  unitPrice: 85,
  type: CatalogItemType.Service,
  taxStatus: TaxStatus.Taxable,
  version: 2,
};

/** Exactly 100 characters, the longest name an item can have. */
const LONG_NAME =
  'Annual service of a rooftop air conditioning unit: filter, coil cleaning, belt check and safety test';

const LONG_ITEM: CatalogItem = {
  id: 'id-long',
  name: LONG_NAME,
  unitPrice: 999_999.99,
  type: CatalogItemType.Service,
  taxStatus: TaxStatus.Taxable,
  version: 1,
};

const ITEMS: CatalogItem[] = [AC_REPAIR, PAINT, LONG_ITEM];

const DIALOG_TEXT = 'Documents already created keep this line.';
const BANNER_TEXT = "Couldn't save. Check your signal and try again.";

type Source = 'menu' | 'form';

function noConnection(): Observable<void> {
  return throwError(() => new SwaggerException('Unknown Error', 0, '', {}, null));
}

function serverError(): Observable<void> {
  return throwError(() => new SwaggerException('Server Error', 500, '', {}, null));
}

function notFound(): Observable<void> {
  return throwError(() => new SwaggerException('Not Found', 404, '', {}, null));
}

describe('MyItemsPage: delete an item', () => {
  let fixture: ComponentFixture<MyItemsPage>;
  let list: ReturnType<typeof vi.fn>;
  let remove: ReturnType<typeof vi.fn>;

  /**
   * Builds the page with the catalog service stubbed: `list()` answers with `ITEMS`; each call of `delete()` answers
   * with the next of `answers` (the last one repeats; none means it never answers).
   */
  function create(...answers: Observable<void>[]): void {
    let call = 0;
    list = vi.fn(() => of(ITEMS));
    remove = vi.fn(() => (answers.length ? answers[Math.min(call++, answers.length - 1)] : NEVER));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: CatalogItemService, useValue: { list, delete: remove } },
      ],
    });
    fixture = TestBed.createComponent(MyItemsPage);
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function rowNames(): string[] {
    return [...root().querySelectorAll('ul.rows > li app-item-row .name')].map((name) =>
      name.textContent!.trim(),
    );
  }

  function row(name: string): HTMLLIElement {
    return [...root().querySelectorAll<HTMLLIElement>('ul.rows > li')].find(
      (r) => r.querySelector('.name')?.textContent?.trim() === name,
    )!;
  }

  function button(text: string): HTMLButtonElement {
    const found = [...root().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === text,
    );
    if (!found) {
      throw new Error(`The page shows no "${text}" button.`);
    }
    return found;
  }

  /** The Edit form the page shows, or an error: a test that needs it must fail when the page shows none. */
  function form(): DebugElement {
    const found = fixture.debugElement.query(By.css('app-item-form'));
    if (!found) {
      throw new Error('The page shows no Edit item form.');
    }
    return found;
  }

  function formOpen(): boolean {
    return query('app-item-form') !== null;
  }

  /** The confirm dialog, or an error: a test that needs it must fail when the page shows none. */
  function dialog(): HTMLElement {
    const found = query<HTMLElement>('[role="alertdialog"]');
    if (!found) {
      throw new Error('The page shows no confirm dialog.');
    }
    return found;
  }

  function dialogOpen(): boolean {
    return query('[role="alertdialog"]') !== null;
  }

  function dialogButtons(): string[] {
    return [...dialog().querySelectorAll('button')].map((b) => b.textContent!.trim());
  }

  async function press(text: string): Promise<void> {
    const found = [...dialog().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === text,
    );
    if (!found) {
      throw new Error(`The dialog has no "${text}" button.`);
    }
    found.click();
    await settle();
  }

  function bannerText(): string | undefined {
    return query('app-banner .text')?.textContent?.trim();
  }

  /** ⋮ → Delete item on the row, or the row's Edit form → Delete item; the dialog is meant to be open after. */
  async function startDelete(source: Source, name: string): Promise<void> {
    if (source === 'menu') {
      row(name).querySelector<HTMLButtonElement>('button.actions')!.click();
      await settle();
      const action = [...root().querySelectorAll('app-item-menu [role="dialog"] button')].find(
        (b) => b.textContent?.trim() === 'Delete item',
      ) as HTMLButtonElement;
      action.click();
    } else {
      row(name).querySelector<HTMLButtonElement>('app-item-row button.main')!.click();
      await settle();
      (form().componentInstance as { deleteRequested: { emit(): void } }).deleteRequested.emit();
    }
    await settle();
  }

  /** What the list shows once `name` is deleted: the rest of the items, in the order they had. */
  function namesWithout(name: string): string[] {
    return [...ITEMS]
      .map((item) => item.name)
      .filter((n) => n !== name)
      .sort((a, b) => a.localeCompare(b));
  }

  function expectDeleted(name: string): void {
    expect(dialogOpen()).toBe(false);
    expect(formOpen()).toBe(false);
    expect([...rowNames()].sort((a, b) => a.localeCompare(b))).toEqual(namesWithout(name));
    expect(list).toHaveBeenCalledTimes(1);
    expect(bannerText()).toBeUndefined();
    expect(TestBed.inject(ToastService).toast()).toBeNull();
  }

  describe.each([
    { label: 'item menu', source: 'menu' as const },
    { label: 'Edit form', source: 'form' as const },
  ])('from the $label', ({ source }) => {
    it('Delete item opens "Delete AC repair?" with the sentence, Keep item and Delete, and sends nothing', async () => {
      create(of(undefined));
      await settle();

      await startDelete(source, 'AC repair');

      expect(dialog().querySelector('h2')?.textContent?.trim()).toBe('Delete AC repair?');
      expect(dialog().textContent).toContain(DIALOG_TEXT);
      expect(dialogButtons().sort()).toEqual(['Delete', 'Keep item']);
      expect(remove).not.toHaveBeenCalled();
      expect(list).toHaveBeenCalledTimes(1);
      expect(formOpen()).toBe(source === 'form');
    });

    it('Keep item closes the dialog, sends nothing and keeps the item (and the form)', async () => {
      create(of(undefined));
      await settle();
      await startDelete(source, 'AC repair');

      await press('Keep item');

      expect(dialogOpen()).toBe(false);
      expect(remove).not.toHaveBeenCalled();
      expect(rowNames()).toContain('AC repair');
      expect(rowNames()).toHaveLength(ITEMS.length);
      expect(formOpen()).toBe(source === 'form');
      expect(TestBed.inject(ToastService).toast()).toBeNull();
    });

    it('Delete sends DELETE for the item, and the Provider is back on My Items with the item gone, with no toast', async () => {
      create(of(undefined));
      await settle();
      await startDelete(source, 'AC repair');

      await press('Delete');

      expect(remove).toHaveBeenCalledTimes(1);
      expect(remove).toHaveBeenCalledWith('id-ac');
      expectDeleted('AC repair');
    });

    it('shows a name of 100 characters in the title in full: it wraps and is not cut', async () => {
      create(of(undefined));
      await settle();

      await startDelete(source, LONG_NAME);

      const title = dialog().querySelector('h2')!;
      expect(LONG_NAME).toHaveLength(100);
      expect(title.textContent?.trim()).toBe(`Delete ${LONG_NAME}?`);
      const style = getComputedStyle(title);
      expect(style.whiteSpace).not.toBe('nowrap');
      expect(style.textOverflow).not.toBe('ellipsis');
    });

    it('treats a 404 as deleted: the item just disappears, with no message', async () => {
      create(notFound());
      await settle();
      await startDelete(source, 'AC repair');

      await press('Delete');

      expect(remove).toHaveBeenCalledTimes(1);
      expectDeleted('AC repair');
    });

    it.each([
      { label: 'no connection', failure: noConnection },
      { label: 'a server error', failure: serverError },
    ])(
      'after $label shows "Couldn\'t save…" with Try again and keeps the item; Try again sends DELETE again',
      async ({ failure }) => {
        create(failure(), of(undefined));
        await settle();
        await startDelete(source, 'AC repair');

        await press('Delete');

        expect(remove).toHaveBeenCalledTimes(1);
        expect(dialogOpen()).toBe(false);
        expect(bannerText()).toBe(BANNER_TEXT);
        expect(rowNames()).toContain('AC repair');
        expect(rowNames()).toHaveLength(ITEMS.length);
        expect(formOpen()).toBe(source === 'form');
        expect(TestBed.inject(ToastService).toast()).toBeNull();

        button('Try again').click();
        await settle();

        expect(remove).toHaveBeenCalledTimes(2);
        expect(remove).toHaveBeenLastCalledWith('id-ac');
        expectDeleted('AC repair');
      },
    );
  });
});
