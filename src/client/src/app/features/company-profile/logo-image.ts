import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';

/** The longest side of a prepared logo, in pixels. */
export const LOGO_MAX_SIDE = 512;

/** The server limit since 1.7-T4 (`LogoRules.MaxBytes`): 1 MB. */
export const LOGO_MAX_BYTES = 1024 * 1024;

/** The file types the server accepts. */
export const LOGO_TYPES: readonly string[] = ['image/jpeg', 'image/png'];

/** The `accept` of the file picker. */
export const LOGO_ACCEPT = LOGO_TYPES.join(',');

/** The hint on the empty logo card; the limit is the server's. */
export const LOGO_HINT = 'JPG or PNG, up to 1 MB';

/** The JPEG quality of a shrunk photo. */
const JPEG_QUALITY = 0.9;

/** A logo ready to be staged, or the reason it was refused (the server's text for that reason). */
export type PreparedLogo =
  { readonly ok: true; readonly file: File } | { readonly ok: false; readonly message: string };

/**
 * Prepares a chosen logo for upload (Design Note 1.7-T2, decision 4.B): checks that it is a JPG or PNG, decodes it
 * with its EXIF orientation applied, draws it on a canvas at most `LOGO_MAX_SIDE` px on a side and encodes it in the
 * same format. The new file has no EXIF, GPS, thumbnail or other metadata. The result must be up to `LOGO_MAX_BYTES`.
 *
 * A file that is not a JPG or PNG, or that the browser cannot decode or encode, gets the text of
 * `profile.logo_type_invalid`; a result over the limit gets that of `profile.logo_too_large`.
 */
export async function prepareLogo(file: File): Promise<PreparedLogo> {
  const typeRefused = refused(ApiProblemDetailsCode.Profile_logo_type_invalid);
  if (!LOGO_TYPES.includes(file.type)) {
    return typeRefused;
  }

  let bitmap: ImageBitmap;
  try {
    // The EXIF orientation is applied while decoding, so the canvas gets the picture as it is meant to be seen.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // A browser that does not take the option (an old Safari) rejects a valid file: decode it plainly before refusing.
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      return typeRefused;
    }
  }

  try {
    const scale = Math.min(1, LOGO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (context === null) {
      return typeRefused;
    }
    context.drawImage(bitmap, 0, 0, width, height);

    const blob = await toBlob(
      canvas,
      file.type,
      file.type === 'image/jpeg' ? JPEG_QUALITY : undefined,
    );
    if (blob === null || blob.type !== file.type) {
      return typeRefused;
    }
    if (blob.size > LOGO_MAX_BYTES) {
      return refused(ApiProblemDetailsCode.Profile_logo_too_large);
    }

    const name = file.type === 'image/png' ? 'logo.png' : 'logo.jpg';
    return { ok: true, file: new File([blob], name, { type: file.type }) };
  } finally {
    bitmap.close();
  }
}

/**
 * The monogram for a business without a logo: the first letter of its first two words, in capitals ("Frank's
 * Heating & Air" is "FH"). Words without a letter or digit, such as "&", are skipped. Empty when there is no name.
 */
export function initialsOf(name: string | null | undefined): string {
  const words = (name ?? '').split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  return words
    .slice(0, 2)
    .map((word) => /[\p{L}\p{N}]/u.exec(word)?.[0] ?? '')
    .join('')
    .toUpperCase();
}

function refused(code: ApiProblemDetailsCode): PreparedLogo {
  return { ok: false, message: errorMessageFor(code) };
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}
