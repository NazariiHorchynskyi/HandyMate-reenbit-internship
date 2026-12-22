import { provideLocationMocks } from '@angular/common/testing';
import { DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { NEVER, Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiProblemDetails,
  ApiProblemDetailsCode,
  SwaggerException,
} from '../../../api/generated/api-client';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CatalogItem, CatalogItemType, TaxStatus } from '../../../shared/items/catalog-item';
import { CatalogItemService } from '../../../shared/items/catalog-item.service';
import { ItemForm } from '../../../shared/items/item-form/item-form';
import { MyItemsPage } from './my-items-page';

/**
 * Delete an item (Design Note 2.4-T6b; layouts and note of 2.4-T6a): from the item menu and from the Edit item form,
 * through the confirm dialog. The page owns the whole flow, so the form case is a page test too: the form only emits
 * `deleteRequested` (2.4-T5b), and these tests emit it on the `ItemForm` the page shows (2.4-T5c).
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

/** Deliberately not in My Items order, so a list that is not sorted can't pass by chance. */
const ITEMS: CatalogItem[] = [PAINT, LONG_ITEM, AC_REPAIR];

/** The names of `ITEMS` in My Items order (letters A–Z, case ignored). */
const MY_ITEMS_ORDER = ['AC repair', LONG_NAME, 'Paint touch-up'];

const DIALOG_TEXT = 'Documents already created keep this line.';
const BANNER_TEXT = "Couldn't delete. Check your signal and try again.";

type Source = 'menu' | 'form';

function failWith(error: unknown): Observable<void> {
  return throwError(() => error);
}

/** What the generated client throws when the server sends a problem body: the plain object, not a `SwaggerException`. */
function problem(status: number, code: ApiProblemDetailsCode): ApiProblemDetails {
  return { type: 'about:blank', title: 'x', status, code };
}

/** A `404`, as the client throws it with no body and with the server's problem body. */
const NOT_FOUND = [
  {
    label: 'an empty body',
    failure: () => failWith(new SwaggerException('Not Found', 404, '', {}, null)),
  },
  {
    label: 'a problem body',
    failure: () => failWith(problem(404, ApiProblemDetailsCode.Resource_not_found)),
  },
];

