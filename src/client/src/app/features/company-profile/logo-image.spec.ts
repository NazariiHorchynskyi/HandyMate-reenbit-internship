import { ERROR_MESSAGES } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import { LOGO_MAX_BYTES, LOGO_MAX_SIDE, initialsOf, prepareLogo } from './logo-image';

// jsdom has no canvas and no `createImageBitmap`: the decode, the canvas and its encoder are mocks here, and what is
// checked is what `prepareLogo` asks of them.
describe('prepareLogo', () => {
  let createImageBitmapMock: ReturnType<typeof vi.fn>;
  let close: ReturnType<typeof vi.fn>;
  let drawImage: ReturnType<typeof vi.fn>;
  let encoded: { width: number; height: number; type: string; quality: unknown }[];
  let result: Blob | null;

  beforeEach(() => {
    close = vi.fn();
    createImageBitmapMock = vi.fn(() => Promise.resolve({ width: 4000, height: 2000, close }));
    vi.stubGlobal('createImageBitmap', createImageBitmapMock);

    drawImage = vi.fn();
    encoded = [];
    result = new Blob([new Uint8Array(1000)], { type: 'image/png' });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage,
    } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
      this: HTMLCanvasElement,
      callback: BlobCallback,
      type?: string,
      quality?: unknown,
    ) {
      encoded.push({ width: this.width, height: this.height, type: type ?? '', quality });
      callback(result);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function file(type: string, name = 'photo'): File {
    return new File([new Uint8Array(10)], name, { type });
  }

  it('shrinks a big PNG to 512 px on its longest side, keeps the ratio and the format', async () => {
    const prepared = await prepareLogo(file('image/png', 'big.png'));

    expect(encoded).toEqual([
      { width: LOGO_MAX_SIDE, height: 256, type: 'image/png', quality: undefined },
    ]);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, LOGO_MAX_SIDE, 256);
    expect(prepared.ok).toBe(true);
    if (prepared.ok) {
      expect(prepared.file.type).toBe('image/png');
      expect(prepared.file.name).toBe('logo.png');
      expect(prepared.file.size).toBe(1000);
    }
    expect(close).toHaveBeenCalledOnce();
  });

  it('applies the EXIF orientation while decoding', async () => {
    await prepareLogo(file('image/jpeg'));

    expect(createImageBitmapMock).toHaveBeenCalledWith(expect.any(File), {
      imageOrientation: 'from-image',
    });
  });

  it('encodes a JPG as JPEG at 0.9 and names it logo.jpg', async () => {
    result = new Blob([new Uint8Array(500)], { type: 'image/jpeg' });

    const prepared = await prepareLogo(file('image/jpeg', 'IMG_0001.JPG'));

    expect(encoded[0]).toMatchObject({ type: 'image/jpeg', quality: 0.9 });
    expect(prepared.ok && prepared.file.name).toBe('logo.jpg');
    expect(prepared.ok && prepared.file.type).toBe('image/jpeg');
  });

  it('does not enlarge a small image', async () => {
    createImageBitmapMock.mockResolvedValue({ width: 200, height: 100, close });

    await prepareLogo(file('image/png'));

    expect(encoded[0]).toMatchObject({ width: 200, height: 100 });
  });

  it('shrinks a tall image by its height', async () => {
    createImageBitmapMock.mockResolvedValue({ width: 1000, height: 5000, close });

    await prepareLogo(file('image/png'));

    expect(encoded[0]).toMatchObject({ width: 102, height: 512 });
  });

  it.each(['image/webp', 'image/heic', 'image/gif', ''])(
    'refuses %j with the type text, without decoding it',
    async (type) => {
      const prepared = await prepareLogo(file(type));

      expect(prepared).toEqual({
        ok: false,
        message: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_logo_type_invalid],
      });
      expect(createImageBitmapMock).not.toHaveBeenCalled();
    },
  );

  it('decodes again without the orientation option when the browser rejects it, and does not refuse a valid file', async () => {
    createImageBitmapMock
      .mockRejectedValueOnce(new TypeError('imageOrientation is not supported'))
      .mockResolvedValueOnce({ width: 4000, height: 2000, close });

    const prepared = await prepareLogo(file('image/png'));

    expect(prepared.ok).toBe(true);
    expect(createImageBitmapMock).toHaveBeenCalledTimes(2);
    expect(createImageBitmapMock).toHaveBeenLastCalledWith(expect.any(File));
  });

  it('refuses a file the browser cannot decode with the type text', async () => {
    createImageBitmapMock.mockRejectedValue(new Error('cannot decode'));

    await expect(prepareLogo(file('image/png'))).resolves.toEqual({
      ok: false,
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_logo_type_invalid],
    });
  });

  it('refuses a picture the canvas cannot encode in the same format (the browser fell back to PNG)', async () => {
    result = new Blob([new Uint8Array(10)], { type: 'image/png' });

    await expect(prepareLogo(file('image/jpeg'))).resolves.toEqual({
      ok: false,
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_logo_type_invalid],
    });
    expect(close).toHaveBeenCalledOnce();
  });

  it('refuses a canvas that gives nothing', async () => {
    result = null;

    await expect(prepareLogo(file('image/png'))).resolves.toMatchObject({ ok: false });
  });

  it('accepts a result of exactly 1 MB and refuses one byte more with the too-big text', async () => {
    result = new Blob([new Uint8Array(LOGO_MAX_BYTES)], { type: 'image/png' });
    await expect(prepareLogo(file('image/png'))).resolves.toMatchObject({ ok: true });

    result = new Blob([new Uint8Array(LOGO_MAX_BYTES + 1)], { type: 'image/png' });
    await expect(prepareLogo(file('image/png'))).resolves.toEqual({
      ok: false,
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_logo_too_large],
    });
    expect(close).toHaveBeenCalledTimes(2);
  });
});

describe('initialsOf', () => {
  it.each([
    ["Frank's Heating & Air", 'FH'],
    ['Frank', 'F'],
    ['  frank   heating  ', 'FH'],
    ['& Co', 'C'],
    ['4 Seasons HVAC', '4S'],
    ['Élan Cleaning', 'ÉC'],
    ['', ''],
    ['&', ''],
  ])('makes %j into %j', (name, initials) => {
    expect(initialsOf(name)).toBe(initials);
  });

  it('gives nothing for no name', () => {
    expect(initialsOf(undefined)).toBe('');
    expect(initialsOf(null)).toBe('');
  });
});
