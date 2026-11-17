import { ERROR_MESSAGES, FALLBACK_ERROR_MESSAGE, errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../api/generated/api-client';
import { toCustomerError } from './customer-errors';

function problem(status: number, code: string, extra: Record<string, unknown> = {}) {
  return { type: 't', title: 'x', status, code, ...extra };
}

function failed(errors: { field: string; code: string }[]) {
  return problem(400, 'validation.failed', { errors });
}

describe('toCustomerError', () => {
  describe('a 400 with field errors', () => {
    it('puts each text under its field, in the order the server sent them, reading the names without regard to case', () => {
      const error = failed([
        { field: 'name', code: 'customer.name_invalid' },
        { field: 'email', code: 'customer.email_required' },
        { field: 'onSiteContactName', code: 'customer.too_long' },
        { field: 'onSiteContactPhone', code: 'customer.phone_invalid' },
        { field: 'privateNotes', code: 'customer.notes_too_long' },
      ]);

      expect(toCustomerError(error)).toEqual({
        kind: 'fields',
        errors: [
          {
            target: { field: 'name' },
            message: errorMessageFor(ApiProblemDetailsCode.Customer_name_invalid),
          },
          { target: { field: 'email' }, message: 'Enter an email like name@example.com.' },
          { target: { field: 'onSiteName' }, message: 'This is too long. Please shorten it.' },
          { target: { field: 'onSitePhone' }, message: 'Enter 10 digits.' },
          { target: { field: 'notes' }, message: 'Use up to 1,000 characters.' },
        ],
      });

      expect(
        toCustomerError(
          failed([
            { field: 'Phones[1]', code: 'customer.phone_invalid' },
            { field: 'OnSiteContactPhone', code: 'customer.phone_invalid' },
          ]),
        ),
      ).toMatchObject({
        kind: 'fields',
        errors: [{ target: { field: 'phone', index: 1 } }, { target: { field: 'onSitePhone' } }],
      });
    });

    it('keeps the index of phones[i], addresses[i].text and addresses[i].otherLabel, shows the list-wide guards under the first row and an address label under its text, and drops a repeated text for the same row', () => {
      const error = failed([
        { field: 'phones[2]', code: 'customer.phone_invalid' },
        { field: 'addresses[1].text', code: 'customer.address_invalid' },
        { field: 'addresses[0].otherLabel', code: 'customer.other_label_required' },
        { field: 'phones', code: 'customer.too_many_phones' },
        { field: 'addresses', code: 'customer.too_many_addresses' },
        { field: 'addresses[2].label', code: 'customer.address_label_required' },
        { field: 'phones[2]', code: 'customer.phone_invalid' },
      ]);

      expect(toCustomerError(error)).toEqual({
        kind: 'fields',
        errors: [
          { target: { field: 'phone', index: 2 }, message: 'Enter 10 digits.' },
          {
            target: { field: 'address', index: 1 },
            message: errorMessageFor(ApiProblemDetailsCode.Customer_address_invalid),
          },
          { target: { field: 'otherLabel', index: 0 }, message: 'Add a label.' },
          { target: { field: 'phone', index: 0 }, message: 'You can add up to 3 phone numbers.' },
          { target: { field: 'address', index: 0 }, message: 'You can add up to 3 addresses.' },
          {
            target: { field: 'address', index: 2 },
            message: 'Pick a label: Home, Rental, Work or Other.',
          },
        ],
      });

      // The same text for another row stays.
      const rows = toCustomerError(
        failed([
          { field: 'phones[0]', code: 'customer.phone_invalid' },
          { field: 'phones[0]', code: 'customer.phone_invalid' },
          { field: 'phones[1]', code: 'customer.phone_invalid' },
        ]),
      );
      expect(rows.kind === 'fields' && rows.errors).toHaveLength(2);
    });

    it('ignores unknown fields and shows the code text as a banner when none is known, and falls back to the generic text for an unknown code', () => {
      expect(
        toCustomerError(failed([{ field: 'nothing', code: 'customer.name_required' }])),
      ).toEqual({
        kind: 'banner',
        message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
      });
      expect(toCustomerError(problem(400, 'validation.failed'))).toEqual({
        kind: 'banner',
        message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
      });

      expect(toCustomerError(failed([{ field: 'name', code: 'customer.new_one' }]))).toEqual({
        kind: 'fields',
        errors: [{ target: { field: 'name' }, message: FALLBACK_ERROR_MESSAGE }],
      });
    });
  });

  it('409 customer.duplicate_phone is the duplicate with the id and name of the existing Customer; without a usable `duplicate` it is a danger banner, never an empty warning', () => {
    expect(
      toCustomerError(
        problem(409, 'customer.duplicate_phone', {
          duplicate: { id: '0192f3a4', name: 'Ana Ruiz' },
        }),
      ),
    ).toEqual({ kind: 'duplicate', id: '0192f3a4', name: 'Ana Ruiz' });

    for (const duplicate of [
      undefined,
      null,
      'x',
      {},
      { id: '', name: 'Ana' },
      { id: '1' },
      { id: 1, name: 'A' },
    ]) {
      expect(toCustomerError(problem(409, 'customer.duplicate_phone', { duplicate }))).toEqual({
        kind: 'banner',
        message: errorMessageFor(ApiProblemDetailsCode.Customer_duplicate_phone),
      });
    }
  });

  it('maps 409 resource.changed_elsewhere, 404, 500, 429 and any other code', () => {
    expect(toCustomerError(problem(409, 'resource.changed_elsewhere'))).toEqual({
      kind: 'conflict',
    });
    expect(toCustomerError(problem(404, 'resource.not_found'))).toEqual({ kind: 'notFound' });
    // Like the Company profile.
    expect(toCustomerError(problem(500, 'server.unexpected'))).toEqual({ kind: 'network' });
    expect(toCustomerError(problem(429, 'rate_limit.exceeded'))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });
    expect(toCustomerError(problem(401, 'auth.unauthorized'))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Auth_unauthorized],
    });
  });

  it('maps an error without a problem body by its status', () => {
    const swagger = (status: number) => new SwaggerException('x', status, '', {}, null);

    for (const status of [0, 500, 502, 503]) {
      expect(toCustomerError(swagger(status))).toEqual({ kind: 'network' });
    }
    expect(toCustomerError(swagger(404))).toEqual({ kind: 'notFound' });
    expect(toCustomerError(swagger(409))).toEqual({ kind: 'conflict' });
    expect(toCustomerError(swagger(429))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });

    for (const other of [swagger(418), new Error('boom'), undefined]) {
      expect(toCustomerError(other)).toEqual({ kind: 'banner', message: FALLBACK_ERROR_MESSAGE });
    }
  });
});
