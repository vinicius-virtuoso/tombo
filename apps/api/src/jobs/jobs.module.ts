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

  onModuleInit() {
    if (!this.env.JOBS_ENABLED) return;
    this.redis = new IORedis(this.env.REDIS_URL, { maxRetriesPerRequest: null });
    this.redis.on('error', (error) => this.logger.error(error.message));
    // a cada (re)conexão, sem bloquear a subida: um Redis sem persistência esquece o agendamento
    this.redis.on('ready', () => void this.schedule());
  }

  /** Fila e worker só nascem com o Redis no ar: não há o que ficar pendurado sem ele. */
  private async schedule() {
    const connection = this.redis!;
    if (!this.worker) {
      this.queue = new Queue(QUEUE, { connection });
      this.worker = new Worker(QUEUE, () => this.sweep.run(), { connection, concurrency: 1 });
      this.queue.on('error', (error) => this.logger.error(error.message));
      this.worker.on('failed', (_, error) => this.logger.error(error.stack ?? error.message));
      this.worker.on('error', (error) => this.logger.error(error.message));
    }
    try {
      await this.queue!.upsertJobScheduler(
        'sweep',
        { every: 60_000 },
        { name: 'sweep', opts: { removeOnComplete: 10, removeOnFail: 50 } },
      );
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : String(error));
    }
  }

  async onModuleDestroy() {
    if (!this.redis) return;
    // com o Redis fora, não espera o fechamento educado: o processo está encerrando
    const force = this.redis.status !== 'ready';
    const closing = this.worker?.close(force);
    if (!force) {
      await closing;
      await this.queue?.close();
      await this.redis.quit();
      return;
    }
    closing?.catch(() => undefined);
    this.redis.disconnect();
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
