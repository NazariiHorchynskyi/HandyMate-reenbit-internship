import { MAX_RETURN_URL_LENGTH, toSafeReturnUrl } from './return-url';

describe('toSafeReturnUrl', () => {
  it.each([
    '/',
    '/more',
    '/more?x=1',
    '/more/company?tab=a&b=c#top',
    '/sign-in-help',
    '/signin',
    '/more?q=(x)',
    '/more#(top)',
    '/more/%28x%29',
    `/${'a'.repeat(MAX_RETURN_URL_LENGTH - 1)}`,
  ])('accepts %s and returns it unchanged', (value) => {
    expect(toSafeReturnUrl(value)).toBe(value);
  });

  it.each([
    ['a protocol-relative address', '//evil.com'],
    ['a protocol-relative address with a path', '//evil.com/more'],
    ['an absolute address', 'https://evil.com'],
    ['an absolute address to this host', 'https://localhost/more'],
    ['a backslash after the slash', '/\\evil.com'],
    ['a backslash anywhere', '/more\\x'],
    ['a javascript address', 'javascript:alert(1)'],
    ['a data address', 'data:text/html,x'],
    ['a relative path', 'more'],
    ['the sign-in page', '/sign-in'],
    ['the sign-in page with a query', '/sign-in?returnUrl=%2Fmore'],
    ['the sign-in page with a trailing slash', '/sign-in/'],
    ['the sign-in page with matrix parameters', '/sign-in;a=b'],
    ['the sign-in page, percent-encoded', '/%73ign-in'],
    ['the sign-up page', '/sign-up'],
    ['the reset password page', '/reset-password'],
    ['the reset password page with a query', '/reset-password?token=x'],
    ['the sign-up page with a query', '/sign-up?x=1'],
    ['a dot segment leading to sign-in', '/more/../sign-in'],
    ['a tab character', '/\tmore'],
    ['a tab character after a slash (read as //)', '/\t/evil.com'],
    ['a newline', '/more\nx'],
    ['a null character', '/more\u0000'],
    ['a delete character (U+007F)', '/more\u007f'],
    ['a next line character (U+0085)', '/more\u0085'],
    ['the last C1 control character (U+009F)', '/\u009f/evil.com'],
    ['another outlet', '/(popup:more)'],
    ['another outlet after a page', '/more/(x:company)'],
    ['an outlet that reads as the sign-in page', '/sign-in(popup:x)'],
    ['a bracketed sign-in page', '/(sign-in)'],
    ['an empty string', ''],
    ['a broken percent escape in the first segment', '/%E0%A4%A'],
    ['more than 2000 characters', `/${'a'.repeat(MAX_RETURN_URL_LENGTH)}`],
  ])('rejects %s', (_, value) => {
    expect(toSafeReturnUrl(value)).toBeNull();
  });

  it.each([null, undefined, 42, {}, ['/more'], true])('rejects %j (not a string)', (value) => {
    expect(toSafeReturnUrl(value)).toBeNull();
  });

  it('accepts exactly 2000 characters', () => {
    const value = `/${'a'.repeat(MAX_RETURN_URL_LENGTH - 1)}`;

    expect(value).toHaveLength(MAX_RETURN_URL_LENGTH);
    expect(toSafeReturnUrl(value)).toBe(value);
  });
});
