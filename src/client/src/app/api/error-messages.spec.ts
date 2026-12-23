import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import {
  ERROR_MESSAGES,
  FALLBACK_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  errorMessageFor,
  errorToMessage,
  isAccountNotFound,
} from './error-messages';
import { ApiFieldErrorCode, ApiProblemDetailsCode, StatusClient } from './generated/api-client';

describe('ERROR_MESSAGES', () => {
  it.each(Object.values(ApiProblemDetailsCode))('has a text for the server code %s', (code) => {
    expect(ERROR_MESSAGES[code].trim()).not.toBe('');
  });
});

describe('sign-up texts', () => {
  it('uses the agreed password rule text (D2)', () => {
    expect(ERROR_MESSAGES[ApiProblemDetailsCode.Auth_password_too_weak]).toBe(
      'Use at least 8 characters, with a capital letter and a digit.',
    );
  });

  it('uses the sign-up screen text for an invalid email', () => {
    expect(ERROR_MESSAGES[ApiProblemDetailsCode.Auth_email_invalid]).toBe(
      'Enter an email like name@example.com.',
    );
  });

  it('does not say that the email is registered (D6)', () => {
    expect(ERROR_MESSAGES[ApiProblemDetailsCode.Auth_sign_up_failed]).toBe(
      "We couldn't create an account. If this is your email, sign in or reset your password.",
    );
  });

  it.each(Object.values(ApiFieldErrorCode))('has a text for the field code %s', (code) => {
    expect(errorMessageFor(code)).not.toBe(FALLBACK_ERROR_MESSAGE);
  });
});

describe('change password texts (P-26)', () => {
  it.each([
    [ApiProblemDetailsCode.Auth_current_password_wrong, 'Wrong current password.'],
    [
      ApiProblemDetailsCode.Auth_password_unchanged,
      'The new password must be different from the current one.',
    ],
  ])('uses the EXPERIENCE.md text for %s', (code, text) => {
    expect(ERROR_MESSAGES[code]).toBe(text);
  });
});

describe('Company profile texts', () => {
  it.each([
    [ApiProblemDetailsCode.Profile_business_name_required, 'Add your business name.'],
    [ApiProblemDetailsCode.Profile_phone_required, 'Add your phone number.'],
    [ApiProblemDetailsCode.Profile_phones_required, 'Add your phone number.'],
    [ApiProblemDetailsCode.Profile_too_many_phones, 'You can add up to 2 phone numbers.'],
    [ApiProblemDetailsCode.Profile_email_invalid, 'Enter an email like name@example.com.'],
    [
      ApiProblemDetailsCode.Resource_changed_elsewhere,
      'This was changed on another device. Reload to see the latest.',
    ],
  ])('uses the agreed text for %s', (code, text) => {
    expect(ERROR_MESSAGES[code]).toBe(text);
  });

  it('lists every character the address may have', () => {
    const text = ERROR_MESSAGES[ApiProblemDetailsCode.Profile_address_invalid];

    for (const sign of ['.', ',', "'", '"', '&', '/', '(', ')', '!', '-', '#', ':', ';']) {
      expect(text).toContain(sign);
    }
  });

  it('lists the signs of the business name without the ones only an address has', () => {
    expect(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_business_name_invalid]).toBe(
      'Use only English letters, numbers, spaces and these signs: . , \' " & / ( ) ! -',
    );
  });

  it('names the allowed types of the logo and asks for a smaller picture', () => {
    expect(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_logo_type_invalid]).toBe(
      'Use a JPG or PNG image.',
    );
    expect(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_logo_too_large]).toBe(
      'This picture is too big. Please choose a smaller one.',
    );
  });

  it('has no texts for the removed state and ZIP codes', () => {
    expect(Object.keys(ERROR_MESSAGES)).not.toContain('profile.state_invalid');
    expect(Object.keys(ERROR_MESSAGES)).not.toContain('profile.zip_invalid');
  });
});

describe('Tax settings and time zone texts', () => {
  it('lists every character the tax name may have and no digits', () => {
    const text = ERROR_MESSAGES[ApiProblemDetailsCode.Profile_tax_name_invalid];

    expect(text).toContain("- . , ' & / ( )");
    expect(text).not.toMatch(/\d/);
  });

  it.each([
    [ApiProblemDetailsCode.Profile_tax_name_required, 'Add a tax name.'],
    [ApiProblemDetailsCode.Profile_tax_rate_required, 'Add a tax rate.'],
    [
      ApiProblemDetailsCode.Profile_tax_name_invalid,
      "Use only letters, spaces and - . , ' & / ( ).",
    ],
  ])('shows the agreed text for %s', (code, text) => {
    expect(ERROR_MESSAGES[code]).toBe(text);
  });

  it('names the range and the decimal places of the rate', () => {
    const text = ERROR_MESSAGES[ApiProblemDetailsCode.Profile_tax_rate_invalid];

    expect(text).toContain('0 to 100');
    expect(text).toContain('3 digits');
  });

  it.each([
    ApiProblemDetailsCode.Profile_tax_rate_required,
    ApiProblemDetailsCode.Profile_tax_name_required,
    ApiProblemDetailsCode.Profile_time_zone_invalid,
  ])('has a text for %s', (code) => {
    expect(errorMessageFor(code)).not.toBe(FALLBACK_ERROR_MESSAGE);
  });
});

