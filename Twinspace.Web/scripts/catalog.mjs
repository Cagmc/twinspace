import Ajv from 'ajv';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import { instantiate, references } from '../src/app/descriptor.ts';

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const ajv = new Ajv({ allErrors: true });
const factorySchema = ajv.compile(
  json(new URL('../../Twinspace.Api/Data/schemas/factory.json', import.meta.url)),
);
const schema = json(new URL('../../Twinspace.Api/Data/schemas/model.json', import.meta.url));
const modelSchema = ajv.compile(schema);
const resolved = structuredClone(schema);
resolved.definitions.token = false;
const numericSchema = ajv.compile(resolved);

function check(validate, data) {
  if (validate(data)) return;
  const errors = validate.errors;
  const depth = Math.max(...errors.map((e) => e.instancePath.length));
  throw Error(ajv.errorsText(errors.filter((e) => e.instancePath.length === depth).slice(0, 5)));
}
function unique(items, label) {
  const seen = new Set();
  for (const key of items) {
    if (seen.has(key)) throw Error('Duplicate ' + label + ' ' + key);
    seen.add(key);
  }
}
function inspect(node) {
  if (
    node.type === 'mesh' &&
    (node.indices.length % 3 || node.indices.some((i) => i >= node.vertices.length))
  )
    throw Error('Invalid triangle indices');
  if (node.repeat?.grid?.reduce((a, b) => a * b) > 100000) throw Error('Grid is too large');
  for (const a of node.animations ?? []) {
    if (
      a.type === 'path' &&
      a.points.some((p, i) => i && p.every((v, k) => v === a.points[i - 1][k]))
    )
      throw Error('Path contains a zero-length segment');
    if (
      a.type === 'keyframes' &&
      a.frames.some(
        ([t, value], i) =>
          (i ? t <= a.frames[i - 1][0] : t !== 0) ||
          typeof value !== (a.property === 'visible' ? 'boolean' : 'number'),
      )
    )
      throw Error('Keyframes must start at zero, increase in time and match the property type');
  }
  node.children?.forEach(inspect);
}
function at(file, fn) {
  try {
    return fn();
  } catch (e) {
    throw Error(file + ': ' + e.message, { cause: e });
  }
}
export function catalog(root = '../Twinspace.Api/Data') {
  const models = new Map();
  function validate(ref, chain = []) {
    const name = ref.model,
      file = join(root, 'models', name + '.json');
    at(file, () => {
      if (chain.includes(name)) throw Error('Circular reference ' + [...chain, name].join(' -> '));
      if (!models.has(name)) {
        const data = json(file);
        check(modelSchema, data);
        models.set(name, data);
      }
      const model = instantiate(models.get(name), ref.parameters);
      check(numericSchema, model);
      inspect(model);
      for (const child of references(model.children)) validate(child, [...chain, name]);
    });
  }
  const directory = join(root, 'factories'),
    ids = new Set();
  const factories = readdirSync(directory)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) =>
      at(join(directory, file), () => {
        const data = json(join(directory, file));
        check(factorySchema, data);
        const { id, floors, camera } = data;
        if (ids.has(id)) throw Error('Duplicate factory id ' + id);
        ids.add(id);
        unique(
          floors.map((f) => f.id),
          'floor id',
        );
        unique(['All floors', ...floors.map((f) => f.name)], 'floor name');
        const machines = floors.flatMap((f) => f.machines);
        unique(
          machines.map((m) => m.id),
          'machine id',
        );
        for (const m of machines)
          unique(
            m.metrics.map((metric) => metric.label),
            'metric on ' + m.id,
          );
        for (const c of [camera, ...floors.map((f) => f.camera).filter(Boolean)])
          if (c.direction.every((n) => n === 0)) throw Error('Camera direction must be nonzero');
        for (const f of floors) for (const item of [...f.objects, ...f.machines]) validate(item);
        return { id, file };
      }),
    );
  for (const { id, file } of factories) {
    if (file !== id + '.json') throw Error(file + ' must match factory ID ' + id);
  }
  for (const file of readdirSync(join(root, 'models'), { recursive: true })) {
    if (file.endsWith('.json')) validate({ model: file.slice(0, -5).split(sep).join('/') });
  }
  return factories.length;
}
if (import.meta.main) console.log('Validated ' + catalog() + ' factories.');
