import { ApiTags } from '@nestjs/swagger';
import { Doc } from './common/doc';
import { HealthDto } from './common/responses';
import { Controller, DynamicModule, Get, Global, Inject, Module, OnApplicationShutdown } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ZodValidationPipe } from 'nestjs-zod';
import { AuthModule } from './auth/auth.module';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from './auth/auth.decorators';
import { BooksModule } from './books/books.module';
import { DemoModule } from './demo/demo.module';
import { JobsModule } from './jobs/jobs.module';
import { LoansModule } from './loans/loans.module';
import { ReservationsModule } from './reservations/reservations.module';
import { Clock, SystemClock } from './common/clock';
import { Env, ENV } from './common/env';
import { createDb, Db, DB } from './db/db';

@ApiTags('Sistema')
@SkipThrottle()
@Controller()
class HealthController {
  @Public()
  @Get('health')
  @Doc('Verificar se a API está no ar', { ok: HealthDto })
  health() {
    return { status: 'ok' };
  }
}

@Global()
@Module({})
class CoreModule implements OnApplicationShutdown {
  constructor(@Inject(DB) private readonly db: Db) {}

  async onApplicationShutdown() {
    await this.db.$client.end();
  }

  static forRoot(env: Env): DynamicModule {
    return {
      module: CoreModule,
      providers: [
        { provide: ENV, useValue: env },
        { provide: Clock, useClass: SystemClock },
        { provide: DB, useFactory: () => createDb(env.DATABASE_URL) },
      ],
      exports: [ENV, Clock, DB],
    };
  }
}

@Module({})
export class AppModule {
  static forRoot(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [CoreModule.forRoot(env), AuthModule, BooksModule, ReservationsModule, LoansModule, DemoModule, JobsModule],
      controllers: [HealthController],
      providers: [{ provide: APP_PIPE, useClass: ZodValidationPipe }],
    };
  }
}
