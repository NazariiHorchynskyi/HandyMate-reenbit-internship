import { fold } from './fold';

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
