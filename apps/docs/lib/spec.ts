export type Field = { name: string; type: string; required: boolean };
export type Param = Field & { in: 'path' | 'query' };
export type ResponseDoc = { status: string; example?: unknown };
export type Endpoint = {
  id: string;
  method: string;
  path: string;
  summary: string;
  description?: string;
  auth: boolean;
  role?: string;
  params: Param[];
  requestFields: Field[];
  requestExample?: unknown;
  responses: ResponseDoc[];
};
export type Tag = { slug: string; name: string; endpoints: Endpoint[] };

/* eslint-disable @typescript-eslint/no-explicit-any */
type Schema = any;

const slugify = (name: string) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\W+/g, '-');

export function parseSpec(doc: any): Tag[] {
  const resolve = (schema: Schema): Schema => {
    if (schema?.$ref) return resolve(doc.components.schemas[schema.$ref.split('/').pop()]);
    const options = schema?.anyOf ?? schema?.oneOf;
    return options ? resolve(options.find((o: Schema) => o.type !== 'null')) : (schema ?? {});
  };

  const example = (input: Schema): unknown => {
    const s = resolve(input);
    if (s.enum) return s.enum[0];
    if (s.const !== undefined) return s.const;
    if (s.type === 'object' || s.properties) {
      return Object.fromEntries(Object.entries(s.properties ?? {}).map(([k, v]) => [k, example(v)]));
    }
    if (s.type === 'array') return [example(s.items)];
    if (s.type === 'integer' || s.type === 'number') return s.default ?? Math.max(s.minimum ?? 1, 1);
    if (s.type === 'boolean') return true;
    const formats: Record<string, string> = {
      uuid: '3f8a1c2e-5b7d-4e9a-8c1f-2a6b9d0e4f31',
      date: '2026-12-16',
      'date-time': '2026-12-16T15:00:00.000Z',
      email: 'ana@exemplo.com',
    };
    return formats[s.format] ?? 'texto';
  };

  const field = (name: string, schema: Schema, required: boolean): Field => {
    const s = resolve(schema);
    return { name, type: s.enum ? s.enum.join(' | ') : (s.type ?? 'object'), required };
  };
  const jsonSchema = (holder: any) => holder?.content?.['application/json']?.schema;

  const tags = new Map<string, Tag>();
  for (const [path, methods] of Object.entries<any>(doc.paths)) {
    for (const [method, op] of Object.entries<any>(methods)) {
      const body = jsonSchema(op.requestBody);
      const bodySchema = body ? resolve(body) : undefined;
      const endpoint: Endpoint = {
        id: op.operationId,
        method: method.toUpperCase(),
        path,
        summary: op.summary ?? '',
        description: op.description || undefined,
        auth: Boolean(op.security?.length),
        role: op['x-role'],
        params: (op.parameters ?? []).map((p: any) => ({
          ...field(p.name, p.schema, Boolean(p.required)),
          in: p.in,
        })),
        requestFields: Object.entries<Schema>(bodySchema?.properties ?? {}).map(([name, schema]) =>
          field(name, schema, Boolean(bodySchema.required?.includes(name))),
        ),
        requestExample: body ? example(body) : undefined,
        responses: Object.entries<any>(op.responses).map(([status, response]) => {
          const schema = jsonSchema(response);
          return { status, example: schema && Number(status) < 400 ? example(schema) : undefined };
        }),
      };
      const name = op.tags?.[0] ?? 'Outros';
      if (!tags.has(name)) tags.set(name, { slug: slugify(name), name, endpoints: [] });
      tags.get(name)!.endpoints.push(endpoint);
    }
  }
  return [...tags.values()];
}
