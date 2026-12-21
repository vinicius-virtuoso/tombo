import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const email = z.email().max(170).toLowerCase();

export class RegisterDto extends createZodDto(
  z.object({ name: z.string().trim().min(1).max(80), email, password: z.string().min(8).max(72) }),
) {}

export class LoginDto extends createZodDto(z.object({ email, password: z.string().max(72) })) {}

export class RefreshDto extends createZodDto(z.object({ refreshToken: z.string().min(1).max(200) })) {}
