import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SEARCH_URL_DELAY_MS, UrlSearch, injectUrlSearch } from './url-search';

/** A page with nothing but the helper: `search` is what is in its field. */
@Component({
  selector: 'app-search-probe',
  template: '<p class="text">{{ urlSearch.text() }}</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class SearchProbe {
  readonly urlSearch: UrlSearch = injectUrlSearch();
}

@Component({
  selector: 'app-other-probe',
  template: 'Other',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class OtherProbe {}

describe('injectUrlSearch', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'list', component: SearchProbe },
          { path: 'other', component: OtherProbe },
        ]),
        provideLocationMocks(),
      ],
    });
    harness = await RouterTestingHarness.create();
    // Listen to the browser's Back, as the app's router does from its first navigation.
    TestBed.inject(Router).initialNavigation();
  });

  afterEach(() => vi.useRealTimers());

  async function open(url: string): Promise<UrlSearch> {
    const page = await harness.navigateByUrl(url, SearchProbe);
    await wait(0);
    return page.urlSearch;
  }

  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    harness.detectChanges();
  }

  function url(): string {
    return TestBed.inject(Location).path();
  }

  it('starts with the text of ?q=, or none', async () => {
    expect((await open('/list?q=lee')).text()).toBe('lee');
    expect((await open('/list?tab=x')).text()).toBe('');
  });

  it('changes the text at once and the trimmed search too, but the URL only 300 ms after the last key', async () => {
    const search = await open('/list?tab=done');

    search.type('Jo');
    await wait(SEARCH_URL_DELAY_MS - 100);
    search.type(' Jos ');
    expect(search.text()).toBe(' Jos ');
    expect(search.search()).toBe('Jos');

    await wait(SEARCH_URL_DELAY_MS - 1);
    expect(url()).toBe('/list?tab=done');

    await wait(1);
    expect(url()).toBe('/list?tab=done&q=Jos');
  });

  it('keeps its own write from replacing the text typed meanwhile', async () => {
    const search = await open('/list');

    search.type('Jos');
    await wait(SEARCH_URL_DELAY_MS);
    // More keys while the navigation of that write is still on its way.
    search.type('Jose');
    await wait(0);

    expect(url()).toBe('/list?q=Jos');
    expect(search.text()).toBe('Jose');

    await wait(SEARCH_URL_DELAY_MS);
    expect(url()).toBe('/list?q=Jose');
  });

  it('takes another ?q= from outside (the tab bar link without it) as the new text', async () => {
    const search = await open('/list?q=lee');
    search.type('lee ruiz');

    await harness.navigateByUrl('/list');
    await wait(0);
    expect(search.text()).toBe('');

    await harness.navigateByUrl('/list?q=ana');
    await wait(0);
    expect(search.text()).toBe('ana');

    // The write that was waiting is gone: it would bring back the typed text.
    await wait(SEARCH_URL_DELAY_MS * 2);
    expect(url()).toBe('/list?q=ana');
  });

  it('takes the same ?q= again when Back brings it back after something else cleared the text', async () => {
    const search = await open('/list');
    // The page's own write of "abc" (a tab change does the same through take()).
    search.type('abc');
    await wait(SEARCH_URL_DELAY_MS);
    expect(url()).toBe('/list?q=abc');

    await harness.navigateByUrl('/list');
    await wait(0);
    expect(search.text()).toBe('');

    TestBed.inject(Location).back();
    await wait(0);
    expect(url()).toBe('/list?q=abc');
    expect(search.text()).toBe('abc');
  });

  it('writes nothing when the page is destroyed while a write is waiting', async () => {
    const search = await open('/list');
    search.type('lee');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');

    await harness.navigateByUrl('/other');
    await wait(SEARCH_URL_DELAY_MS * 2);

    expect(navigate).not.toHaveBeenCalled();
    expect(url()).toBe('/other');
  });

  describe('take', () => {
    it('stops the waiting write and returns the q for the caller to put into its own navigation', async () => {
      const search = await open('/list');
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
      search.type(' lee ');

      expect(search.take()).toEqual({ q: 'lee' });
      await wait(SEARCH_URL_DELAY_MS * 2);

      expect(navigate).not.toHaveBeenCalled();
      expect(url()).toBe('/list');
    });

    it('does not let the URL it is followed by replace the typed text', async () => {
      const search = await open('/list');
      search.type('lee');

      const { q } = search.take();
      await harness.navigateByUrl(`/list?tab=done&q=${q}`);
      await wait(0);

      expect(search.text()).toBe('lee');
    });

    it('returns no q for an empty search', async () => {
      const search = await open('/list?q=lee');
      search.type('  ');

      expect(search.take()).toEqual({ q: null });
    });
  });

  describe('writePending', () => {
    it('puts the waiting text into the current entry without a navigation', async () => {
      const search = await open('/list?tab=done');
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
      search.type('lee');

      search.writePending();
      expect(url()).toBe('/list?tab=done&q=lee');

      await wait(SEARCH_URL_DELAY_MS * 2);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('does nothing when nothing is waiting', async () => {
      const search = await open('/list?q=lee');
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
      const replaceState = vi.spyOn(TestBed.inject(Location), 'replaceState');

      search.writePending();

      expect(replaceState).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
      expect(url()).toBe('/list?q=lee');
    });
  });
});
