'use client';

import { useEffect, useRef } from 'react';
import { AVISOS } from '@/lib/avisos';

/** Recebe o foco para ser anunciado, e sai da URL para não voltar ao recarregar. */
export function Aviso({ code }: { code?: string | string[] }) {
  const message = typeof code === 'string' ? AVISOS[code] : undefined;
  const ref = useRef<HTMLParagraphElement>(null);
  // sem dependências: o mesmo aviso pode chegar duas vezes seguidas
  useEffect(() => {
    if (!message || !location.search.includes('aviso=')) return;
    ref.current?.focus();
    history.replaceState(null, '', location.pathname);
  });
  return (
    <p ref={ref} tabIndex={-1} role="status" className="note bg-mark font-semibold empty:hidden">
      {message}
    </p>
  );
}

export const Failure = ({ message }: { message: string }) => (
  <p role="alert" className="note font-semibold text-red">{message}</p>
);

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-md border-2 border-dashed border-ink/40 bg-white p-4">{children}</p>
);
