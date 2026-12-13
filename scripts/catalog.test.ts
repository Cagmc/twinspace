import { expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { catalog } from './catalog.mjs';
import { loadLibrary, type Descriptor, type Model } from '../src/app/descriptor';
import { createFacility, offsets } from '../src/app/scene';
import { readings } from '../src/app/facility';
import { animate } from '../src/app/animation';
import { Box3, Group, Mesh, MeshStandardMaterial, BufferGeometry, Scene, Vector3 } from 'three';
import { showFloor } from '../src/app/viewer';

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const model = async (name: string) => read('public/models/' + name + '.json');
const descriptor = (id: string): Descriptor => read('public/factories/' + id + '.json');

it('discovers a new file, counts instances and rejects conflicting or invalid definitions', ({
  onTestFinished,
}) => {
  const root = mkdtempSync(join(tmpdir(), 'twinspace-'));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'factories'));
  mkdirSync(join(root, 'models'));
  const save = (path: string, data: unknown) =>
    writeFileSync(join(root, path + '.json'), JSON.stringify(data));
  const factory = descriptor('bakery');
  factory.id = 'demo';
  factory.floors = factory.floors.slice(0, 1);
  const floor = factory.floors[0];
  floor.objects = [];
  floor.machines = floor.machines.slice(0, 2);
  for (const m of floor.machines) m.model = 'rotor';
  save('factories/new', factory);
  const scan = () => catalog(root);
  expect(scan).toThrow(/new.json.*rotor.json/);
  save('models/rotor', { version: 1, children: [{ model: 'rotor' }] });
  expect(scan).toThrow(/Circular/);
  save('models/rotor', { version: 1, children: [{ type: 'box', size: [-1, 2, 3] }] });
  expect(scan).toThrow(/rotor.json.*size/);
  save('models/rotor', { version: 1, children: [{ type: 'sphere', radius: 1 }] });
  expect(scan()).toMatchObject([{ id: 'demo', count: 2, floors: 1, image: 'mark.svg' }]);
  save('factories/other', factory);
  expect(scan).toThrow(/Duplicate factory/);
  factory.id = 'another';
  floor.machines[0].id = floor.machines[1].id;
  save('factories/other', factory);
  expect(scan).toThrow(/Duplicate machine/);
});

it.each(['bakery', 'vegetables'])('renders the complete %s factory', async (id) => {
  const d = descriptor(id);
  const library = await loadLibrary(d, model);
  const facility = createFacility(d, library);
  const { levels, targets, animate } = facility.build(new Scene());
  expect(levels).toHaveLength(id === 'bakery' ? 2 : 1);
  expect(targets.size).toBe(10);
  for (const [key, target] of targets) {
    const m = facility.machines.get(key)!;
    expect(target.userData['id']).toBe(key);
    expect(target.parent).toBe(levels[d.floors.findIndex((f) => f.name === m.floor)]);
    expect(target.children.length).toBeGreaterThan(0);
    expect(m.metrics.length).toBeGreaterThanOrEqual(3);
    readings(m).forEach(({ value, label, unit }, i) => {
      const metric = m.metrics[i];
      expect(metric).toMatchObject({ label, unit });
      expect(Math.abs(+value - metric.value)).toBeLessThanOrEqual(metric.variation + 1e-6);
    });
  }
  if (id === 'bakery') {
    showFloor(levels, facility.floors, 'First floor');
    expect(levels.map((l) => l.visible)).toEqual([false, true]);
    expect(facility.camera('First floor').target).toEqual([0, 6.1, -1.65]);
  } else {
    const drain = targets.get('drain')!;
    const before = new Box3().setFromObject(drain).min.z;
    animate(500);
    expect(new Box3().setFromObject(drain).min.z - before).toBeCloseTo(0.036 * Math.sin(18), 5);
  }
  showFloor(levels, facility.floors, 'All floors');
  expect(levels.every((l) => l.visible)).toBe(true);
});

