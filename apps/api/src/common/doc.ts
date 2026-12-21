import { applyDecorators, Type } from '@nestjs/common';
import { ApiBearerAuth, ApiExtension, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ErrorDto } from './responses';

type Options = {
  ok?: Type | [Type];
  status?: number;
  role?: 'STUDENT' | 'LIBRARIAN' | 'ANY';
  errors?: number[];
  description?: string;
};

/** Só documentação: resumo, resposta, erros e papel exigido de uma rota. */
export function Doc(summary: string, o: Options = {}) {
  const errors = new Set(o.errors);
  if (o.role) errors.add(401);
  if (o.role && o.role !== 'ANY') errors.add(403);
  return applyDecorators(
    ApiOperation({ summary, description: o.description }),
    ApiResponse({ status: o.status ?? 200, type: o.ok }),
    ...[...errors].sort().map((status) => ApiResponse({ status, type: ErrorDto })),
    ...(o.role ? [ApiBearerAuth(), ApiExtension('x-role', o.role)] : []),
  );
}
