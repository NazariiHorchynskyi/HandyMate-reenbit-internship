import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { SwaggerException } from '../../api/generated/api-client';
import { CustomerService } from './customer.service';
import {
  CreateCustomerRequest,
  CustomerResponse,
  CustomersApi,
  UnavailableCustomersApi,
  UpdateCustomerRequest,
} from './customers-api';

const ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';

const REQUEST: CreateCustomerRequest = {
  name: 'Ana Ruiz',
  email: 'ana@example.com',
  phones: ['5552345678'],
  addresses: [{ text: '12 Oak St', label: 'Home' }],
};

function customer(version = 0): CustomerResponse {
  return { id: ID, ...REQUEST, version };
}

describe('CustomerService', () => {
  let createCustomer: ReturnType<
    typeof vi.fn<(body: CreateCustomerRequest) => Observable<CustomerResponse>>
  >;
  let updateCustomer: ReturnType<
    typeof vi.fn<(id: string, body: UpdateCustomerRequest) => Observable<CustomerResponse>>
  >;
  let getCustomer: ReturnType<typeof vi.fn<(id: string) => Observable<CustomerResponse>>>;
  let service: CustomerService;

  beforeEach(() => {
    createCustomer = vi.fn();
    updateCustomer = vi.fn();
    getCustomer = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        CustomerService,
        { provide: CustomersApi, useValue: { createCustomer, updateCustomer, getCustomer } },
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
    createCustomer.mockReturnValueOnce(
      throwError(() => ({
        type: 't',
        title: 'x',
        status: 409,
        code: 'customer.duplicate_phone',
        duplicate: { id: 'e1', name: 'Bo' },
      })),
    );
    createCustomer.mockReturnValueOnce(
      throwError(() => new SwaggerException('x', 0, '', {}, null)),
    );
    createCustomer.mockReturnValueOnce(throwError(() => new Error('x')));
    createCustomer.mockReturnValueOnce(of(customer()));
    updateCustomer.mockReturnValue(
      throwError(() => ({
        type: 't',
        title: 'x',
        status: 409,
        code: 'resource.changed_elsewhere',
      })),
    );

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

  describe('one request at a time', () => {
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

  it('load reads the Customer by id, and maps a failed read, a 404 included', async () => {
    getCustomer.mockReturnValueOnce(of(customer(7)));
    getCustomer.mockReturnValueOnce(
      throwError(() => ({ type: 't', title: 'x', status: 404, code: 'resource.not_found' })),
    );
    getCustomer.mockReturnValueOnce(throwError(() => new SwaggerException('x', 503, '', {}, null)));

    expect(await service.load(ID)).toEqual({ kind: 'loaded', customer: customer(7) });
    expect(getCustomer).toHaveBeenCalledWith(ID);
    expect(await service.load(ID)).toEqual({ kind: 'failed', error: { kind: 'notFound' } });
    expect(await service.load(ID)).toEqual({ kind: 'failed', error: { kind: 'network' } });
    expect(service.loading()).toBe(false);
  });
});

describe('UnavailableCustomersApi', () => {
  it('is the default of the port in the app: every call fails as an unreachable server', async () => {
    TestBed.configureTestingModule({});
    const api = TestBed.inject(CustomersApi);
    expect(api).toBeInstanceOf(UnavailableCustomersApi);

    for (const call of [
      () => api.createCustomer(REQUEST),
      () => api.updateCustomer(ID, { ...REQUEST, version: 0 }),
      () => api.getCustomer(ID),
    ]) {
      const error = await new Promise<unknown>((resolve) => call().subscribe({ error: resolve }));
      expect(error).toBeInstanceOf(SwaggerException);
      expect((error as SwaggerException).status).toBe(0);
    }
  });
});