it('caches nested models and animates separate instances in local coordinates', async () => {
  const d = descriptor('bakery');
  d.floors = [
    {
      id: 'top',
      name: 'Roof',
      elevation: 10,
      objects: [],
      machines: [1, 2].map((n) => ({
        id: 'm' + n,
        name: 'Motor',
        model: 'motor',
        parameters: { width: n },
        position: [n * 4, 0, 0],
        metrics: [{ label: 'Speed', unit: 'rpm', value: n, variation: 0 }],
      })),
    },
  ];
  const readModel = vi.fn(async (name: string) =>
    name === 'motor'
      ? {
          version: 1,
          parameters: { width: 1 },
          children: [{ model: 'blade', parameters: { width: { param: 'width' } } }],
        }
      : {
          version: 1,
          parameters: { width: 1 },
          children: [
            {
              type: 'box',
              size: [{ param: 'width' }, 1, 1],
              animations: [{ type: 'move', axis: 'z', speed: 2 }],
            },
          ],
        },
  );
  const lib = await loadLibrary(d, readModel as (name: string) => Promise<Model>);
  expect(readModel).toHaveBeenCalledTimes(2);
  const facility = createFacility(d, lib);
  const scene = new Scene();
  const { targets, animate } = facility.build(scene);
  animate(1500);
  scene.updateMatrixWorld(true);
  for (const n of [1, 2]) {
    const bounds = new Box3().setFromObject(targets.get('m' + n)!);
    expect(bounds.getCenter(new Vector3()).toArray()).toEqual([n * 4, 10, 3]);
    expect(bounds.getSize(new Vector3()).x).toEqual(n);
    expect(readings(facility.machines.get('m' + n)!)[0].value).toBe(String(n));
  }
});

it('uses degree rotations, phase offsets, distance-based paths and keyframes', () => {
  const group = new Group();
  animate(group, { type: 'rotate', axis: 'y', degreesPerSecond: 90 }, 0.5)(0.5);
  expect(group.rotation.y).toBeCloseTo(Math.PI / 2);
  animate(
    group,
    {
      type: 'path',
      points: [
        [0, 0, 0],
        [1, 0, 0],
        [1, 3, 0],
      ],
      speed: 2,
    },
    0,
  )(3);
  expect(group.position.toArray()).toEqual([1, 1, 0]);
  animate(
    group,
    {
      type: 'keyframes',
      property: 'scale.y',
      frames: [
        [0, 1],
        [2, 4],
      ],
    },
    0,
  )(1);
  expect(group.scale.y).toBe(2.5);
  expect(offsets({ grid: [2, 2, 1], step: [2, 3, 0] }).at(-1)).toEqual([2, 3, 0]);
  expect(offsets({ count: 3, step: [0, 1, 2] }).at(-1)).toEqual([0, 2, 4]);
  expect(offsets({ count: 4, radius: 2 })[1][0]).toBeCloseTo(2);
});

it('builds the documented motor example with an independent rotor speed for each instance', async () => {
  const factory = read('public/examples/demo.json');
  const library = await loadLibrary(factory, async (name) =>
    read('public/examples/' + name + '.json'),
  );
  const { targets, animate } = createFacility(factory, library).build(new Scene());
  animate(500);
  for (const [id, speed] of [
    ['motor-a', 90],
    ['motor-b', 180],
  ] as const) {
    const rotor = targets.get(id)!.getObjectByProperty('type', 'Group')!;
    const moving = rotor.getObjectsByProperty('type', 'Group').find((g) => g.userData['animated']);
    expect(moving?.rotation.y).toBeCloseTo((speed * Math.PI) / 360);
  }
});

it('batches custom triangles, profiles and primitives without merging animated materials', () => {
  const factory = descriptor('bakery');
  factory.floors = [
    { id: 'floor', name: 'Room', elevation: 0, objects: [{ model: 'custom' }], machines: [] },
  ];
  const custom: Model = {
    version: 1,
    children: [
      {
        type: 'mesh',
        vertices: [
          [0, 0, 0],
          [1, 0, 0],
          [0, 1, 0],
        ],
        indices: [0, 1, 2],
      },
      {
        type: 'extrude',
        profile: [
          [0, 0],
          [2, 0],
          [1, 1],
        ],
        depth: 1,
      },
      { type: 'plane', size: [2, 2] },
      { type: 'torus', radius: 1, tube: 0.2 },
      { type: 'cone', radius: 0.5, height: 1 },
      {
        type: 'sphere',
        radius: 1,
        animations: [
          {
            type: 'keyframes',
            property: 'opacity',
            loop: false,
            frames: [
              [0, 1],
              [1, 0.2],
            ],
          },
        ],
      },
    ],
  };
  const { levels, animate } = createFacility(factory, new Map([['custom', custom]])).build(
    new Scene(),
  );
  const meshes = levels[0].getObjectsByProperty('type', 'Mesh') as Mesh<
    BufferGeometry,
    MeshStandardMaterial
  >[];
  expect(meshes).toHaveLength(2);
  animate(1500);
  const opacities = meshes.map((m) => m.material.opacity).sort();
  expect(opacities[0]).toBeCloseTo(0.2);
  expect(opacities[1]).toBe(1);
});
