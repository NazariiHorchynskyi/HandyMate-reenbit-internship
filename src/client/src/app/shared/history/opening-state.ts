import { Location } from '@angular/common';
import { Router } from '@angular/router';

/**
 * The router state the screen is opening with: an in-app navigation (a tap, not the first navigation) carries its own
 * state only, the browser entry's is still the previous screen's; a Back, Forward or reload (or no navigation at all)
 * reads the browser entry's state. Call it while the screen is being created.
 */
export function openingStateOf(router: Router, location: Location): unknown {
  const navigation = router.currentNavigation();
  const fromNavigation = navigation?.extras.state;
  return navigation?.trigger === 'imperative' && router.navigated
    ? fromNavigation
    : (fromNavigation ?? location.getState());
}
