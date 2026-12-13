import { expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { Scene } from 'three';
import { resolveDraft, parts, type DocumentData } from '../src/app/draft';
import { build } from '../src/app/scene';

const root = '../Twinspace.Api/Data/';
const read = (path: string) => JSON.parse(readFileSync(root + path, 'utf8'));
const model = async (key: string) => read('models/' + key + '.json');

it('opens every descriptor in editing mode without changing the saved data', async () => {
  for (const kind of ['models', 'factories']) {
    const factory = kind === 'factories';
    for (const file of readdirSync(root + kind, { recursive: true }).filter((f) =>
      f.endsWith('.json'),
    )) {
      const data = read(kind + '/' + file),
        original = structuredClone(data);
      const { scene, library } = await resolveDraft(data, factory, file.slice(0, -5), model);
      const editor = build(new Scene(), scene, library, {
        editing: true,
        rest: true,
        modelRoot: !factory,
      });
      if (factory) {
        for (const [index, floor] of scene.floors.entries()) {
          for (const key of ['objects', 'machines'] as const)
            floor[key].forEach((_, i) =>
              expect(editor.handles.has(JSON.stringify(['floors', index, key, i]))).toBe(true),
            );
        }
      } else expect(editor.handles.has('["children",0]')).toBe(true);
      expect(data).toEqual(original);
    }
  }
});
it('validates every insertion template', async () => {
  const children = Object.entries(parts).map(([type, fields]) => ({ type, ...fields }));
  await resolveDraft({ version: 1, children } as DocumentData, false, 'demo', model);
});
it('renders parameterized repeats as one source and scrubs deterministically', async () => {
  const data = {
    version: 1,
    parameters: { width: 3 },
    children: [
      {
        type: 'box',
        size: [{ param: 'width' }, 1, 1],
        repeat: { count: 2, step: [4, 0, 0] },
        animations: [{ type: 'move', axis: 'y', speed: 2 }],
      },
    ],
  } as DocumentData;
  const { scene, library } = await resolveDraft(data, false, 'demo', model);
  const live = build(new Scene(), scene, library, { editing: true, modelRoot: true });
  const item = live.handles.get('["children",0]')!;
  expect(item.parent!.children).toHaveLength(2);
  live.animate(2500);
  expect(item.position.y).toBe(5);
  live.animate(100);
  live.animate(2500);
  expect(item.position.y).toBe(5);
  expect(data).toMatchObject({ children: [{ size: [{ param: 'width' }, 1, 1] }] });
});
it('refuses circular, missing and invalid nested references', async () => {
  const data = { version: 1, children: [{ model: 'part' }] } as DocumentData;
  await expect(
    resolveDraft(data, false, 'draft', async () => ({
      version: 1,
      children: [{ model: 'draft' }],
    })),
  ).rejects.toThrow('Circular');
  await expect(
    resolveDraft(data, false, 'draft', async () => {
      throw Error('Missing part');
    }),
  ).rejects.toThrow('Missing part');
  await expect(
    resolveDraft(data, false, 'draft', async () => ({
      version: 1,
      children: [
        {
          type: 'mesh',
          vertices: [
            [0, 0, 0],
            [1, 0, 0],
            [0, 1, 0],
          ],
          indices: [0, 1, 3],
        },
      ],
    })),
  ).rejects.toThrow('triangle');
});
