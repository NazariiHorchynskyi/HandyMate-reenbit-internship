import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { StickyActionBar } from './sticky-action-bar';

@Component({
  imports: [StickyActionBar],
  template: `
    <app-sticky-action-bar>
      <button type="button">Continue</button>
    </app-sticky-action-bar>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {}

describe('StickyActionBar', () => {
  it('shows the projected button', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'app-sticky-action-bar button',
    );
    expect(button?.textContent).toBe('Continue');
  });
});
