const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem('autospare_token');
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) localStorage.setItem('autospare_token', token);
    else localStorage.removeItem('autospare_token');
  } catch {
    // ignore storage restrictions
  }
}

export class ApiError extends Error {
  status: number;
  errors?: { path: string; message: string }[];
  constructor(message: string, status: number, errors?: { path: string; message: string }[]) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined | null>;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { params, headers, body, ...rest } = options;
  let url = `${API_BASE}${path}`;
  if (params) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') {
        sp.set(k, String(v));
      }
    }
    const qs = sp.toString();
    if (qs) url += `?${qs}`;
  }

  const token = getStoredToken();
  const isFormData = body instanceof FormData;

  const res = await fetch(url, {
    ...rest,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let errors: { path: string; message: string }[] | undefined;
    if (contentType.includes('application/json')) {
      const data = await res.json().catch(() => null);
      if (data?.message) message = data.message;
      if (Array.isArray(data?.errors)) errors = data.errors;
    }
    throw new ApiError(message, res.status, errors);
  }

  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  if (contentType.includes('text/html')) {
    throw new ApiError(
      'Backend API is not connected on this deployment. Please contact us on WhatsApp or call our shop desk.',
      503
    );
  }
  return (await res.text()) as unknown as T;
}

export function getApiBase(): string {
  return API_BASE;
}

export async function downloadAuthenticatedCsv(path: string, filename: string) {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Failed to export CSV.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
