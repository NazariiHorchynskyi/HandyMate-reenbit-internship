import { TestBed } from '@angular/core/testing';
import { REFRESH_TOKEN_KEY, SESSION_ENDED_KEY, TokenStorage } from './token-storage';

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

  it('marks, reads and clears the "session ended" marker in localStorage', () => {
    expect(storage.isSessionEnded()).toBe(false);

    storage.markSessionEnded();
    expect(localStorage.getItem(SESSION_ENDED_KEY)).not.toBeNull();
    expect(storage.isSessionEnded()).toBe(true);

    storage.clearSessionEnded();
    expect(localStorage.getItem(SESSION_ENDED_KEY)).toBeNull();
    expect(storage.isSessionEnded()).toBe(false);
  });

  it('keeps the marker and the refresh token apart', () => {
    storage.setRefreshToken('refresh-a');
    storage.markSessionEnded();

    storage.clear();
    expect(storage.isSessionEnded()).toBe(true);

    storage.setRefreshToken('refresh-b');
    storage.clearSessionEnded();
    expect(storage.getRefreshToken()).toBe('refresh-b');
  });

  it('treats the marker as absent and does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });

    expect(() => storage.markSessionEnded()).not.toThrow();
    expect(storage.isSessionEnded()).toBe(false);
    expect(() => storage.clearSessionEnded()).not.toThrow();
  });
});
