import { DialogFocus, tabbables } from './dialog-focus';

/** Lets a MutationObserver call back. */
const observed = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

describe('DialogFocus', () => {
  let page: HTMLElement;
  let host: HTMLElement;
  let dialog: HTMLElement;

  beforeEach(() => {
    page = document.createElement('div');
    page.innerHTML = `
      <button id="opener" type="button">Open</button>
      <p id="already" inert>Inert before</p>
      <section id="sheet">
        <p id="beside">Beside the dialog</p>
        <div id="host">
          <div id="dialog" role="dialog" tabindex="-1">
            <button id="first" type="button">First</button>
            <button id="hidden" type="button" hidden>Hidden</button>
            <button id="disabled" type="button" disabled>Disabled</button>
            <span id="skipped" tabindex="-1">Skipped</span>
            <button id="last" type="button">Last</button>
          </div>
        </div>
      </section>
    `;
    document.body.appendChild(page);
    host = byId('host');
    dialog = byId('dialog');
  });

  afterEach(() => page.remove());

  function byId(id: string): HTMLElement {
    return document.getElementById(id)!;
  }

  function tab(target: Element, shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey,
      bubbles: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
    return event;
  }

  it('makes everything outside the dialog inert on open, but not its ancestors, and frees only what it made inert', () => {
    const focus = new DialogFocus(host);

    focus.open();

    expect(['opener', 'beside'].map((id) => byId(id).hasAttribute('inert'))).toEqual([true, true]);
    expect(['sheet', 'host', 'dialog'].map((id) => byId(id).hasAttribute('inert'))).toEqual([
      false,
      false,
      false,
    ]);

    focus.close();

    expect(['opener', 'beside'].map((id) => byId(id).hasAttribute('inert'))).toEqual([
      false,
      false,
    ]);
    expect(byId('already').hasAttribute('inert')).toBe(true);
  });

  it('makes an element added beside the dialog or an ancestor while open inert, and stops watching on close', async () => {
    const focus = new DialogFocus(host);
    focus.open();

    const toast = document.createElement('div');
    page.appendChild(toast);
    const banner = document.createElement('div');
    byId('sheet').prepend(banner);
    await observed();

    expect([toast.hasAttribute('inert'), banner.hasAttribute('inert')]).toEqual([true, true]);

    focus.close();
    const later = document.createElement('div');
    page.appendChild(later);
    await observed();

    expect([
      toast.hasAttribute('inert'),
      banner.hasAttribute('inert'),
      later.hasAttribute('inert'),
    ]).toEqual([false, false, false]);
  });

  it('gives the focus back to the element that had it at open, or to the one it is given', () => {
    byId('opener').focus();
    const focus = new DialogFocus(host);
    focus.open();
    byId('first').focus();

    focus.close();
    expect(document.activeElement?.id).toBe('opener');

    const other = new DialogFocus(host);
    other.open();
    other.close(byId('last'));
    expect(document.activeElement?.id).toBe('last');
  });

  it('gives the focus to nothing that left the page', () => {
    byId('opener').focus();
    const focus = new DialogFocus(host);
    focus.open();
    byId('first').focus();
    byId('opener').remove();

    focus.close();

    expect(document.activeElement?.id).toBe('first');
  });

  it('tells focus outside the dialog only after open', () => {
    const focus = new DialogFocus(host);
    const outside = new FocusEvent('focusin');
    Object.defineProperty(outside, 'target', { value: byId('opener') });
    const inside = new FocusEvent('focusin');
    Object.defineProperty(inside, 'target', { value: byId('first') });

    expect(focus.isOutside(outside)).toBe(false);
    focus.open();
    expect([focus.isOutside(outside), focus.isOutside(inside)]).toEqual([true, false]);
    focus.close();
  });

  it('wraps Tab at both ends, skips hidden, disabled and tabindex -1 elements, and keeps the Tab from the page', () => {
    const focus = new DialogFocus(host);
    const seen: KeyboardEvent[] = [];
    page.addEventListener('keydown', (event) => seen.push(event));
    dialog.addEventListener('keydown', (event) => focus.wrapTab(event, dialog));
    focus.open();

    expect(tabbables(dialog).map((element) => element.id)).toEqual(['first', 'last']);

    byId('last').focus();
    const forward = tab(byId('last'));
    expect([document.activeElement?.id, forward.defaultPrevented]).toEqual(['first', true]);

    const back = tab(byId('first'), true);
    expect([document.activeElement?.id, back.defaultPrevented]).toEqual(['last', true]);

    byId('first').focus();
    const middle = tab(byId('first'));
    expect(middle.defaultPrevented).toBe(false);

    dialog.focus();
    tab(dialog, true);
    expect(document.activeElement?.id).toBe('last');
    expect(seen).toEqual([]);
    focus.close();
  });

  it('finds what Tab reaches through an open shadow root and the elements put in its slot', () => {
    const picker = document.createElement('div');
    const shadow = picker.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<button id="previous" type="button">‹</button><slot></slot><button id="next" type="button">›</button>';
    const day = document.createElement('button');
    day.id = 'day';
    picker.appendChild(day);
    dialog.replaceChildren(picker);

    expect(tabbables(dialog).map((element) => element.id)).toEqual(['previous', 'day', 'next']);
  });

  it('keeps the focus on the dialog when nothing inside can take it', () => {
    dialog.replaceChildren();
    const focus = new DialogFocus(host);

    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    focus.wrapTab(event, dialog);

    expect(event.defaultPrevented).toBe(true);
  });
});
