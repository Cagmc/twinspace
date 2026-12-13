import { Component, computed, inject, input } from '@angular/core';
import { Draft, at, type Path, camera } from './draft';
import schema from '../../../Twinspace.Api/Data/schemas/model.json' with { type: 'json' };

const repeats: Record<string, object> = {
  linear: { count: 3, step: [1, 0, 0] },
  grid: { grid: [2, 1, 2], step: [1, 0, 1] },
  circle: { count: 6, radius: 2 },
  positions: {
    positions: [
      [0, 0, 0],
      [1, 0, 0],
    ],
  },
};
const options: Record<string, string[]> = {
  icon: ['leaf', 'wheat', 'cube'],
  axis: ['x', 'y', 'z'],
  property: [
    'visible',
    'opacity',
    'roughness',
    'metalness',
    'emissiveIntensity',
    ...['position', 'rotation', 'scale'].flatMap((f) => ['x', 'y', 'z'].map((a) => f + '.' + a)),
  ],
};
const lists = [
  'positions',
  'points',
  'vertices',
  'profile',
  'metrics',
  'colors',
  'frames',
  'indices',
];
function extras(n: any, key: string, model: boolean) {
  const values: Record<string, unknown> = {};
  if (n.type || n.model) {
    if (key === 'animations') {
      values['phase'] = 0;
      if (n.type === 'path') Object.assign(values, { axis: 'x', taper: 0.1 });
      if (n.type === 'keyframes') values['loop'] = true;
    } else {
      Object.assign(values, { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] });
      if (model) {
        Object.assign(values, { castShadow: true, repeat: repeats['linear'] });
        if (n.type && !['group', 'light', 'particles', 'flow'].includes(n.type))
          values['material'] = 'white';
        if (n.type === 'box') values['radius'] = 0.05;
        if (n.type === 'cylinder') values['top'] = 0.3;
      }
      if (n.model) values['parameters'] = {};
    }
  }
  if (n.floors) Object.assign(values, { icon: 'cube', preview: 'preview.png' });
  if (n.machines) values['camera'] = camera;
  if (n.version && model) values['parameters'] = {};
  if (key === 'material')
    Object.assign(values, {
      opacity: 1,
      roughness: 0.5,
      metalness: 0,
      emissive: '#000000',
      emissiveIntensity: 1,
    });
  return values;
}
@Component({ selector: 'property-fields', templateUrl: './inspector.html' })
export class Inspector {
  d = inject(Draft);
  path = input.required<Path>();
  value = computed(() => at(this.d.data(), this.path()));
  key = computed(() => String(this.path().at(-1)));
  parent = computed(() => at(this.d.data(), this.path().slice(0, -1)));
  optional = computed(() =>
    extras(
      this.value(),
      typeof this.path().at(-1) === 'number' ? String(this.path().at(-2)) : this.key(),
      !this.d.factory,
    ),
  );
  fields = computed(() =>
    Object.keys({ ...this.optional(), ...this.value() }).filter(
      (k) =>
        ![
          'type',
          'version',
          '$schema',
          'children',
          'floors',
          'objects',
          'machines',
          'animations',
          'model',
        ].includes(k),
    ),
  );
  palette = schema.definitions.material.anyOf[1].enum!;
  repeats = Object.keys(repeats);
  list = computed(() => lists.includes(this.key()));
  entries = computed(() =>
    Array.isArray(this.value())
      ? this.value()
          .map((_: unknown, i: number) => i)
          .filter((i: number) => this.key() !== 'indices' || i % 3 === 0)
      : [],
  );
  parametersForDisplay = computed(() => Object.keys(this.value()));
  numberChange(input: HTMLInputElement, v: number) {
    if (Number.isFinite(input.valueAsNumber)) this.set(input.valueAsNumber);
    input.value = String(v);
  }
  parameters = computed(() => Object.keys((this.d.data() as any)?.parameters ?? {}));
  available = computed(() =>
    Object.entries(this.d.current()?.library.get(this.parent()?.model)?.parameters ?? {}).filter(
      ([k]) => !Object.hasOwn(this.value(), k),
    ),
  );
  child(k: string | number) {
    return [...this.path(), k];
  }
  set(v: unknown) {
    this.d.set(this.path(), v);
  }
  choices() {
    return this.key() === 'axis' && this.parent().type === 'flow'
      ? ['x', 'z']
      : options[this.key()];
  }
  kind = computed(() => {
    const v = this.value();
    if (this.path().at(-2) === 'parameters') return 'number';
    if (this.key() === 'parameters') return 'parameters';
    if (this.key() === 'material' && typeof v === 'string') return 'material';
    if (this.choices()) return 'choice';
    if (Array.isArray(v)) return this.list() ? 'list' : 'vector';
    return v?.param ? 'number' : typeof v;
  });
  bindable = computed(() => {
    const k = this.key(),
      p = this.path();
    return (
      this.parameters().length &&
      !this.d.factory &&
      !['count', 'opacity', 'roughness', 'metalness'].includes(k) &&
      !['indices', 'grid'].includes(String(p.at(-2))) &&
      !(p.length === 2 && p[0] === 'parameters')
    );
  });
  changeOption(value: string) {
    if (this.key() === 'property' && (value === 'visible') !== (this.value() === 'visible')) {
      this.d.edit((data) => {
        const track = at(data, this.path().slice(0, -1));
        track.property = value;
        for (const f of track.frames) f[1] = value === 'visible' ? !!f[1] : Number(f[1]);
      });
    } else this.set(value);
  }
  repeatMode() {
    const v = this.value();
    return v.grid ? 'grid' : v.positions ? 'positions' : v.radius ? 'circle' : 'linear';
  }
  repeat(mode: string) {
    this.set({ ...repeats[mode], phase: this.value().phase });
  }
  parameter(name: string, value = 1) {
    if (name && !Object.hasOwn(this.value(), name)) this.set({ ...this.value(), [name]: value });
  }
  add() {
    const key = this.key(),
      items = this.value(),
      last = items.at(-1);
    let item: any;
    switch (key) {
      case 'metrics': {
        let i = 1;
        while (items.some((m: any) => m.label === 'Metric ' + i)) i++;
        item = { label: 'Metric ' + i, unit: '', value: 0, variation: 0 };
        break;
      }
      case 'colors':
        item = '#ff8800';
        break;
      case 'frames':
        item = [this.numeric(last[0]) + 1, last[1]];
        break;
      case 'indices':
        this.set([...items, 0, 1, 2]);
        return;
      default:
        item = [...last];
        item[0] = this.numeric(last[0]) + 1;
    }
    this.set([...items, item]);
  }
  numeric(v: any) {
    return v?.param ? (this.d.data() as any).parameters[v.param] : v;
  }
  remove(i: number) {
    this.d.edit((data) => {
      const list = at(data, this.path());
      list.splice(i, this.key() === 'indices' ? 3 : 1);
      if (this.key() === 'vertices') {
        const mesh = at(data, this.path().slice(0, -1));
        mesh.indices = mesh.indices.map((n: number) => (n === i ? -1 : n > i ? n - 1 : n));
      }
    });
  }
}
