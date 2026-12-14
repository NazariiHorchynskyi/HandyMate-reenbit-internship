import { DocumentFormPage } from '../../shared/documents/document-form-page/document-form-page';
import { KIND_DATA_KEY } from '../../shared/documents/document-views';
import { InvoicePage } from './invoice-page/invoice-page';
import { INVOICES_ROUTES } from './invoices.routes';

/*
 * The Invoice routes of one Job (Design Note 5.2-T2, decision 2): `new` is the shared document form as the new Invoice
 * form, before `:id`, so it is never read as an id.
 */
describe('INVOICES_ROUTES', () => {
  it("'new' is the full-screen new Invoice form: the title \"New invoice\" and the kind 'invoice'", async () => {
    const route = INVOICES_ROUTES.find((candidate) => candidate.path === 'new');

    expect(route).toBeDefined();
    expect(route!.title).toBe('New invoice');
    expect(route!.data).toEqual({ fullScreen: true, [KIND_DATA_KEY]: 'invoice' });
    expect(await route!.loadComponent!()).toBe(DocumentFormPage);
  });

  it("'new' comes before ':id', the Invoice screen", async () => {
    const paths = INVOICES_ROUTES.map((route) => route.path);

    expect(paths.indexOf('new')).toBeLessThan(paths.indexOf(':id'));
    const invoice = INVOICES_ROUTES.find((candidate) => candidate.path === ':id');
    expect(await invoice!.loadComponent!()).toBe(InvoicePage);
  });

  // Design Note 5.7/5.8-T2: the stub of 5.3-T2 is replaced by the shared document form in its Edit invoice mode.
  it("':id/edit' is the full-screen Edit invoice form: the title \"Edit invoice\" and the kind 'invoice'", async () => {
    const route = INVOICES_ROUTES.find((candidate) => candidate.path === ':id/edit');

    expect(route).toBeDefined();
    expect(route!.title).toBe('Edit invoice');
    expect(route!.data).toEqual({ fullScreen: true, [KIND_DATA_KEY]: 'invoice' });
    expect(await route!.loadComponent!()).toBe(DocumentFormPage);
  });

  it("':id/edit' comes before ':id'", () => {
    const paths = INVOICES_ROUTES.map((route) => route.path);

    expect(paths.indexOf(':id/edit')).toBeLessThan(paths.indexOf(':id'));
  });
});
