import { TestBed } from '@angular/core/testing';
import { Icon, IconName } from './icon';

describe('Icon', () => {
  function render(name: IconName) {
    const fixture = TestBed.createComponent(Icon);
    fixture.componentRef.setInput('name', name);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it.each<IconName>([
    'eye',
    'eye-off',
    'alert',
    'info',
    'warning',
    'more',
    'chevron-right',
    'chevron-left',
    'chevron-down',
    'chevron-up',
    'home',
    'jobs',
    'customers',
    'close',
    'bell',
    'search',
    'refresh',
    'plus',
    'archive',
    'more-vertical',
    'tag',
    'calendar',
    'clock',
    'id-card',
    'percent',
    'user',
    'file-text',
  ])('draws the %s icon as SVG', (name) => {
    const host = render(name);

    const shapes = host.querySelectorAll('svg > *');
    expect(shapes.length).toBeGreaterThan(0);
    shapes.forEach((shape) => expect(shape.namespaceURI).toBe('http://www.w3.org/2000/svg'));
  });

  // The Customer's page (4.7-T2): the approved line, and the cards of an expired link and a canceled Estimate.
  it.each<IconName>(['check', 'timer', 'ban'])('draws the %s icon as SVG', (name) => {
    const shapes = render(name).querySelectorAll('svg > *');
    expect(shapes.length).toBeGreaterThan(0);
  });

  it('is hidden from screen readers', () => {
    expect(render('alert').getAttribute('aria-hidden')).toBe('true');
  });
});
