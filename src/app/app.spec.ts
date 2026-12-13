import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { catalog } from './catalog.generated';
import { vi } from 'vitest';

describe('Factory navigation', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  it('links every catalog entry without loading any scene', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const harness = await RouterTestingHarness.create('/');
    const links = Array.from(harness.routeNativeElement!.querySelectorAll('a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(catalog.map((c) => '/' + c.id));
    links.forEach((a, i) => expect(a.textContent).toContain(catalog[i].title));
    expect(fetch).not.toHaveBeenCalled();
  });
  it('redirects an unknown id to the catalog', async () => {
    await RouterTestingHarness.create('/invalid.id');
    expect(TestBed.inject(Router).url).toBe('/');
  });
  it('displays a recoverable error for a missing model', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ floors: [{ machines: [{ model: 'missing' }], objects: [] }] }),
      })
      .mockResolvedValue({ ok: false, status: 404 });
    vi.stubGlobal('fetch', fetch);
    const harness = await RouterTestingHarness.create('/bakery');
    expect(fetch).toHaveBeenLastCalledWith('models/missing.json');
    expect(harness.routeNativeElement!.querySelector('[role=alert]')?.textContent).toContain(
      'Unable to load',
    );
    expect(harness.routeNativeElement!.querySelector('a')?.getAttribute('href')).toBe('/');
  });
});
