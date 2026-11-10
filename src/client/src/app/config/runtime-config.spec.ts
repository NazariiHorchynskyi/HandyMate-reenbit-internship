import { environment } from '../../environments/environment';
import { CONFIG_URL, loadRuntimeConfig } from './runtime-config';

function answer(body: string, options: { status?: number; json?: boolean } = {}): typeof fetch {
  const headers: Record<string, string> =
    options.json === false ? {} : { 'Content-Type': 'application/json' };
  return () => Promise.resolve(new Response(body, { status: options.status ?? 200, headers }));
}

describe('loadRuntimeConfig', () => {
  it('reads the API URL from the file and removes a trailing slash', async () => {
    const config = await loadRuntimeConfig(answer('{"apiUrl":"https://api.example.com/"}'));

    expect(config).toEqual({ apiBaseUrl: 'https://api.example.com' });
  });

  it('accepts a port', async () => {
    const config = await loadRuntimeConfig(answer('{"apiUrl":"https://api.example.com:8443"}'));

    expect(config).toEqual({ apiBaseUrl: 'https://api.example.com:8443' });
  });

  it('asks for the file without using the cache', async () => {
    let seen: { url: string; init?: RequestInit } | undefined;
    const fetchFile: typeof fetch = (url, init) => {
      seen = { url: String(url), init };
      return Promise.resolve(
        new Response('{"apiUrl":"https://a.example"}', {
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    };

    await loadRuntimeConfig(fetchFile);

    expect(seen?.url).toBe(CONFIG_URL);
    expect(seen?.init?.cache).toBe('no-store');
  });

  it('falls back to the build-time setting when the file is missing', async () => {
    const config = await loadRuntimeConfig(answer('', { status: 404, json: false }));

    expect(config).toEqual({ apiBaseUrl: environment.apiBaseUrl });
  });

  it('falls back when the answer is not JSON (dev server returns index.html)', async () => {
    const config = await loadRuntimeConfig(answer('<html></html>', { json: false }));

    expect(config).toEqual({ apiBaseUrl: environment.apiBaseUrl });
  });

  it.each([
    ['no apiUrl', '{}'],
    ['apiUrl that is not a string', '{"apiUrl":5}'],
    ['apiUrl without a scheme', '{"apiUrl":"api.example.com"}'],
    ['apiUrl with a path', '{"apiUrl":"https://api.example.com/v1"}'],
    ['apiUrl over http', '{"apiUrl":"http://api.example.com"}'],
    ['apiUrl with characters the image refuses', '{"apiUrl":"https://api.example.com\\";evil"}'],
    ['apiUrl with a port that is not a number', '{"apiUrl":"https://api.example.com:port"}'],
    ['null', 'null'],
  ])('throws for %s', async (_name, body) => {
    await expect(loadRuntimeConfig(answer(body))).rejects.toThrow('apiUrl');
  });

  it('throws when the file is not valid JSON', async () => {
    await expect(loadRuntimeConfig(answer('{oops'))).rejects.toThrow();
  });

  it('throws when the server fails', async () => {
    await expect(loadRuntimeConfig(answer('', { status: 500 }))).rejects.toThrow('500');
  });
});
