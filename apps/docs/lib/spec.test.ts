import { expect, it } from 'vitest';
import real from '../../api/openapi.json';
import { parseSpec } from './spec';

const fixture = {
  paths: {
    '/books/{id}': {
      patch: {
        operationId: 'update',
        summary: 'Atualizar',
        tags: ['Catálogo'],
        'x-role': 'LIBRARIAN',
        security: [{ bearer: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Body' } } } },
        responses: {
          '200': { content: { 'application/json': { schema: { $ref: '#/components/schemas/Body' } } } },
          '404': {},
        },
      },
    },
  },
  components: {
    schemas: {
      Body: {
        type: 'object',
        required: ['title'],
        properties: {
          title: { type: 'string' },
          pages: { type: 'integer', minimum: 0, exclusiveMinimum: true },
          due: { anyOf: [{ type: 'string', format: 'date' }, { type: 'null' }] },
          tags: { type: 'array', items: { type: 'string', enum: ['a', 'b'] } },
        },
      },
    },
  },
};

it('agrupa por tag, marca o papel, resolve $ref e gera exemplos', () => {
  const [tag] = parseSpec(fixture);
  expect(tag).toMatchObject({ slug: 'catalogo', name: 'Catálogo' });
  const [endpoint] = tag.endpoints;
  expect(endpoint).toMatchObject({
    method: 'PATCH',
    path: '/books/{id}',
    auth: true,
    role: 'LIBRARIAN',
    params: [{ name: 'id', in: 'path', required: true }],
    requestExample: { title: 'texto', pages: 1, due: '2026-12-16', tags: ['a'] },
  });
  expect(endpoint.requestFields[0]).toEqual({ name: 'title', type: 'string', required: true });
  expect(endpoint.responses.map((r) => r.status)).toEqual(['200', '404']);
});

it('cobre todas as operações da especificação real', () => {
  const total = Object.values(real.paths).reduce((n, methods) => n + Object.keys(methods).length, 0);
  expect(parseSpec(real).flatMap((t) => t.endpoints)).toHaveLength(total);
});