/** A failure that is not a `404`: no connection, and a server error with and without a body. */
const SAVE_FAILURES = [
  {
    label: 'no connection',
    failure: () => failWith(new SwaggerException('Unknown Error', 0, '', {}, null)),
  },
  {
    label: 'a server error with an empty body',
    failure: () => failWith(new SwaggerException('Server Error', 500, '', {}, null)),
  },
  {
    label: 'a server error with a problem body',
    failure: () => failWith(problem(500, ApiProblemDetailsCode.Server_unexpected)),
  },
];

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
        provideLocationMocks(),
        provideRouter([]),
        { provide: CatalogItemService, useValue: { list, delete: remove } },
        ToastService,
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

  /** The Edit form the page shows, or an error: a test that needs it must fail when the page shows none. */
  function form(): DebugElement {
    const found = fixture.debugElement.query(By.directive(ItemForm));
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

  function dialogButton(text: string): HTMLButtonElement {
    const found = [...dialog().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === text,
    );
    if (!found) {
      throw new Error(`The dialog has no "${text}" button.`);
    }
    return found;
  }

  function dialogButtons(): string[] {
    return [...dialog().querySelectorAll('button')].map((b) => b.textContent!.trim());
  }

  async function press(text: string): Promise<void> {
    dialogButton(text).click();
    await settle();
  }

  /**
   * Where the failure banner must be: in the open form when the delete started there (a banner behind the form's
   * sheet would not be seen), else on the page.
   */
  function bannerScope(source: Source): HTMLElement {
    return source === 'form' ? (form().nativeElement as HTMLElement) : root();
  }

  function bannerText(source: Source): string | undefined {
    return bannerScope(source).querySelector('app-banner .text')?.textContent?.trim();
  }

  function retryButton(source: Source): HTMLButtonElement {
    const found = [...bannerScope(source).querySelectorAll('app-banner button')].find(
      (b) => b.textContent?.trim() === 'Try again',
    );
    if (!found) {
      throw new Error('The failure banner has no "Try again" button.');
    }
    return found as HTMLButtonElement;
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
      (form().componentInstance as ItemForm).deleteRequested.emit();
    }
    await settle();
  }

  /** The item is gone, the Provider is back on My Items: the rest in My Items order, no reload, no banner, no toast. */
  function expectDeleted(name: string): void {
    expect(dialogOpen()).toBe(false);
    expect(formOpen()).toBe(false);
    expect(rowNames()).toEqual(MY_ITEMS_ORDER.filter((n) => n !== name));
    expect(list).toHaveBeenCalledTimes(1);
    expect(query('app-banner')).toBeNull();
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

    it('puts Keep item first and the focus on it, so a stray Enter keeps the item', async () => {
      create(of(undefined));
      await settle();

      await startDelete(source, 'AC repair');

      expect(dialogButtons()).toEqual(['Keep item', 'Delete']);
      expect(document.activeElement).toBe(dialogButton('Keep item'));
    });

    it('Keep item closes the dialog, sends nothing and keeps the item (and the form)', async () => {
      create(of(undefined));
      await settle();
      await startDelete(source, 'AC repair');

      await press('Keep item');

      expect(dialogOpen()).toBe(false);
      expect(remove).not.toHaveBeenCalled();
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);
      expect(formOpen()).toBe(source === 'form');
      expect(TestBed.inject(ToastService).toast()).toBeNull();
    });

    it.each([AC_REPAIR, PAINT])(
      'Delete sends DELETE for $name, and the Provider is back on My Items with that item gone, with no toast',
      async (item) => {
        create(of(undefined));
        await settle();
        await startDelete(source, item.name);

        await press('Delete');

        expect(remove).toHaveBeenCalledTimes(1);
        expect(remove).toHaveBeenCalledWith(item.id);
        expectDeleted(item.name);
      },
    );

    it('while Delete is on its way shows a spinner, sends one DELETE and ignores a second tap and Keep item', async () => {
      const answer = new Subject<void>();
      create(answer);
      await settle();
      await startDelete(source, 'AC repair');

      await press('Delete');

      expect(remove).toHaveBeenCalledTimes(1);
      expect(dialogOpen()).toBe(true);
      expect(dialogButton('Delete').getAttribute('aria-busy')).toBe('true');
      expect(dialogButton('Delete').querySelector('app-spinner')).not.toBeNull();

      await press('Delete');
      await press('Keep item');

      expect(remove).toHaveBeenCalledTimes(1);
      expect(dialogOpen()).toBe(true);
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);

      answer.next();
      answer.complete();
      await settle();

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

    it.each(NOT_FOUND)(
      'treats a 404 with $label as deleted: the item just disappears, with no message',
      async ({ failure }) => {
        create(failure());
        await settle();
        await startDelete(source, 'AC repair');

        await press('Delete');

        expect(remove).toHaveBeenCalledTimes(1);
        expectDeleted('AC repair');
      },
    );

    it.each(SAVE_FAILURES)(
      'after $label shows "Couldn\'t save…" with Try again and keeps the item; Try again sends DELETE again',
      async ({ failure }) => {
        // Not the first row: Try again must remember the item once the dialog is gone, not fall back to row one.
        create(failure(), of(undefined));
        await settle();
        await startDelete(source, 'Paint touch-up');

        await press('Delete');

        expect(remove).toHaveBeenCalledTimes(1);
        expect(remove).toHaveBeenCalledWith('id-paint');
        expect(dialogOpen()).toBe(false);
        expect(bannerText(source)).toBe(BANNER_TEXT);
        expect(rowNames()).toEqual(MY_ITEMS_ORDER);
        expect(formOpen()).toBe(source === 'form');
        expect(TestBed.inject(ToastService).toast()).toBeNull();

        retryButton(source).click();
        await settle();

        expect(remove).toHaveBeenCalledTimes(2);
        expect(remove).toHaveBeenLastCalledWith('id-paint');
        expectDeleted('Paint touch-up');
      },
    );

    it('treats a 404 on Try again as deleted: the first DELETE may have got through and only its answer was lost', async () => {
      const [lost] = SAVE_FAILURES;
      const [gone] = NOT_FOUND;
      create(lost.failure(), gone.failure());
      await settle();
      await startDelete(source, 'Paint touch-up');
      await press('Delete');
      expect(bannerText(source)).toBe(BANNER_TEXT);

      retryButton(source).click();
      await settle();

      expect(remove).toHaveBeenCalledTimes(2);
      expect(remove).toHaveBeenLastCalledWith('id-paint');
      expectDeleted('Paint touch-up');
    });
  });

  describe('beyond the card (Design Note 2.4-T6c)', () => {
    function openEditForm(name: string): Promise<void> {
      row(name).querySelector<HTMLButtonElement>('app-item-row button.main')!.click();
      return settle();
    }

    it('moves the focus to the search field once the item is gone', async () => {
      create(of(undefined));
      await settle();
      await startDelete('menu', 'AC repair');

      await press('Delete');

      expect(document.activeElement).toBe(query('#item-search'));
    });

    it.each(['menu', 'form'] as const)(
      'moves the focus to Add item once the last item is gone (from the %s): the empty list has no search field',
      async (source) => {
        create(of(undefined));
        await settle();
        for (const name of MY_ITEMS_ORDER) {
          await startDelete(source, name);
          await press('Delete');
        }

        expect(rowNames()).toEqual([]);
        expect(query('#item-search')).toBeNull();
        const add = query<HTMLButtonElement>('app-sticky-action-bar button');
        expect(add?.textContent?.trim()).toBe('Add item');
        expect(document.activeElement).toBe(add);
      },
    );

    it('a dialog open over the form goes with the form (Back) and does not come back in the next one', async () => {
      create(of(undefined));
      await settle();
      await startDelete('form', 'AC repair');

      (form().componentInstance as ItemForm).closed.emit();
      await settle();
      expect(formOpen()).toBe(false);
      expect(dialogOpen()).toBe(false);

      await openEditForm('Paint touch-up');
      expect(formOpen()).toBe(true);
      expect(dialogOpen()).toBe(false);
    });

    it('a failure answered after the form closed shows its banner on the list, not in the next form', async () => {
      const answer = new Subject<void>();
      create(answer);
      await settle();
      await startDelete('form', 'AC repair');
      await press('Delete');
      (form().componentInstance as ItemForm).closed.emit();
      await settle();

      answer.error(new SwaggerException('Unknown Error', 0, '', {}, null));
      await settle();
      expect(bannerText('menu')).toBe(BANNER_TEXT);

      await openEditForm('Paint touch-up');
      expect(form().nativeElement.querySelector('app-banner')).toBeNull();
    });
  });
});