describe('sign-in and account texts (1.4-T5)', () => {
  it('says that the email has no account', () => {
    expect(ERROR_MESSAGES[ApiProblemDetailsCode.Auth_account_not_found]).toBe(
      "We couldn't find an account with that email.",
    );
  });

  it('uses the client text for a wrong password', () => {
    expect(ERROR_MESSAGES[ApiProblemDetailsCode.Auth_invalid_credentials]).toBe(
      'Email or password is incorrect.',
    );
  });
});

describe('password reset texts', () => {
  it('uses the story text for an expired or used reset link (Story 1.4)', () => {
    expect(ERROR_MESSAGES[ApiProblemDetailsCode.Auth_reset_link_invalid]).toBe(
      'This link has expired. Request a new one.',
    );
  });
});

describe('Customer card texts (Story 2.1)', () => {
  it.each([
    [ApiProblemDetailsCode.Customer_name_required, 'Add a customer name.'],
    [ApiProblemDetailsCode.Customer_email_invalid, 'Enter an email like name@example.com.'],
    // Not agreed yet: the wrong-email text until then.
    [ApiProblemDetailsCode.Customer_email_required, 'Enter an email like name@example.com.'],
    [ApiProblemDetailsCode.Customer_phone_invalid, 'Enter a valid US phone number.'],
    [ApiProblemDetailsCode.Customer_other_label_required, 'Add a label.'],
    [ApiProblemDetailsCode.Customer_notes_too_long, 'This is too long. Please shorten it.'],
  ])('uses the form design text (2.1-T1) for %s', (code, text) => {
    expect(ERROR_MESSAGES[code]).toBe(text);
  });

  it('lists the Business name characters for a wrong Customer name (BA decision, 16.11)', () => {
    expect(ERROR_MESSAGES[ApiProblemDetailsCode.Customer_name_invalid]).toBe(
      'Use only letters, numbers, spaces and these signs: . , \' " & / ( ) ! -',
    );
  });

  it('uses one phone text on the Company profile and the Customer card', () => {
    expect(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_invalid]).toBe(
      'Enter a valid US phone number.',
    );
    expect(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_invalid]).toBe(
      ERROR_MESSAGES[ApiProblemDetailsCode.Customer_phone_invalid],
    );
  });
});

// Invoice made directly in a Job (Story 5.2, Design Note 5.2-T1, section 1); edit, delete and add again (Design Note
// 5.7/5.8-T1): one text for invoice.not_pending, also after a refused Generate link.
describe('Invoice texts', () => {
  it.each([
    [ApiProblemDetailsCode.Invoice_estimate_exists, 'This job already has an estimate.'],
    [ApiProblemDetailsCode.Invoice_already_exists, 'This job already has an invoice.'],
    [ApiProblemDetailsCode.Invoice_not_pending, "This invoice can't be changed any more."],
    [
      ApiProblemDetailsCode.Invoice_estimate_not_approved,
      "This job's estimate isn't approved yet.",
    ],
  ])('uses the agreed text for %s', (code, text) => {
    expect(errorMessageFor(code)).toBe(text);
  });
});

