export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string };

type Options = { method?: string; body?: unknown; token?: string; clientIp?: string };

/** Chamada à API a partir do servidor do Next. Nunca roda no navegador. */
export async function request<T>(path: string, o: Options = {}): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (o.body !== undefined) headers['content-type'] = 'application/json';
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  // sem isto, todos os visitantes dividiriam o limite de requisições do servidor do Next
  if (process.env.PROXY_SECRET && o.clientIp) {
    headers['x-proxy-secret'] = process.env.PROXY_SECRET;
    headers['x-client-ip'] = o.clientIp;
  }
  try {
    const res = await fetch(`${process.env.API_URL ?? 'http://localhost:3333'}${path}`, {
      method: o.method ?? 'GET',
      cache: 'no-store',
      headers,
      body: o.body === undefined ? undefined : JSON.stringify(o.body),
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (res.ok) return { ok: true, data: data as T };
    return {
      ok: false,
      status: res.status,
      code: data?.code ?? 'ERROR',
      message: data?.message ?? 'Algo deu errado.',
    };
  } catch {
    return {
      ok: false,
      status: 0,
      code: 'API_OFFLINE',
      message: 'A biblioteca não respondeu. Ela pode estar acordando: tente de novo em um minuto.',
    };
  }
}
