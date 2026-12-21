import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/** Roda depois do AuthGuard: limita por usuário quando há login, por IP quando não há. */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: { user?: { id: string }; ip?: string }) {
    return req.user?.id ?? req.ip ?? 'desconhecido';
  }
}
