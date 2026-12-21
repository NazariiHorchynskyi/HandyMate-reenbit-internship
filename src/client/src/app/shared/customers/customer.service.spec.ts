import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  CreateCustomerRequest,
  CustomerAddressLabel,
  CustomerResponse,
  CustomersClient,
  SwaggerException,
  UpdateCustomerRequest,
} from '../../api/generated/api-client';
import { CustomerService } from './customer.service';

const ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';

const REQUEST: CreateCustomerRequest = {
  name: 'Ana Ruiz',
  email: 'ana@example.com',
  phones: ['5552345678'],
  addresses: [{ text: '12 Oak St', label: CustomerAddressLabel.Home, otherLabel: undefined }],
  onSiteContactName: undefined,
  onSiteContactPhone: undefined,
  privateNotes: undefined,
};

function customer(version = 0): CustomerResponse {
  return {
    id: ID,
    name: 'Ana Ruiz',
    email: 'ana@example.com',
    phones: ['5552345678'],
    addresses: [{ text: '12 Oak St', label: CustomerAddressLabel.Home, otherLabel: undefined }],
    onSiteContactName: undefined,
    onSiteContactPhone: undefined,
    privateNotes: undefined,
    version,
    archivedAt: undefined,
    canBeDeleted: true,
  };
}

function problem(status: number, code: string, extra: Record<string, unknown> = {}) {
  return { type: 't', title: 'x', status, code, ...extra };
}

