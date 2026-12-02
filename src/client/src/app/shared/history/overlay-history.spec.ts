import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { OVERLAY_REPLACED_KEY } from './history-position';
import { OverlayHistory } from './overlay-history';

describe('OverlayHistory', () => {
  it('release() gives the extras of the navigation that replaces the entry: replaceUrl and the overlay mark', () => {
    TestBed.configureTestingModule({ providers: [provideLocationMocks()] });
    const history = TestBed.runInInjectionContext(
      () => new OverlayHistory({ key: 'test', isOpen: () => false, onBack: () => undefined }),
    );

    expect(history.release()).toEqual({
      replaceUrl: true,
      state: { [OVERLAY_REPLACED_KEY]: true },
    });
  });
});
