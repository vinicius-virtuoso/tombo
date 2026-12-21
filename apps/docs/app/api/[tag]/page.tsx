import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TryIt } from '@/components/TryIt';
import { tags } from '@/lib/content';
import type { Endpoint, Field } from '@/lib/spec';

type Props = { params: Promise<{ tag: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => tags.map((tag) => ({ tag: tag.slug }));

const find = async ({ params }: Props) => {
  const { tag: slug } = await params;
  return tags.find((tag) => tag.slug === slug) ?? notFound();
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await find(props)).name };
}

const ROLES: Record<string, string> = {
  STUDENT: 'aluno',
  LIBRARIAN: 'bibliotecário',
  ANY: 'qualquer conta',
};

function Fields({ caption, fields }: { caption: string; fields: Field[] }) {
  if (!fields.length) return null;
  return (
    <table className="w-full text-left text-sm">
      <caption className="pb-1 text-left font-mono text-xs uppercase text-muted">{caption}</caption>
      <thead className="sr-only">
        <tr><th>Nome</th><th>Tipo</th><th>Obrigatório</th></tr>
      </thead>
      <tbody>
        {fields.map((f) => (
          <tr key={f.name} className="border-t border-line">
            <th scope="row" className="py-1.5 pr-3 font-mono font-normal">{f.name}</th>
            <td className="break-all py-1.5 pr-3 font-mono text-muted">{f.type}</td>
            <td className="py-1.5 text-muted">{f.required ? 'obrigatório' : 'opcional'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const json = (value: unknown) => JSON.stringify(value, null, 2);

function EndpointDoc({ endpoint: e }: { endpoint: Endpoint }) {
  return (
    <section id={e.id} className="card space-y-4" aria-labelledby={`${e.id}-titulo`}>
      <div className="space-y-2">
        <h2 id={`${e.id}-titulo`} className="font-mono text-lg font-bold">{e.summary}</h2>
        <p className="flex flex-wrap items-center gap-2 font-mono text-sm">
          <span className="rounded bg-surface-2 px-2 py-0.5 font-bold text-accent">{e.method}</span>
          <span className="break-all">{e.path}</span>
          <span className="rounded border border-line px-2 py-0.5 text-xs text-muted">
            {e.auth ? ROLES[e.role ?? 'ANY'] : 'público'}
          </span>
        </p>
        {e.description && <p className="text-sm text-muted">{e.description}</p>}
      </div>
      <Fields caption="Parâmetros" fields={e.params} />
      <Fields caption="Corpo" fields={e.requestFields} />
      <div className="space-y-2">
        <h3 className="font-mono text-xs uppercase text-muted">Respostas</h3>
        {e.responses.map((r) =>
          r.example === undefined ? (
            <p key={r.status} className="font-mono text-sm">
              <span className={Number(r.status) < 400 ? 'text-accent' : 'text-danger'}>{r.status}</span>
              <span className="text-muted">{Number(r.status) < 400 ? ' sem corpo' : ' erro'}</span>
            </p>
          ) : (
            <details key={r.status}>
              <summary className="cursor-pointer font-mono text-sm text-accent">{r.status} exemplo</summary>
              <pre className="code mt-2" tabIndex={0}>{json(r.example)}</pre>
            </details>
          ),
        )}
      </div>
      <TryIt endpoint={e} />
    </section>
  );
}

export default async function TagPage(props: Props) {
  const tag = await find(props);
  return (
    <>
      <h1 className="font-mono text-3xl font-bold">{tag.name}</h1>
      {tag.endpoints.map((e) => <EndpointDoc key={e.id} endpoint={e} />)}
    </>
  );
}