describe('CustomerService', () => {
  let createCustomer: ReturnType<
    typeof vi.fn<(body: CreateCustomerRequest) => Observable<CustomerResponse>>
  >;
  let updateCustomer: ReturnType<
    typeof vi.fn<(id: string, body: UpdateCustomerRequest) => Observable<CustomerResponse>>
  >;
  let getCustomer: ReturnType<typeof vi.fn<(id: string) => Observable<CustomerResponse>>>;
  let archiveCustomer: ReturnType<typeof vi.fn<(id: string) => Observable<CustomerResponse>>>;
  let restoreCustomer: ReturnType<typeof vi.fn<(id: string) => Observable<CustomerResponse>>>;
  let deleteCustomer: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;
  let service: CustomerService;

  beforeEach(() => {
    createCustomer = vi.fn();
    updateCustomer = vi.fn();
    getCustomer = vi.fn();
    archiveCustomer = vi.fn();
    restoreCustomer = vi.fn();
    deleteCustomer = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        CustomerService,
        {
          provide: CustomersClient,
          useValue: {
            createCustomer,
            updateCustomer,
            getCustomer,
            archiveCustomer,
            restoreCustomer,
            deleteCustomer,
          },
        },
      ],
    });
    service = TestBed.inject(CustomerService);
  });

  it('create sends the body and returns the saved Customer; update sends the id and the body with its version', async () => {
    createCustomer.mockReturnValue(of(customer()));

    const created = await service.create(REQUEST);

    expect(createCustomer).toHaveBeenCalledWith(REQUEST);
    expect(created).toEqual({ kind: 'saved', customer: customer() });
    expect(service.saving()).toBe(false);

    const body = { ...REQUEST, version: 3, saveAnyway: true };
    updateCustomer.mockReturnValue(of(customer(4)));

    const updated = await service.update(ID, body);

    expect(updateCustomer).toHaveBeenCalledWith(ID, body);
    expect(updated).toEqual({ kind: 'saved', customer: customer(4) });
  });

  it('maps a failure to what the screen shows, is free again, and can be used again', async () => {
    createCustomer
      .mockReturnValueOnce(
        throwError(() =>
          problem(409, 'customer.duplicate_phone', { duplicate: { id: 'e1', name: 'Bo' } }),
        ),
      )
      .mockReturnValueOnce(throwError(() => new SwaggerException('x', 0, '', {}, null)))
      .mockReturnValueOnce(throwError(() => new Error('x')))
      .mockReturnValueOnce(of(customer()));
    updateCustomer.mockReturnValue(throwError(() => problem(409, 'resource.changed_elsewhere')));

    expect(await service.create(REQUEST)).toEqual({
      kind: 'failed',
      error: { kind: 'duplicate', id: 'e1', name: 'Bo' },
    });
    expect(service.saving()).toBe(false);
    expect(await service.create(REQUEST)).toEqual({ kind: 'failed', error: { kind: 'network' } });
    expect((await service.create(REQUEST)).kind).toBe('failed');
    expect(await service.update(ID, { ...REQUEST, version: 1 })).toEqual({
      kind: 'failed',
      error: { kind: 'conflict' },
    });

    expect((await service.create(REQUEST)).kind).toBe('saved');
    expect(createCustomer).toHaveBeenCalledTimes(4);
  });

  it('delete sends the id and is free again, after an answer and after a failure', async () => {
    deleteCustomer
      .mockReturnValueOnce(of(undefined))
      .mockReturnValueOnce(throwError(() => problem(409, 'customer.cannot_be_deleted')))
      .mockReturnValueOnce(throwError(() => problem(404, 'resource.not_found')));

    expect(await service.delete(ID)).toEqual({ kind: 'deleted' });
    expect(deleteCustomer).toHaveBeenCalledExactlyOnceWith(ID);
    expect(service.saving()).toBe(false);

    expect(await service.delete(ID)).toEqual({
      kind: 'failed',
      error: { kind: 'cannotBeDeleted' },
    });
    expect(await service.delete(ID)).toEqual({ kind: 'failed', error: { kind: 'notFound' } });
    expect(service.saving()).toBe(false);
  });

  describe('one request at a time', () => {
    it('answers a second delete, a save and a reload busy while a delete is on its way, and a delete busy while archiving', async () => {
      const pending = new Subject<void>();
      deleteCustomer.mockReturnValue(pending);

      const first = service.delete(ID);
      expect(service.saving()).toBe(true);
      expect(await service.delete(ID)).toEqual({ kind: 'busy' });
      expect(await service.update(ID, { ...REQUEST, version: 0 })).toEqual({ kind: 'busy' });
      expect(await service.load(ID)).toEqual({ kind: 'busy' });
      expect(deleteCustomer).toHaveBeenCalledTimes(1);
      expect(updateCustomer).not.toHaveBeenCalled();
      expect(getCustomer).not.toHaveBeenCalled();

      pending.next();
      pending.complete();
      expect(await first).toEqual({ kind: 'deleted' });

      archiveCustomer.mockReturnValue(new Subject<CustomerResponse>());
      void service.archive(ID);
      expect(await service.delete(ID)).toEqual({ kind: 'busy' });
      expect(deleteCustomer).toHaveBeenCalledTimes(1);
    });

    it('answers a second save busy and sends nothing, while the first is on its way', async () => {
      const pending = new Subject<CustomerResponse>();
      createCustomer.mockReturnValue(pending);

      const first = service.create(REQUEST);
      expect(service.saving()).toBe(true);
      const second = await service.create(REQUEST);
      const third = await service.update(ID, { ...REQUEST, version: 0 });

      expect(second).toEqual({ kind: 'busy' });
      expect(third).toEqual({ kind: 'busy' });
      expect(createCustomer).toHaveBeenCalledTimes(1);
      expect(updateCustomer).not.toHaveBeenCalled();

      pending.next(customer());
      pending.complete();
      expect((await first).kind).toBe('saved');
      expect(service.saving()).toBe(false);
    });

    it('answers a reload busy while saving, and a save busy while reloading', async () => {
      const pending = new Subject<CustomerResponse>();
      createCustomer.mockReturnValue(pending);
      const saving = service.create(REQUEST);

      expect(await service.load(ID)).toEqual({ kind: 'busy' });
      expect(getCustomer).not.toHaveBeenCalled();
      pending.next(customer());
      pending.complete();
      await saving;

      const reading = new Subject<CustomerResponse>();
      getCustomer.mockReturnValue(reading);
      const loading = service.load(ID);
      expect(service.loading()).toBe(true);
      expect(await service.create(REQUEST)).toEqual({ kind: 'busy' });
      reading.next(customer());
      reading.complete();
      await loading;
      expect(service.loading()).toBe(false);
    });
  });

  describe('archive and restore', () => {
    it('send the id and return the answer', async () => {
      const archived = { ...customer(5), archivedAt: '2026-11-18T10:00:00Z' };
      archiveCustomer.mockReturnValue(of(archived));
      restoreCustomer.mockReturnValue(of(customer(6)));

      expect(await service.archive(ID)).toEqual({ kind: 'saved', customer: archived });
      expect(archiveCustomer).toHaveBeenCalledWith(ID);
      expect(await service.restore(ID)).toEqual({ kind: 'saved', customer: customer(6) });
      expect(restoreCustomer).toHaveBeenCalledWith(ID);
      expect(service.saving()).toBe(false);
    });

    it('map a failure: no connection, a 409 lost race and a 404', async () => {
      archiveCustomer
        .mockReturnValueOnce(throwError(() => new SwaggerException('x', 0, '', {}, null)))
        .mockReturnValueOnce(throwError(() => problem(409, 'resource.changed_elsewhere')));
      restoreCustomer.mockReturnValue(throwError(() => problem(404, 'resource.not_found')));

      expect(await service.archive(ID)).toEqual({ kind: 'failed', error: { kind: 'network' } });
      expect(await service.archive(ID)).toEqual({ kind: 'failed', error: { kind: 'conflict' } });
      expect(await service.restore(ID)).toEqual({ kind: 'failed', error: { kind: 'notFound' } });
    });

    it('send one request at a time, with Save and with each other', async () => {
      const pending = new Subject<CustomerResponse>();
      archiveCustomer.mockReturnValue(pending);

      const first = service.archive(ID);
      expect(service.saving()).toBe(true);
      expect(await service.archive(ID)).toEqual({ kind: 'busy' });
      expect(await service.restore(ID)).toEqual({ kind: 'busy' });
      expect(await service.update(ID, { ...REQUEST, version: 0 })).toEqual({ kind: 'busy' });
      expect(archiveCustomer).toHaveBeenCalledTimes(1);
      expect(restoreCustomer).not.toHaveBeenCalled();
      expect(updateCustomer).not.toHaveBeenCalled();

      pending.next(customer());
      pending.complete();
      expect((await first).kind).toBe('saved');
      expect(service.saving()).toBe(false);
    });
  });

  it('load reads the Customer by id, and maps a failed read, a 404 included', async () => {
    getCustomer.mockReturnValueOnce(of(customer(7)));
    getCustomer
      .mockReturnValueOnce(throwError(() => problem(404, 'resource.not_found')))
      .mockReturnValueOnce(throwError(() => new SwaggerException('x', 503, '', {}, null)));

    expect(await service.load(ID)).toEqual({ kind: 'loaded', customer: customer(7) });
    expect(getCustomer).toHaveBeenCalledWith(ID);
    expect(await service.load(ID)).toEqual({ kind: 'failed', error: { kind: 'notFound' } });
    expect(await service.load(ID)).toEqual({ kind: 'failed', error: { kind: 'network' } });
    expect(service.loading()).toBe(false);
  });
});
