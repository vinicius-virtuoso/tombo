import { AVISOS } from '@/lib/avisos';

export function Aviso({ code }: { code?: string | string[] }) {
  const message = typeof code === 'string' ? AVISOS[code] : undefined;
  return <p role="status" className="note bg-mark font-semibold empty:hidden">{message}</p>;
}

export const Failure = ({ message }: { message: string }) => (
  <p role="alert" className="note font-semibold text-red">{message}</p>
);

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-md border-2 border-dashed border-ink/40 bg-white p-4">{children}</p>
);
