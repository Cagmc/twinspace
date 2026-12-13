import {
  check,
  checkFloors,
  inspect,
  factorySchema,
  modelSchema,
  numericSchema,
} from '../src/app/validation.ts';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import { instantiate, references } from '../src/app/descriptor.ts';

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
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
        checkFloors(floors, camera);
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
