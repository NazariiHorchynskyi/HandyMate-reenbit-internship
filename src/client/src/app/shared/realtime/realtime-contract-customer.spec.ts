import {
  CUSTOMER_HUB_PATH,
  CustomerDocumentKind,
  VERSION_CHANGED_EVENT,
  WATCH_METHOD,
  parseVersionChanged,
  parseWatchResult,
} from './realtime-contract';

/*
 * The Customer hub's part of the hand-written contract (Design Note live updates T4, decision 2): the names and the JSON
 * are the ones T1's `RealtimeContractTests` pins, so a change on one side shows here.
 */

describe('realtime contract, the Customer hub', () => {
  it('has the names of the server', () => {
    const kinds: CustomerDocumentKind[] = ['estimate', 'invoice'];

    expect(CUSTOMER_HUB_PATH).toBe('/hubs/customer');
    expect(WATCH_METHOD).toBe('Watch');
    expect(VERSION_CHANGED_EVENT).toBe('VersionChanged');
    expect(kinds).toEqual(['estimate', 'invoice']);
  });

  describe('VersionChanged', () => {
    it.each([
      ['{"version":3}', 3],
      ['{"version":0}', 0],
      ['{"version":null}', null],
    ])('parses the JSON example of the server %s', (json, version) => {
      expect(parseVersionChanged(JSON.parse(json))).toEqual({ version });
    });

    it('keeps only the field of the contract', () => {
      expect(parseVersionChanged({ version: 4, documentId: 'x' })).toEqual({ version: 4 });
    });

    it.each([
      ['null', null],
      ['a string', '{"version":3}'],
      ['a number', 3],
      ['no version', {}],
      ['a version as text', { version: '3' }],
      ['a fraction', { version: 1.5 }],
      ['a negative version', { version: -1 }],
    ])('returns null for %s', (_name, value) => {
      expect(parseVersionChanged(value)).toBeNull();
    });
  });

  describe('the answer of Watch', () => {
    it('is true for the JSON example of the server {"watching":true}', () => {
      expect(parseWatchResult(JSON.parse('{"watching":true}'))).toBe(true);
    });

    it.each([
      ['{"watching":false}', JSON.parse('{"watching":false}')],
      ['null', null],
      ['undefined', undefined],
      ['true alone', true],
      ['no field', {}],
      ['true as text', { watching: 'true' }],
    ])('is false for %s', (_name, value) => {
      expect(parseWatchResult(value)).toBe(false);
    });
  });
});