// Estimate texts (Design Note 4.2-T1, section 2). Name, price, type and tax reuse the My Items texts.
describe('Estimate texts', () => {
  it.each([
    [ApiProblemDetailsCode.Estimate_too_many_items, 'An estimate can have up to 20 items.'],
    [ApiProblemDetailsCode.Estimate_tax_rate_required, 'Set up your tax rate in Settings.'],
    [ApiProblemDetailsCode.Estimate_not_draft, "This estimate can't be changed any more."],
    [
      ApiProblemDetailsCode.Estimate_invoiced,
      "This job has an invoice, so the estimate can't be changed.",
    ],
    [ApiProblemDetailsCode.Estimate_item_name_required, 'Add an item name.'],
    [ApiProblemDetailsCode.Estimate_item_name_too_long, 'This is too long. Please shorten it.'],
    [ApiProblemDetailsCode.Estimate_item_name_invalid, 'Keep the item name on one line.'],
    [ApiProblemDetailsCode.Estimate_item_price_required, 'Enter a price.'],
    [
      ApiProblemDetailsCode.Estimate_item_price_out_of_range,
      'Enter a price from $0.00 to $999,999.99.',
    ],
    [ApiProblemDetailsCode.Estimate_item_type_required, 'Choose Service or Material.'],
    [ApiProblemDetailsCode.Estimate_item_taxable_required, 'Choose Taxable or Not taxable.'],
    [ApiProblemDetailsCode.Estimate_item_quantity_required, 'Enter a quantity.'],
    [ApiProblemDetailsCode.Estimate_item_quantity_out_of_range, 'Enter a quantity from 1 to 999.'],
  ])('uses the agreed text for %s', (code, text) => {
    expect(errorMessageFor(code)).toBe(text);
  });

  it.each([
    [
      ApiProblemDetailsCode.Estimate_item_name_required,
      ApiProblemDetailsCode.Catalog_item_name_required,
    ],
    [
      ApiProblemDetailsCode.Estimate_item_name_too_long,
      ApiProblemDetailsCode.Catalog_item_name_too_long,
    ],
    [
      ApiProblemDetailsCode.Estimate_item_name_invalid,
      ApiProblemDetailsCode.Catalog_item_name_invalid,
    ],
    [
      ApiProblemDetailsCode.Estimate_item_price_required,
      ApiProblemDetailsCode.Catalog_item_price_required,
    ],
    [
      ApiProblemDetailsCode.Estimate_item_price_out_of_range,
      ApiProblemDetailsCode.Catalog_item_price_out_of_range,
    ],
    [
      ApiProblemDetailsCode.Estimate_item_type_required,
      ApiProblemDetailsCode.Catalog_item_type_required,
    ],
    [
      ApiProblemDetailsCode.Estimate_item_taxable_required,
      ApiProblemDetailsCode.Catalog_item_tax_status_required,
    ],
  ])('reads %s the same as the My Items code %s', (code, catalogCode) => {
    expect(errorMessageFor(code)).toBe(errorMessageFor(catalogCode));
  });
});

// The Customer page from the Estimate link (Design Note 4.7-T2, decision 10): the words of its cards.
describe('Customer page texts', () => {
  it.each([
    [ApiProblemDetailsCode.Estimate_link_expired, 'This link has expired.'],
    [ApiProblemDetailsCode.Estimate_canceled, 'This estimate was canceled.'],
  ])('uses the card text for %s', (code, text) => {
    expect(errorMessageFor(code)).toBe(text);
  });
});

describe('errorMessageFor', () => {
  it.each(Object.entries(ERROR_MESSAGES))('returns the text for %s', (code, text) => {
    expect(errorMessageFor(code)).toBe(text);
  });

  it.each([['unknown.code'], [undefined]])('falls back for %s', (code) => {
    expect(errorMessageFor(code)).toBe(FALLBACK_ERROR_MESSAGE);
  });
});

describe('isAccountNotFound', () => {
  it('is true only for a problem with auth.account_not_found', () => {
    expect(isAccountNotFound({ status: 400, code: 'auth.account_not_found' })).toBe(true);
    expect(isAccountNotFound({ status: 401, code: 'auth.invalid_credentials' })).toBe(false);
    expect(isAccountNotFound(new Error('auth.account_not_found'))).toBe(false);
    expect(isAccountNotFound(null)).toBe(false);
  });
});

describe('errorToMessage with errors thrown by the generated client', () => {
  let http: HttpTestingController;
  let client: StatusClient;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(StatusClient);
  });

  afterEach(() => http.verify());

  async function thrownBy(respond: (request: ReturnType<typeof http.expectOne>) => void) {
    const result = firstValueFrom(client.getStatus()).then(
      () => {
        throw new Error('the call was expected to fail');
      },
      (error: unknown) => error,
    );
    respond(http.expectOne('/api/status'));
    return result;
  }

  it('maps a problem body by its code', async () => {
    const problem = { type: 't', title: 'x', status: 500, code: 'server.unexpected' };

    const error = await thrownBy((request) =>
      request.flush(new Blob([JSON.stringify(problem)]), { status: 500, statusText: 'Error' }),
    );

    expect(errorToMessage(error)).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Server_unexpected]);
  });

  it('reports an unreachable server', async () => {
    const error = await thrownBy((request) => request.error(new ProgressEvent('error')));

    expect(errorToMessage(error)).toBe(NETWORK_ERROR_MESSAGE);
  });

  it('falls back for a response without a problem body', async () => {
    const error = await thrownBy((request) =>
      request.flush(new Blob(['']), { status: 502, statusText: 'Bad Gateway' }),
    );

    expect(errorToMessage(error)).toBe(FALLBACK_ERROR_MESSAGE);
  });
});

describe('errorToMessage with arbitrary values', () => {
  it.each([[new Error('boom')], [null], ['text'], [{ code: 42 }]])('falls back for %j', (error) => {
    expect(errorToMessage(error)).toBe(FALLBACK_ERROR_MESSAGE);
  });
});
