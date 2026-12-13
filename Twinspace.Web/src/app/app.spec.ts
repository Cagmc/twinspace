import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { vi } from 'vitest';
import { Editor } from './editor';

const cards = [
  { id: 'bakery', title: 'Bakery', count: 10, floors: 2, image: 'mark.svg' },
  { id: 'vegetables', title: 'Vegetables', count: 10, floors: 1, image: 'mark.svg' },
];
const fetch = vi.fn();

beforeEach(() => {
  TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  vi.stubGlobal('fetch', fetch.mockReset());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Factory navigation', () => {
  it('links every catalog entry without loading any scene', async () => {
    fetch.mockResolvedValueOnce(Response.json(cards));
    const harness = await RouterTestingHarness.create('/');
    await harness.fixture.whenStable();
    const links = Array.from(harness.routeNativeElement!.querySelectorAll('section a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(cards.map((c) => '/' + c.id));
    links.forEach((a, i) => expect(a.textContent).toContain(cards[i].title));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe('/api/factories');
  });

  it('redirects an unknown factory to the empty catalog', async () => {
    fetch
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json([]));
    const harness = await RouterTestingHarness.create('/unknown');
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/');
    expect(harness.routeNativeElement!.textContent).toContain('No factories');
  });

  it('can retry a failed catalog request', async () => {
    fetch.mockRejectedValueOnce(Error()).mockResolvedValueOnce(Response.json(cards));
    const harness = await RouterTestingHarness.create('/');
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement!.querySelector('[role=alert]')).toBeTruthy();
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('main button')!.click();
    await vi.waitFor(() => expect(harness.routeNativeElement!.textContent).toContain('Bakery'));
  });

  it('displays a recoverable error for a missing model', async () => {
    fetch
      .mockResolvedValueOnce(
        Response.json({ floors: [{ machines: [{ model: 'equipment/missing' }], objects: [] }] }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    const harness = await RouterTestingHarness.create('/bakery');
    expect(fetch.mock.calls[1][0]).toBe('/api/models/equipment/missing');
    expect(harness.routeNativeElement!.querySelector('[role=alert]')?.textContent).toContain(
      'Unable to load',
    );
    expect(harness.routeNativeElement!.querySelector('a')?.getAttribute('href')).toBe('/');
  });
});

describe('Descriptor editor', () => {
  async function editor() {
    fetch.mockResolvedValueOnce(Response.json(cards));
    const harness = await RouterTestingHarness.create();
    const page = await harness.navigateByUrl('/manage/descriptors', Editor);
    await vi.waitFor(() => expect(page.busy()).toBe(false));
    return page;
  }

  it('creates, reopens and deletes a nested model', async () => {
    const page = await editor();
    fetch.mockResolvedValueOnce(Response.json([]));
    page.switchTo('models');
    await vi.waitFor(() => expect(page.busy()).toBe(false));
    page.create();
    page.name.set('equipment/motor');
    const text = page.text();
    fetch
      .mockResolvedValueOnce(new Response(null, { status: 201 }))
      .mockResolvedValueOnce(Response.json(['equipment/motor']));
    page.save();
    await vi.waitFor(() => expect(page.busy()).toBe(false));
    expect(fetch.mock.calls[2]).toEqual([
      '/api/models/equipment/motor',
      expect.objectContaining({ method: 'PUT', body: text }),
    ]);
    expect(page.names()).toEqual(['equipment/motor']);
    page.cancel();
    fetch.mockResolvedValueOnce(new Response(text));
    page.open('equipment/motor');
    await vi.waitFor(() => expect(page.text()).toBe(text));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fetch
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(Response.json([]));
    page.remove();
    await vi.waitFor(() => expect(page.names()).toEqual([]));
    expect(fetch.mock.calls[5][1].method).toBe('DELETE');
  });

  it('preserves invalid edits and guards navigation', async () => {
    const page = await editor();
    page.create();
    page.text.set('{');
    page.format();
    expect(page.error()).toBeTruthy();
    expect(page.text()).toBe('{');
    page.text.set('{"id":"demo"}');
    fetch.mockResolvedValueOnce(Response.json('Missing version.', { status: 400 }));
    page.save();
    await vi.waitFor(() => expect(page.error()).toBe('Missing version.'));
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(await TestBed.inject(Router).navigateByUrl('/')).toBe(false);
    page.cancel();
    expect(page.text()).toBe('{"id":"demo"}');
  });
});
