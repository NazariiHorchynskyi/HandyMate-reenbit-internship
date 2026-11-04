import { TestBed } from '@angular/core/testing';
import { REFRESH_TOKEN_KEY, TokenStorage } from './token-storage';

describe('TokenStorage', () => {
  let storage: TokenStorage;

  beforeEach(() => {
    localStorage.clear();
    storage = TestBed.inject(TokenStorage);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stores, reads and clears the refresh token in localStorage', () => {
    storage.setRefreshToken('refresh-a');
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-a');
    expect(storage.getRefreshToken()).toBe('refresh-a');

    storage.clear();
    expect(storage.getRefreshToken()).toBeNull();
  });

  it('returns null and does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });

    expect(() => storage.setRefreshToken('refresh-a')).not.toThrow();
    expect(storage.getRefreshToken()).toBeNull();
    expect(() => storage.clear()).not.toThrow();
  });
});
