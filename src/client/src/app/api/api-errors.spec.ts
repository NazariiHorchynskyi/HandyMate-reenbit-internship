import { ApiFieldErrorCode, ApiProblemDetailsCode, SwaggerException } from './generated/api-client';
import {
  isAlreadyAnswered,
  isChangedElsewhere,
  isGone,
  isInvoiceAlreadyAnswered,
  isNotFound,
  readsAgainAfterGenerate,
} from './api-errors';

describe('isNotFound', () => {
  const swagger = (status: number) => new SwaggerException('x', status, '', {}, null);

  it.each([
    {
      error: { code: ApiProblemDetailsCode.Resource_not_found },
      why: 'a resource.not_found problem',
    },
    { error: { status: 404 }, why: 'a bare object with status 404' },
    { error: swagger(404), why: 'a SwaggerException with status 404' },
    { error: { cause: swagger(404) }, why: 'a 404 wrapped in cause' },
    {
      error: { cause: { code: ApiProblemDetailsCode.Resource_not_found } },
      why: 'a problem in cause',
    },
  ])('is true for $why', ({ error }) => {
    expect(isNotFound(error)).toBe(true);
  });

  it.each([
    { error: swagger(500), why: 'a SwaggerException with status 500' },
    { error: { code: ApiProblemDetailsCode.Resource_changed_elsewhere }, why: 'another problem' },
    { error: undefined, why: 'nothing' },
    { error: null, why: 'null' },
  ])('is false for $why', ({ error }) => {
    expect(isNotFound(error)).toBe(false);
  });
});

describe('isGone (4.7-T2)', () => {
  const swagger = (status: number) => new SwaggerException('x', status, '', {}, null);

  it.each([
    {
      error: { status: 410, code: ApiProblemDetailsCode.Estimate_canceled },
      why: 'an estimate.canceled problem',
    },
    { error: { code: ApiProblemDetailsCode.Estimate_canceled }, why: 'the code alone' },
    { error: { status: 410 }, why: 'a bare object with status 410' },
    { error: swagger(410), why: 'a SwaggerException with status 410' },
    { error: { cause: swagger(410) }, why: 'a 410 wrapped in cause' },
  ])('is true for $why', ({ error }) => {
    expect(isGone(error)).toBe(true);
  });

  it.each([
    {
      error: { status: 404, code: ApiProblemDetailsCode.Estimate_link_expired },
      why: 'an expired link',
    },
    { error: swagger(404), why: 'a SwaggerException with status 404' },
    { error: swagger(0), why: 'no answer' },
    { error: undefined, why: 'nothing' },
    { error: null, why: 'null' },
  ])('is false for $why', ({ error }) => {
    expect(isGone(error)).toBe(false);
  });
});

describe('isAlreadyAnswered and isChangedElsewhere (4.8-T2)', () => {
  it('recognise their problem codes, also in cause, and nothing else', () => {
    const answered = { status: 409, code: ApiProblemDetailsCode.Estimate_already_answered };
    const changed = { status: 409, code: ApiProblemDetailsCode.Resource_changed_elsewhere };

    expect(isAlreadyAnswered(answered)).toBe(true);
    expect(isAlreadyAnswered({ cause: answered })).toBe(true);
    expect(isAlreadyAnswered(changed)).toBe(false);
    expect(isAlreadyAnswered(undefined)).toBe(false);
    expect(isChangedElsewhere(changed)).toBe(true);
    expect(isChangedElsewhere({ cause: changed })).toBe(true);
    expect(isChangedElsewhere(answered)).toBe(false);
    expect(isChangedElsewhere(null)).toBe(false);
  });
});

describe('isInvoiceAlreadyAnswered (5.9-T2)', () => {
  it('recognises invoice.already_answered, also in cause, and not the Estimate code', () => {
    const answered = {
      status: 409,
      code: ApiProblemDetailsCode.Invoice_already_answered,
      invoiceAnswer: { paidOn: '2026-11-24' },
    };

    expect(isInvoiceAlreadyAnswered(answered)).toBe(true);
    expect(isInvoiceAlreadyAnswered({ cause: answered })).toBe(true);
    expect(
      isInvoiceAlreadyAnswered({
        status: 409,
        code: ApiProblemDetailsCode.Estimate_already_answered,
      }),
    ).toBe(false);
    expect(
      isInvoiceAlreadyAnswered({
        status: 409,
        code: ApiProblemDetailsCode.Resource_changed_elsewhere,
      }),
    ).toBe(false);
    expect(isInvoiceAlreadyAnswered(undefined)).toBe(false);
    expect(isAlreadyAnswered(answered)).toBe(false);
  });
});

describe('readsAgainAfterGenerate (5.3-T2)', () => {
  const swagger = (status: number) => new SwaggerException('x', status, '', {}, null);
  const notPending = {
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'id', code: ApiFieldErrorCode.Invoice_not_pending }],
  };

  it.each([
    { error: { status: 404, code: ApiProblemDetailsCode.Resource_not_found }, why: 'a 404' },
    { error: swagger(404), why: 'a SwaggerException with status 404' },
    {
      error: { status: 409, code: ApiProblemDetailsCode.Resource_changed_elsewhere },
      why: 'a 409 resource.changed_elsewhere',
    },
    { error: swagger(409), why: 'a SwaggerException with status 409' },
    { error: notPending, why: 'a 400 with the given field code' },
    { error: { cause: notPending }, why: 'the given field code wrapped in cause' },
    {
      error: { cause: { status: 409, code: ApiProblemDetailsCode.Resource_changed_elsewhere } },
      why: 'a 409 problem wrapped in cause',
    },
    { error: { cause: swagger(409) }, why: 'a SwaggerException 409 wrapped in cause' },
    { error: { status: 409 }, why: 'a bare object with status 409 and no code' },
  ])('is true for $why', ({ error }) => {
    expect(readsAgainAfterGenerate(error, ApiFieldErrorCode.Invoice_not_pending)).toBe(true);
  });

  it.each([
    {
      error: {
        ...notPending,
        errors: [{ field: 'id', code: ApiFieldErrorCode.Estimate_not_draft }],
      },
      why: 'a 400 with another field code',
    },
    {
      error: { status: 400, code: ApiProblemDetailsCode.Validation_failed },
      why: 'a 400 with no field errors',
    },
    { error: swagger(0), why: 'no connection' },
    { error: swagger(500), why: 'a 500' },
    { error: swagger(400), why: 'a SwaggerException with status 400' },
    { error: undefined, why: 'nothing' },
  ])('is false for $why', ({ error }) => {
    expect(readsAgainAfterGenerate(error, ApiFieldErrorCode.Invoice_not_pending)).toBe(false);
  });
});
