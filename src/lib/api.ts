export class ApiError extends Error {
  code: string;
  status: number;
  fields?: Record<string, string>;

  constructor(code: string, message: string, status = 0, fields?: Record<string, string>) {
    super(message);
    this.code = code;
    this.status = status;
    this.fields = fields;
  }
}

export async function apiJson<T>(url: string, init?: RequestInit & { token?: string }): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (init?.token) {
    headers.set('Authorization', `Bearer ${init.token}`);
  }

  let res: Response;
  try {
    res = await fetch(url, { ...init, headers });
  } catch {
    throw new ApiError('unavailable', 'Sem conexão agora. Confere a internet e tenta de novo.', 0);
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* resposta vazia ou não-JSON */
  }

  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; fields?: Record<string, string> } } | null)?.error;
    throw new ApiError(
      err?.code ?? (res.status >= 500 ? 'internal' : 'unknown'),
      err?.message ?? 'Algo deu errado. Tenta de novo.',
      res.status,
      err?.fields,
    );
  }

  return data as T;
}
