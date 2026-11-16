import { formatPhone } from './phone';

describe('formatPhone', () => {
  it('formats 10 digits as (512) 555-0147', () => {
    expect(formatPhone('5125550147')).toBe('(512) 555-0147');
  });

  it.each(['', '512555014', '51255501470', '(512) 555-0147', '512-555-0147', '512555014x'])(
    'returns %j as it is: it is not 10 digits',
    (value) => {
      expect(formatPhone(value)).toBe(value);
    },
  );
});
