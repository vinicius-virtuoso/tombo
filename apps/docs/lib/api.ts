export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3333';

export type CallInput = {
  path?: Record<string, string>;
  query?: Record<string, string>;
  body?: string;
};
export type CallResult = { status: number; body: unknown; ms: number };

export async function callApi(
  endpoint: { method: string; path: string },
  input: CallInput,
  token?: string,
): Promise<CallResult> {
  const path = endpoint.path.replace(/\{(\w+)\}/g, (_, name) =>
    encodeURIComponent(input.path?.[name] ?? ''),
  );
  const query = new URLSearchParams(
    Object.entries(input.query ?? {}).filter(([, value]) => value !== ''),
  ).toString();
  const headers: Record<string, string> = {};
  if (input.body) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;

  const started = Date.now();
  try {
    const res = await fetch(`${API_URL}${path}${query ? `?${query}` : ''}`, {
      method: endpoint.method,
      headers,
      body: input.body || undefined,
    });
    const text = await res.text();
    let body: unknown = text || null;
    try {
      body = JSON.parse(text);
    } catch {
      // resposta vazia ou que não é JSON
    }
    return { status: res.status, body, ms: Date.now() - started };
  } catch {
    const message = 'Não foi possível falar com a API. Ela pode estar acordando: tente de novo.';
    return { status: 0, body: { message }, ms: Date.now() - started };
  }
}

export const errorMessage = (result: CallResult) =>
  (result.body as { message?: string } | null)?.message ?? `Erro ${result.status}`;

export type SimulationRow = { student: number; status: string; position: number | null };

export async function runSimulation(): Promise<SimulationRow[]> {
  const run = await callApi({ method: 'POST', path: '/demo/runs' }, {});
  if (run.status !== 201) throw new Error(errorMessage(run));
  const { bookId, tokens } = run.body as { bookId: string; tokens: string[] };

  return Promise.all(
    tokens.map(async (token, i) => {
      const res = await callApi(
        { method: 'POST', path: '/books/{id}/reservations' },
        { path: { id: bookId } },
        token,
      );
      if (res.status !== 201) throw new Error(errorMessage(res));
      const { status, position } = res.body as SimulationRow;
      return { student: i + 1, status, position };
    }),
  );
}
