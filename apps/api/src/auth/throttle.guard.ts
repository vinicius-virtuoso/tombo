import { Inject, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { timingSafeEqual } from 'node:crypto';
import { Env, ENV } from '../common/env';

type Tracked = { user?: { id: string }; ip?: string; headers: Record<string, unknown> };

/**
 * Roda depois do AuthGuard: limita por usuário quando há login, por IP quando não há.
 * Atrás do frontend todos chegam do mesmo servidor, por isso o IP repassado.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  @Inject(ENV) private readonly env!: Env;

  protected async getTracker(req: Tracked) {
    return req.user?.id ?? this.forwardedIp(req) ?? req.ip ?? 'desconhecido';
  }

  private forwardedIp({ headers }: Tracked) {
    const expected = Buffer.from(this.env.PROXY_SECRET ?? '');
    const received = Buffer.from(String(headers['x-proxy-secret'] ?? ''));
    const trusted =
      expected.length > 0 &&
      received.length === expected.length &&
      timingSafeEqual(received, expected);
    return trusted ? String(headers['x-client-ip'] ?? '') || undefined : undefined;
  }
}
