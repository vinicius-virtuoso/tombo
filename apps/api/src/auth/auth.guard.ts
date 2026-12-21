import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AppError } from '../common/errors';
import { IS_PUBLIC, Role, ROLES } from './auth.decorators';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    const payload =
      scheme === 'Bearer' && token
        ? await this.jwt.verifyAsync<{ sub: string; role: Role }>(token).catch(() => null)
        : null;
    if (!payload) throw new AppError(401, 'UNAUTHORIZED', 'Token ausente ou inválido.');
    req.user = { id: payload.sub, role: payload.role };

    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES, targets);
    if (roles && !roles.includes(payload.role)) {
      throw new AppError(403, 'FORBIDDEN', 'Seu papel não permite esta operação.');
    }
    return true;
  }
}
