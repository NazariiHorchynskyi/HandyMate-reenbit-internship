import { fold, phoneDigits } from './fold';

describe('fold', () => {
  it('lowers the case and removes accents', () => {
    expect(fold('Café CLEANING')).toBe('cafe cleaning');
    expect(fold('ÉMILE')).toBe('emile');
    expect(fold('Ñandú')).toBe('nandu');
  });

  it('keeps digits, symbols and spaces as they are', () => {
    expect(fold('#2 filter, 3/4" pipe')).toBe('#2 filter, 3/4" pipe');
    expect(fold('')).toBe('');
  });
});

describe('phoneDigits', () => {
  it('gives the digits of a text typed in any phone format', () => {
    expect(phoneDigits('(555) 010')).toBe('555010');
    expect(phoneDigits('555-01')).toBe('55501');
    expect(phoneDigits('  555.010.1111 ')).toBe('5550101111');
  });

  it('gives none for a text with a letter or with no digit', () => {
    expect(phoneDigits('Apt 2')).toBe('');
    expect(phoneDigits('ana')).toBe('');
    expect(phoneDigits('é1')).toBe('');
    expect(phoneDigits('')).toBe('');
    expect(phoneDigits('()- ')).toBe('');
  });
});
