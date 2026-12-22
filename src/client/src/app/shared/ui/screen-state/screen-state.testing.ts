import { ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Icon, IconName } from '../icon/icon';

/** The name of the icon in the grey circle of the `empty` state under `fixture`, or `undefined` when there is none. */
export function emptyIconName(fixture: ComponentFixture<unknown>): IconName | undefined {
  return fixture.debugElement.query(By.css('.empty-icon app-icon'))?.injector.get(Icon).name();
}
