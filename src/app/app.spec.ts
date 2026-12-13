import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { vegetablePlant } from './vegetables';
import { stations } from './vegetable-data';
import { readings } from './facility';
import { ids, machines, visible } from './data';
import { plant } from './plant';
import { Scene } from 'three';
describe('Digital twins', () => {
  it('links each card to its own viewer', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const harness = await RouterTestingHarness.create('/');
    expect(
      Array.from(harness.routeNativeElement!.querySelectorAll('a'), (a) => a.getAttribute('href')),
    ).toEqual(['/bakery', '/vegetables']);
  });
  it('builds ten distinct pickable groups on the correct floors', () => {
    const { targets, levels } = plant(new Scene());
    expect(targets.size).toBe(10);
    for (const id of ids) {
      const group = targets.get(id)!;
      expect(group.children.length).toBeGreaterThan(0);
      expect(group.userData['id']).toBe(id);
      expect(visible(id, 'All floors')).toBe(true);
      expect(visible(id, 'Ground floor')).toBe(group.parent === levels[0]);
      expect(visible(id, 'First floor')).toBe(group.parent === levels[1]);
    }
  });
  it('builds the single-storey vegetable line and animates its equipment', () => {
    const { levels, targets, animate } = vegetablePlant(new Scene());
    expect(levels).toHaveLength(1);
    expect(targets.size).toBe(10);
    for (const [id, group] of targets) {
      expect(group.parent).toBe(levels[0]);
      expect(group.userData['id']).toBe(id);
      expect(stations[id]).toBeDefined();
    }
    const drain = targets.get('drain')!;
    const before = drain.position.z;
    animate(500);
    expect(drain.position.z).not.toBe(before);
  });
  const registry = { ...machines, ...stations };
  it.each(Object.keys(registry) as (keyof typeof registry)[])(
    'reports telemetry in range for %s',
    (id) => {
      const data = readings(registry[id]);
      expect(data.length).toBeGreaterThanOrEqual(3);
      registry[id].metrics.forEach(([label, base, unit, range], i) => {
        expect(data[i]).toMatchObject({ label, unit });
        expect(Math.abs(+data[i].value - base)).toBeLessThanOrEqual(range + 1e-6);
      });
    },
  );
});
