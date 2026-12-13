import { loadLibrary, type Descriptor, type Model } from './descriptor';
import { createFacility } from './scene';

async function read<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw Error(path + ' returned ' + response.status);
  return response.json();
}
export async function loadFacility(file: string) {
  try {
    const factory = await read<Descriptor>('factories/' + encodeURIComponent(file));
    const library = await loadLibrary(factory, (name) => read<Model>('models/' + name + '.json'));
    return createFacility(factory, library);
  } catch (e) {
    console.error('Unable to load factory', file, e);
    return null;
  }
}
