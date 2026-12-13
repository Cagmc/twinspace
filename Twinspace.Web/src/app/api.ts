export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function request(url: string, options?: RequestInit) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const message =
      response.status === 400 ? await response.json() : 'Request failed (' + response.status + ').';
    throw new ApiError(response.status, message);
  }
  return response;
}

export async function getJson<T>(url: string): Promise<T> {
  return (await request(url)).json();
}
