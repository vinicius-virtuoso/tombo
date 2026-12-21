import { Inject, Injectable, Logger, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { Env, ENV } from '../common/env';
import { DemoModule } from '../demo/demo.module';
import { Mailer, NoopMailer, SmtpMailer } from '../mail/mailer';
import { SweepService } from './sweep.service';

const QUEUE = 'tombo';

@Injectable()
class Scheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Scheduler');
  private redis?: IORedis;
  private queue?: Queue;
  private worker?: Worker;

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly sweep: SweepService,
  ) {}

  async onModuleInit() {
    if (!this.env.JOBS_ENABLED) return;
    this.redis = new IORedis(this.env.REDIS_URL, { maxRetriesPerRequest: null });
    this.redis.on('error', (error) => this.logger.error(error.message));
    this.queue = new Queue(QUEUE, { connection: this.redis });
    this.worker = new Worker(QUEUE, () => this.sweep.run(), {
      connection: this.redis,
      concurrency: 1,
    });
    this.worker.on('failed', (_, error) => this.logger.error(error.stack ?? error.message));
    this.worker.on('error', (error) => this.logger.error(error.message));
    await this.queue.upsertJobScheduler(
      'sweep',
      { every: 60_000 },
      { name: 'sweep', opts: { removeOnComplete: 10, removeOnFail: 50 } },
    );
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
    await this.redis?.quit();
  }
}

@Module({
  imports: [DemoModule],
  providers: [
    SweepService,
    Scheduler,
    {
      provide: Mailer,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.DEMO_MODE ? new NoopMailer() : new SmtpMailer(env.SMTP_URL, env.MAIL_FROM),
    },
  ],
})
export class JobsModule {}
