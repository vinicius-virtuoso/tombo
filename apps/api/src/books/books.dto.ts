import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const bookFields = z.object({
  title: z.string().trim().min(1).max(180),
  author: z.string().trim().min(1).max(120),
  synopsis: z.string().max(2000).optional(),
  language: z.string().max(10).optional(),
  pages: z.number().int().positive().max(20000).optional(),
  releaseDate: z.iso.date().optional(),
});

export class CreateBookDto extends createZodDto(bookFields) {}

export class UpdateBookDto extends createZodDto(
  bookFields.partial().refine((v) => Object.keys(v).length > 0, 'Envie ao menos um campo.'),
) {}

export class PageDto extends createZodDto(
  z.object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  }),
) {}

export class AddCopyDto extends createZodDto(z.object({ code: z.string().trim().min(1).max(40) })) {}

export class UpdateCopyDto extends createZodDto(
  z.object({ state: z.enum(['available', 'unavailable']) }),
) {}

export class BookQueryDto extends createZodDto(
  z.object({
    q: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  }),
) {}
