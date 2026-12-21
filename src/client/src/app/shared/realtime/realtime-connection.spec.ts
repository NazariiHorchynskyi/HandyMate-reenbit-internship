import { RECONNECT_DELAYS_MS, createSignalRConnection } from './realtime-connection';

/*
 * The SignalR connection (Design Note live updates T2, section 2, step 1): what the builder is given. The library is
 * replaced by a recording stand-in, so no socket opens.
 */

const builder = vi.hoisted(() => {
  const calls: { method: string; args: unknown[] }[] = [];
  const hub = {
    state: 'Disconnected',
    start: vi.fn(async () => undefined),
    stop: vi.fn(async () => undefined),
    on: vi.fn(),
    invoke: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({ watching: true })),
    onclose: vi.fn(),
    onreconnecting: vi.fn(),
    onreconnected: vi.fn(),
  };
  return { calls, hub, send: vi.fn() };
});

vi.mock('@microsoft/signalr', () => {
  class JsonHubProtocol {
    readonly name = 'json';
  }
  class HubConnectionBuilder {
    withUrl(...args: unknown[]) {
      builder.calls.push({ method: 'withUrl', args });
      return this;
    }
    withAutomaticReconnect(...args: unknown[]) {
      builder.calls.push({ method: 'withAutomaticReconnect', args });
      return this;
    }
    withHubProtocol(...args: unknown[]) {
      builder.calls.push({ method: 'withHubProtocol', args });
      return this;
    }
    configureLogging(...args: unknown[]) {
      builder.calls.push({ method: 'configureLogging', args });
      return this;
    }
    build() {
      return builder.hub;
    }
  }
  return {
    HttpClient: class {},
    DefaultHttpClient: class {
      send = builder.send;
    },
    NullLogger: { instance: {} },
    HubConnectionBuilder,
    JsonHubProtocol,
    HttpTransportType: { None: 0, WebSockets: 1, ServerSentEvents: 2, LongPolling: 4 },
    LogLevel: { Trace: 0, Debug: 1, Information: 2, Warning: 3, Error: 4, Critical: 5, None: 6 },
  };
});

describe('createSignalRConnection', () => {
  const accessTokenFactory = async () => 'token';
  const onUnauthorized = vi.fn();

  beforeEach(() => {
    builder.calls.length = 0;
    onUnauthorized.mockClear();
  });

  function argsOf(method: string): unknown[] {
    const call = builder.calls.find((candidate) => candidate.method === method);
    expect(call, method).toBeDefined();
    return call!.args;
  }

  it('connects to the URL by WebSockets or Long Polling, with no cookies and the given token factory', async () => {
    await createSignalRConnection('https://api.test/hubs/provider?ngsw-bypass=true', {
      accessTokenFactory,
      onUnauthorized,
    });

    const [url, options] = argsOf('withUrl') as [string, Record<string, unknown>];
    expect(url).toBe('https://api.test/hubs/provider?ngsw-bypass=true');
    expect(options['transport']).toBe(1 | 4);
    expect(options['withCredentials']).toBe(false);
    expect(options['accessTokenFactory']).toBe(accessTokenFactory);
  });

  it('reports a 401 of any request, and passes every answer on', async () => {
    await createSignalRConnection('u', { accessTokenFactory, onUnauthorized });
    const { httpClient } = argsOf('withUrl')[1] as {
      httpClient: { send(request: unknown): Promise<unknown> };
    };

    builder.send.mockResolvedValue({ statusCode: 200 });
    expect(await httpClient.send({})).toEqual({ statusCode: 200 });
    expect(onUnauthorized).not.toHaveBeenCalled();

    builder.send.mockResolvedValue({ statusCode: 401 });
    expect(await httpClient.send({})).toEqual({ statusCode: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('reconnects after 0, 2, 10 and 30 seconds', async () => {
    await createSignalRConnection('u', { accessTokenFactory, onUnauthorized });

    expect(RECONNECT_DELAYS_MS).toEqual([0, 2000, 10000, 30000]);
    expect(argsOf('withAutomaticReconnect')).toEqual([[0, 2000, 10000, 30000]]);
  });

  it('speaks JSON and logs nothing, so a token in a URL never reaches the console', async () => {
    await createSignalRConnection('u', { accessTokenFactory, onUnauthorized });

    expect((argsOf('withHubProtocol')[0] as { name: string }).name).toBe('json');
    expect(argsOf('configureLogging')).toEqual([6]);
  });

  it('passes the calls and the state through to the hub connection', async () => {
    const connection = await createSignalRConnection('u', { accessTokenFactory, onUnauthorized });

    await connection.start();
    await connection.stop();
    const handler = () => undefined;
    connection.on('NotificationCreated', handler);
    connection.onclose(handler);
    connection.onreconnecting(handler);
    connection.onreconnected(handler);
    builder.hub.state = 'Connected';

    expect(builder.hub.start).toHaveBeenCalledTimes(1);
    expect(builder.hub.stop).toHaveBeenCalledTimes(1);
    expect(builder.hub.on).toHaveBeenCalledWith('NotificationCreated', handler);
    expect(builder.hub.onclose).toHaveBeenCalledWith(handler);
    expect(builder.hub.onreconnecting).toHaveBeenCalledWith(handler);
    expect(builder.hub.onreconnected).toHaveBeenCalledWith(handler);
    expect(connection.state).toBe('Connected');
  });

  it('calls a hub method and gives its answer (live updates T4)', async () => {
    const connection = await createSignalRConnection('u', {});
    builder.hub.invoke.mockClear();

    const answer = await connection.invoke('Watch', 'estimate', 'link-token').catch(() => 'failed');

    expect(builder.hub.invoke).toHaveBeenCalledExactlyOnceWith('Watch', 'estimate', 'link-token');
    expect(answer).toEqual({ watching: true });
  });

  it('connects to an anonymous hub with no token factory, and passes a 401 on with no callback to call (live updates T4)', async () => {
    await createSignalRConnection('https://api.test/hubs/customer?ngsw-bypass=true', {});
    const [url, options] = argsOf('withUrl') as [string, Record<string, unknown>];
    const { httpClient } = options as { httpClient: { send(request: unknown): Promise<unknown> } };

    builder.send.mockResolvedValue({ statusCode: 401 });

    expect(url).toBe('https://api.test/hubs/customer?ngsw-bypass=true');
    expect(options['accessTokenFactory']).toBeUndefined();
    expect(options['withCredentials']).toBe(false);
    expect(await httpClient.send({})).toEqual({ statusCode: 401 });
  });
});
