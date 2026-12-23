import { ADDRESS_PATTERN, CUSTOMER_ADDRESS_MAX_LENGTH } from './address-rules';

describe('ADDRESS_PATTERN', () => {
  it.each([
    '',
    '1208 Oak St, Austin, TX 78704',
    'Apt #4',
    '12 Oak St, Apt 4; gate code: 1234',
    `Calle Peña 12 (rear) 1/2 - "A&B" Frank's!`,
  ])('accepts %j', (value) => {
    expect(ADDRESS_PATTERN.test(value)).toBe(true);
  });

  it.each(['a@b', 'a_b', 'a*b', 'a’b', 'a\nb'])('rejects %j', (value) => {
    expect(ADDRESS_PATTERN.test(value)).toBe(false);
  });

  it('has the longest Address of 250 characters', () => {
    expect(CUSTOMER_ADDRESS_MAX_LENGTH).toBe(250);
  });
});
