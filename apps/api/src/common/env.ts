import { z } from 'zod';

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');

const schema = z.object({
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().int().default(3333),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000')
    .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),
  SMTP_URL: z.string().default('smtp://localhost:1025'),
  MAIL_FROM: z.string().default('Tombo <nao-responda@tombo.local>'),
  DEMO_MODE: bool.default(false),
  JOBS_ENABLED: bool.default(true),
  // segredo que o frontend envia para repassar o IP do visitante
  PROXY_SECRET: z.string().min(32).optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  RESERVATION_HOLD_HOURS: z.coerce.number().positive().default(48),
  LOAN_DAYS: z.coerce.number().int().positive().default(3),
});

export type Env = z.infer<typeof schema>;
export const ENV = Symbol('ENV');

export const loadEnv = (source: Record<string, string | undefined> = process.env): Env =>
  schema.parse(source);
