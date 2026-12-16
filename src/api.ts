export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status: number, data: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function api(path: string, options: RequestInit = {}): Promise<any> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) },
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text };
  }
  if (!res.ok) {
    throw new ApiError(data?.error || `خطای سرور (${res.status})`, res.status, data);
  }
  return data;
}

export function get(path: string) {
  return api(path);
}

export function post(path: string, body: any = {}) {
  return api(path, { method: 'POST', body: JSON.stringify(body) });
}

export function put(path: string, body: any = {}) {
  return api(path, { method: 'PUT', body: JSON.stringify(body) });
}

export function patch(path: string, body: any = {}) {
  return api(path, { method: 'PATCH', body: JSON.stringify(body) });
}

export function withQuery(path: string, params: Record<string, string | number | null | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}
