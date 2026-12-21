import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class ReturnLoanDto extends createZodDto(
  // sem corpo vale como {}
  z.object({ condition: z.enum(['ok', 'unavailable']).default('ok') }).prefault({}),
) {}

export class ListLoansDto extends createZodDto(
  z.object({
    open: z.enum(['true', 'false']).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  }),
) {}
