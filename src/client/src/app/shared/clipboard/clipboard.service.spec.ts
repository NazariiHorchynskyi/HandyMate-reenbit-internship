import { TestBed } from '@angular/core/testing';
import { ClipboardService } from './clipboard.service';

/*
 * The clipboard wrapper (Design Note 4.6-T2 tests, section 4.2): `navigator.clipboard` is replaced for each test and
 * put back after it.
 */

const LINK = 'https://app.example.com/e/q7Lm2Xv9TzR4kWb8Nc1PdA';

describe('ClipboardService', () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  function setClipboard(value: unknown): void {
    Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
  }

  afterEach(() => {
    if (original) {
      Object.defineProperty(navigator, 'clipboard', original);
    } else {
      delete (navigator as { clipboard?: unknown }).clipboard;
    }
  });

  it('writes the text and gives true when the browser takes it', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    setClipboard({ writeText });

    const copied = await TestBed.inject(ClipboardService).copy(LINK);

    expect(copied).toBe(true);
    expect(writeText).toHaveBeenCalledExactlyOnceWith(LINK);
  });

  it('gives false, and does not throw, when the browser refuses', async () => {
    setClipboard({
      writeText: vi.fn(() =>
        Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError')),
      ),
    });

    await expect(TestBed.inject(ClipboardService).copy(LINK)).resolves.toBe(false);
  });

  it('gives false when the browser has no Clipboard API', async () => {
    setClipboard(undefined);

    await expect(TestBed.inject(ClipboardService).copy(LINK)).resolves.toBe(false);
  });
});
