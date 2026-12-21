'use client';

import { useId, useState } from 'react';
import { callApi, CallResult, errorMessage } from '@/lib/api';
import type { Endpoint } from '@/lib/spec';

const ACCOUNTS = [
  { email: 'biblioteca@demo.tombo.local', label: 'Bibliotecária' },
  ...Array.from({ length: 10 }, (_, i) => ({
    email: `aluno${i + 1}@demo.tombo.local`,
    label: `Aluno ${i + 1}`,
  })),
];

async function demoToken(email: string) {
  const key = `tombo:${email}`;
  const cached = sessionStorage.getItem(key);
  if (cached) return cached;
  const accounts = await callApi({ method: 'GET', path: '/demo/accounts' }, {});
  if (accounts.status !== 200) throw new Error(errorMessage(accounts));
  const { password } = accounts.body as { password: string };
  const login = await callApi(
    { method: 'POST', path: '/auth/login' },
    { body: JSON.stringify({ email, password }) },
  );
  if (login.status !== 200) throw new Error(errorMessage(login));
  const { accessToken } = login.body as { accessToken: string };
  sessionStorage.setItem(key, accessToken);
  return accessToken;
}

export function TryIt({ endpoint }: { endpoint: Endpoint }) {
  const id = useId();
  const [values, setValues] = useState<Record<string, string>>({});
  const [body, setBody] = useState(() =>
    endpoint.requestExample ? JSON.stringify(endpoint.requestExample, null, 2) : '',
  );
  const [account, setAccount] = useState(ACCOUNTS[endpoint.role === 'STUDENT' ? 1 : 0].email);
  const [token, setToken] = useState('');
  const [result, setResult] = useState<CallResult | null>(null);
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure('');
    setResult(null);
    try {
      const bearer = endpoint.auth ? token.trim() || (await demoToken(account)) : undefined;
      const pick = (kind: 'path' | 'query') =>
        Object.fromEntries(
          endpoint.params.filter((p) => p.in === kind).map((p) => [p.name, values[p.name] ?? '']),
        );
      const res = await callApi(endpoint, { path: pick('path'), query: pick('query'), body }, bearer);
      // token vencido ou dados restaurados: o próximo envio entra de novo
      if (res.status === 401) sessionStorage.removeItem(`tombo:${account}`);
      setResult(res);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded-lg border border-line bg-surface-2 p-3">
      <summary className="cursor-pointer font-mono text-sm font-semibold">Executar</summary>
      <form onSubmit={send} className="mt-3 space-y-3">
        {endpoint.params.map((p) => (
          <label key={p.name} className="block space-y-1 text-sm">
            <span className="font-mono">{p.name}{p.required ? ' *' : ''}</span>
            <input
              className="input"
              required={p.required && p.in === 'path'}
              value={values[p.name] ?? ''}
              onChange={(e) => setValues({ ...values, [p.name]: e.target.value })}
            />
          </label>
        ))}
        {endpoint.requestExample !== undefined && (
          <label className="block space-y-1 text-sm">
            <span className="font-mono">corpo (JSON)</span>
            <textarea className="input" rows={6} spellCheck={false} value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
        )}
        {endpoint.auth && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-sm">
              <span className="font-mono">conta de demonstração</span>
              <select className="input" value={account} onChange={(e) => setAccount(e.target.value)}>
                {ACCOUNTS.map((a) => <option key={a.email} value={a.email}>{a.label}</option>)}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-mono">ou cole um token</span>
              <input className="input" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" />
            </label>
          </div>
        )}
        <button className="btn" disabled={busy} aria-describedby={`${id}-status`}>
          {busy ? 'Enviando…' : 'Enviar'}
        </button>
      </form>
      <div id={`${id}-status`} role="status" className="mt-3 space-y-2">
        {failure && <p className="text-sm text-danger">{failure}</p>}
        {result && (
          <>
            <p className="font-mono text-sm">
              <span className={result.status >= 200 && result.status < 300 ? 'text-accent' : 'text-danger'}>
                {result.status || 'sem resposta'}
              </span>
              <span className="text-muted"> em {result.ms} ms</span>
            </p>
            {result.body != null && (
              <pre className="code max-h-80" tabIndex={0}>{JSON.stringify(result.body, null, 2)}</pre>
            )}
          </>
        )}
      </div>
    </details>
  );
}
