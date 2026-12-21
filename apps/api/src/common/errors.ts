import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { ZodValidationException } from 'nestjs-zod';
import type { Response } from 'express';
import { z, type ZodError } from 'zod';

// mensagens de validação em português, para a API inteira
z.config(z.locales.ptBR());

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const CODES: Record<number, string> = {
  400: 'VALIDATION',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'RATE_LIMITED',
};

const MESSAGES: Record<number, string> = {
  400: 'Requisição inválida.',
  404: 'Rota não encontrada.',
  413: 'O corpo da requisição é grande demais.',
  415: 'Formato de conteúdo não suportado.',
  429: 'Muitas requisições. Aguarde um minuto.',
};

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('ErrorFilter');

  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const send = (status: number, code: string, message: string) =>
      res.status(status).json({ code, message });

    if (error instanceof AppError) return send(error.status, error.code, error.message);
    if (error instanceof ZodValidationException) {
      const issues = (error.getZodError() as ZodError).issues;
      const message = issues.map((i) => `${i.path.join('.') || 'corpo'}: ${i.message}`).join('; ');
      return send(400, 'VALIDATION', message);
    }
    if (error instanceof HttpException) {
      const status = error.getStatus();
      // as mensagens do framework vêm em inglês
      return send(status, CODES[status] ?? 'ERROR', MESSAGES[status] ?? 'Não foi possível processar a requisição.');
    }
    // erros do body-parser (JSON malformado, corpo grande) chegam com status próprio
    const status = (error as { status?: number })?.status;
    if (status && status >= 400 && status < 500) {
      return send(status, CODES[status] ?? 'ERROR', MESSAGES[status] ?? 'Requisição inválida.');
    }
    // o PostgreSQL recusa o caractere nulo em colunas de texto
    if ((error as { cause?: { code?: string } })?.cause?.code === '22021') {
      return send(400, 'VALIDATION', 'O texto contém um caractere não permitido.');
    }
    this.logger.error(error instanceof Error ? error.stack : String(error));
    return send(500, 'INTERNAL', 'Erro interno.');
  }
}
