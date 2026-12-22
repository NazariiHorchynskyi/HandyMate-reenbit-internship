import {
  DOCUMENT_CHANGED_EVENT,
  DOCUMENT_CHANGES,
  NOTIFICATION_CREATED_EVENT,
  PROVIDER_HUB_PATH,
  parseDocumentChanged,
  parseNotificationCreated,
} from './realtime-contract';

/*
 * The hand-written contract with the server (Design Note live updates T2, risk 8): the names and the JSON are the ones
 * T1's `RealtimeContractTests` pins, so a change on one side shows here.
 */

/** `NotificationCreated` as T1's `RealtimeContractTests` writes it. */
const SERVER_JSON =
  '{"notificationId":"01938a3c-0000-7000-8000-000000000001","type":"InvoicePaid","tab":"invoices",' +
  '"documentId":"01938a3c-0000-7000-8000-000000000002","jobId":"01938a3c-0000-7000-8000-000000000003",' +
  '"occurredAt":"2026-12-06T07:30:00+00:00"}';

describe('realtime contract', () => {
  it('has the names of the server', () => {
    expect(PROVIDER_HUB_PATH).toBe('/hubs/provider');
    expect(NOTIFICATION_CREATED_EVENT).toBe('NotificationCreated');
  });

  it('parses the JSON example of the server', () => {
    expect(parseNotificationCreated(JSON.parse(SERVER_JSON))).toEqual({
      notificationId: '01938a3c-0000-7000-8000-000000000001',
      type: 'InvoicePaid',
      tab: 'invoices',
      documentId: '01938a3c-0000-7000-8000-000000000002',
      jobId: '01938a3c-0000-7000-8000-000000000003',
      occurredAt: '2026-12-06T07:30:00+00:00',
    });
  });

  it.each([
    ['EstimateApproved', 'estimates'],
    ['EstimateRejected', 'estimates'],
    ['InvoicePaid', 'invoices'],
    ['InvoiceRejected', 'invoices'],
  ])('takes %s on the %s tab', (type, tab) => {
    const parsed = parseNotificationCreated({ ...JSON.parse(SERVER_JSON), type, tab });

    expect(parsed?.type).toBe(type);
    expect(parsed?.tab).toBe(tab);
  });

  it('keeps only the fields of the contract', () => {
    const parsed = parseNotificationCreated({ ...JSON.parse(SERVER_JSON), customerName: 'x' });

    expect(Object.keys(parsed!).sort()).toEqual(
      ['documentId', 'jobId', 'notificationId', 'occurredAt', 'tab', 'type'].sort(),
    );
  });

  it.each([
    ['null', null],
    ['a string', SERVER_JSON],
    ['a number', 3],
    ['an unknown tab', { ...JSON.parse(SERVER_JSON), tab: 'jobs' }],
    ['no notification id', { ...JSON.parse(SERVER_JSON), notificationId: undefined }],
    ['an empty notification id', { ...JSON.parse(SERVER_JSON), notificationId: '' }],
    ['a number for an id', { ...JSON.parse(SERVER_JSON), documentId: 7 }],
    ['no job id', { ...JSON.parse(SERVER_JSON), jobId: null }],
    ['no type', { ...JSON.parse(SERVER_JSON), type: undefined }],
    ['no time', { ...JSON.parse(SERVER_JSON), occurredAt: undefined }],
  ])('returns null for %s', (_name, value) => {
    expect(parseNotificationCreated(value)).toBeNull();
  });
});

/** `DocumentChanged` as T3's `RealtimeContractTests` writes it: an edit, and a delete. */
const EDITED_JSON =
  '{"kind":"estimate","documentId":"01938a3c-0000-7000-8000-000000000002",' +
  '"jobId":"01938a3c-0000-7000-8000-000000000003","change":"Edited","version":3}';
const DELETED_JSON =
  '{"kind":"invoice","documentId":"01938a3c-0000-7000-8000-000000000002",' +
  '"jobId":"01938a3c-0000-7000-8000-000000000003","change":"Deleted","version":null}';

describe('realtime contract: DocumentChanged (live updates T3)', () => {
  it('has the names of the server, the changes in the order of its enum', () => {
    expect(DOCUMENT_CHANGED_EVENT).toBe('DocumentChanged');
    expect(DOCUMENT_CHANGES).toEqual([
      'Created',
      'Edited',
      'LinkGenerated',
      'Approved',
      'Rejected',
      'Paid',
      'PaidInCash',
      'Canceled',
      'MovedToActive',
      'Revised',
      'Deleted',
    ]);
  });

  it('parses the JSON examples of the server', () => {
    expect(parseDocumentChanged(JSON.parse(EDITED_JSON))).toEqual({
      kind: 'estimate',
      documentId: '01938a3c-0000-7000-8000-000000000002',
      jobId: '01938a3c-0000-7000-8000-000000000003',
      change: 'Edited',
      version: 3,
    });
    expect(parseDocumentChanged(JSON.parse(DELETED_JSON))).toMatchObject({
      kind: 'invoice',
      change: 'Deleted',
      version: null,
    });
  });

  it.each([
    ['an unknown kind', { kind: 'job' }],
    ['an unknown change', { change: 'Opened' }],
    ['an empty id', { documentId: '' }],
    ['no Job', { jobId: undefined }],
    ['a null version of a change that keeps one', { version: null }],
    ['a version with Deleted', { change: 'Deleted', version: 3 }],
    ['a negative version', { version: -1 }],
    ['a version that is not whole', { version: 1.5 }],
    ['a version as text', { version: '3' }],
  ])('drops %s', (_, more) => {
    expect(parseDocumentChanged({ ...JSON.parse(EDITED_JSON), ...more })).toBeNull();
  });

  it('drops anything that is not an object', () => {
    expect(parseDocumentChanged(null)).toBeNull();
    expect(parseDocumentChanged('DocumentChanged')).toBeNull();
    expect(parseDocumentChanged({ kind: 'estimate' })).toBeNull();
  });
});
