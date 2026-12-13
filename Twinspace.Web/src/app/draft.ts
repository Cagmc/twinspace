import { computed, Injectable, signal, DestroyRef, inject } from '@angular/core';
import { getJson } from './api';
import {
  instantiate,
  references,
  type Descriptor,
  type Model,
  type Library,
  type Placement,
} from './descriptor';
import {
  check,
  checkFloors,
  inspect,
  factorySchema,
  modelSchema,
  numericSchema,
} from './validation';

export type Path = (string | number)[];
export type Scalar = number | { param: string };
type Editable<T> = T extends number
  ? Scalar
  : T extends object
    ? { [K in keyof T]: Editable<T[K]> }
    : T;
export type DocumentData = Descriptor | Editable<Model>;
export function at(data: any, path: Path): any {
  return path.reduce((value, key) => value?.[key], data);
}
export function put(data: any, path: Path, value: any) {
  const parent = at(data, path.slice(0, -1)),
    key = path.at(-1)!;
  if (value !== undefined) parent[key] = value;
  else if (Array.isArray(parent)) parent.splice(+key, 1);
  else delete parent[key];
}
export const camera: Descriptor['camera'] = {
  target: [0, 0, 0],
  direction: [1, 1, 1],
  distance: 8,
  width: 10,
};
export const blank: Descriptor = {
  version: 1,
  id: 'new-factory',
  title: 'New factory',
  description: 'A new factory.',
  category: 'Production',
  camera,
  floors: [{ id: 'ground', name: 'Ground', elevation: 0, objects: [], machines: [] }],
};
export const box = { type: 'box', size: [1, 1, 1] };
export const parts: Record<string, object> = {
  box,
  group: { type: 'group', children: [box] },
  sphere: { radius: 0.5 },
  icosahedron: { radius: 0.5 },
  plane: { size: [1, 1] },
  cylinder: { radius: 0.5, height: 1 },
  cone: { radius: 0.5, height: 1 },
  torus: { radius: 0.5, tube: 0.1 },
  extrude: {
    profile: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    depth: 0.25,
  },
  mesh: {
    vertices: [
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
    ],
    indices: [0, 1, 2],
  },
  light: { color: '#ffffff', intensity: 3, distance: 5 },
  flow: {
    axis: 'x',
    length: 3,
    speed: 1,
    count: 30,
    width: 0.6,
    jitter: 0.03,
    radius: 0.05,
    colors: ['#ff8822'],
  },
  particles: {
    count: 80,
    size: 0.15,
    opacity: 0.6,
    color: '#ffffff',
    rise: 2,
    speed: 0.4,
    spread: [0.3, 0.1, 0.3],
    drift: [0.2, 0, 0],
  },
};
export const rootModel = '@draft';
export async function resolveDraft(
  data: DocumentData,
  factory: boolean,
  name: string,
  read: (key: string) => Promise<Model>,
) {
  check(factory ? factorySchema : modelSchema, data);
  const scene = factory ? (data as Descriptor) : structuredClone(blank);
  const library: Library = new Map();
  if (factory) checkFloors(scene.floors, scene.camera);
  else {
    library.set(rootModel, data as Model);
    scene.floors[0].objects.push({ model: rootModel });
  }
  async function validate(ref: Placement, chain: string[]) {
    const key = ref.model;
    if (chain.includes(key) || (!factory && key === name))
      throw Error('Circular reference: ' + [...chain, key].join(' → '));
    if (!library.has(key)) {
      const model = await read(key);
      check(modelSchema, model);
      library.set(key, model);
    }
    const model = instantiate(library.get(key)!, ref.parameters);
    check(numericSchema, model);
    inspect(model);
    for (const child of references(model.children)) await validate(child, [...chain, key]);
  }
  for (const floor of scene.floors)
    for (const item of [...floor.objects, ...floor.machines]) await validate(item, []);
  return { data, scene, library };
}
type Snapshot = { text: string; path: Path };
@Injectable()
export class Draft {
  text = signal('');
  current = signal<Awaited<ReturnType<typeof resolveDraft>> | null>(null);
  data = computed(() => this.current()?.data);
  path = signal<Path>([]);
  node = computed(() => at(this.data(), this.path()));
  floor = computed(() => (this.path()[0] === 'floors' ? +this.path()[1] : 0));
  factory = false;
  name = '';
  error = signal('');
  invalid = signal(false);
  pending = signal(false);
  locked = computed(() => this.pending() || this.invalid());
  history = signal<Snapshot[]>([]);
  future = signal<Snapshot[]>([]);
  time = signal(0);
  playing = signal(false);
  preview = signal(false);
  track = signal(0);
  private revision = 0;
  private cache = new Map<string, Model>();
  refreshReferences() {
    this.cache.clear();
  }
  private timer?: ReturnType<typeof setTimeout>;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.timer);
      this.revision++;
    });
  }
  reset(text: string, factory: boolean, name: string) {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.revision++;
    this.factory = factory;
    this.name = name;
    this.cache.clear();
    this.current.set(null);
    this.text.set(text);
    this.path.set([]);
    this.history.set([]);
    this.future.set([]);
    this.error.set('');
    this.invalid.set(false);
    this.pending.set(false);
    this.track.set(0);
    this.stop();
    if (text) this.parse(text);
  }
  stop() {
    this.playing.set(false);
    this.preview.set(false);
    this.time.set(0);
  }
  select(path: Path) {
    this.path.set(path);
    this.track.set(0);
  }
  private snapshot() {
    return { text: this.text(), path: this.path() };
  }
  private remember() {
    this.history.update((h) => [...h.slice(-79), this.snapshot()]);
    this.future.set([]);
  }
  type(text: string) {
    if (!this.timer) this.remember();
    clearTimeout(this.timer);
    this.timer = undefined;
    this.revision++;
    this.pending.set(true);
    this.text.set(text);
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.parse(text);
    }, 300);
  }
  undo(back = true) {
    const [from, to] = back ? [this.history, this.future] : [this.future, this.history];
    const item = from().at(-1);
    if (!item) return;
    clearTimeout(this.timer);
    this.timer = undefined;
    to.update((h) => [...h, this.snapshot()]);
    from.update((h) => h.slice(0, -1));
    this.text.set(item.text);
    this.parse(item.text, item.path);
  }
  edit(change: (data: any) => void, path = this.path()) {
    if (this.locked() || !this.current()) return;
    const data = structuredClone(this.data());
    change(data);
    return this.parse(JSON.stringify(data, null, 2), path, true);
  }
  set(path: Path, value: any) {
    return this.edit((d) => put(d, path, value));
  }
  async parse(text: string, path = this.path(), visual = false) {
    clearTimeout(this.timer);
    this.timer = undefined;
    const revision = ++this.revision;
    this.pending.set(true);
    try {
      const result = await resolveDraft(JSON.parse(text), this.factory, this.name, async (key) => {
        if (this.cache.has(key)) return this.cache.get(key)!;
        try {
          const model = await getJson<Model>('/api/models/' + key);
          if (revision === this.revision) this.cache.set(key, model);
          return model;
        } catch {
          throw Error('Cannot load model ' + key);
        }
      });
      if (revision !== this.revision) return false;
      if (visual && text !== this.text()) {
        this.remember();
        this.text.set(text);
      }
      this.current.set(result);
      this.stop();
      const next = at(result.data, path) ? path : [];
      if (JSON.stringify(next) !== JSON.stringify(this.path())) this.select(next);
      if (!this.node()?.animations?.[this.track()]) this.track.set(0);
      this.invalid.set(false);
      this.error.set('');
      return true;
    } catch (e) {
      if (revision === this.revision) {
        this.error.set((e as Error).message);
        if (!visual) this.invalid.set(true);
      }
      return false;
    } finally {
      if (revision === this.revision) this.pending.set(false);
    }
  }
}
