import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Draft } from './draft';

describe('Editor draft', () => {
  function session() {
    TestBed.configureTestingModule({ providers: [Draft] });
    return TestBed.inject(Draft);
  }
  const mesh = {
    type: 'mesh',
    vertices: [
      [0, 0, 0],
      [0, 1, 0],
      [1, 0, 0],
    ],
    indices: [0, 1, 2],
  };
  const json = JSON.stringify({ version: 1, children: [mesh] });
  it('preserves invalid text and the last valid scene until the JSON is repaired', async () => {
    const draft = session();
    draft.reset(json, false, 'demo');
    await vi.waitFor(() => expect(draft.current()).toBeTruthy());
    const scene = draft.current();
    draft.type('{');
    await vi.waitFor(() => expect(draft.invalid()).toBe(true));
    expect(draft.current()).toBe(scene);
    draft.set(['children', 0, 'vertices', 0], [2, 2, 2]);
    expect(draft.text()).toBe('{');
    draft.type(json);
    await vi.waitFor(() => expect(draft.locked()).toBe(false));
    expect(draft.error()).toBe('');
  });
  it('undoes and redoes hierarchy, vertex, transform and track changes', async () => {
    const draft = session();
    draft.reset(json, false, 'demo');
    await vi.waitFor(() => expect(draft.current()).toBeTruthy());
    const states = [json];
    for (const [key, value] of Object.entries({
      position: [1, 0, 0],
      vertices: [
        [1, 1, 0],
        [0, 1, 0],
        [1, 0, 0],
      ],
      animations: [{ type: 'rotate', axis: 'z', degreesPerSecond: 10 }],
    })) {
      expect(await draft.set(['children', 0, key], value)).toBe(true);
      states.push(draft.text());
    }
    await draft.edit((d) => (d.children = [{ type: 'group', children: d.children }]));
    states.push(draft.text());
    for (const back of [true, false]) {
      for (const expected of (back ? [...states].reverse() : states).slice(1)) {
        draft.undo(back);
        await vi.waitFor(() => expect(draft.pending()).toBe(false));
        expect(draft.text()).toBe(expected);
        expect(draft.data()).toEqual(JSON.parse(expected));
      }
    }
  });
});
