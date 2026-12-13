import { ApiError, getJson } from './api';
import { loadLibrary, type Descriptor, type Model } from './descriptor';
import { createFacility } from './scene';

export async function loadFacility(id: string) {
  const factory = await getJson<Descriptor>('/api/factories/' + encodeURIComponent(id)).catch(
    (error) => {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    },
  );
  if (!factory) return undefined;
  const library = await loadLibrary(factory, (name) => getJson<Model>('/api/models/' + name));
  return createFacility(factory, library);
}
