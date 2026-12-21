import { ApiTags } from '@nestjs/swagger';
import { Doc } from '../common/doc';
import { AccountsDto, OutboxMessageDto, RunDto } from '../common/responses';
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
@ApiTags('Demonstração')
@Controller('demo')
export class DemoController {
  constructor(private readonly demo: DemoService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('runs')
  @Doc('Criar uma disputa', { ok: RunDto, status: 201, errors: [404, 429], description: 'Cria um livro com um único exemplar e 10 tokens de alunos.' })
  run() {
    return this.demo.createRun();
  }

  @Get('outbox')
  @Doc('Caixa de saída', { ok: [OutboxMessageDto], errors: [404] })
  outbox() {
    return this.demo.outbox();
  }

  @Get('accounts')
  @Doc('Contas de demonstração', { ok: AccountsDto, errors: [404] })
  accounts() {
    return this.demo.accounts();
  }
}
