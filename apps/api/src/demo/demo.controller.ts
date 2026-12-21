import { CanActivate, Controller, Get, Inject, Injectable, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/auth.decorators';
import { Env, ENV } from '../common/env';
import { AppError } from '../common/errors';
import { DemoService } from './demo.service';

@Injectable()
class DemoOnlyGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate() {
    if (!this.env.DEMO_MODE) throw new AppError(404, 'NOT_FOUND', 'Rota não encontrada.');
    return true;
  }
}

@Public()
@UseGuards(DemoOnlyGuard)
@Controller('demo')
export class DemoController {
  constructor(private readonly demo: DemoService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('runs')
  run() {
    return this.demo.createRun();
  }

  @Get('outbox')
  outbox() {
    return this.demo.outbox();
  }

  @Get('accounts')
  accounts() {
    return this.demo.accounts();
  }
}
