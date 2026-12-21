import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { createTestApp, TestApp } from './helpers';

// banco 15, para o flushdb não apagar o Redis usado em desenvolvimento
const REDIS_URL = `${process.env.REDIS_URL ?? 'redis://localhost:6379'}/15`;

async function eventually(check: () => Promise<boolean>, timeoutMs = 8000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (await check()) return true;
    await new Promise((done) => setTimeout(done, 100));
  }
  return false;
}

it('o agendamento volta depois que o Redis reinicia e perde os dados', async () => {
  const redis = new IORedis(REDIS_URL);
  const queue = new Queue('tombo', { connection: redis });
  const scheduled = async () => (await queue.getJobSchedulers()).length === 1;
  await redis.flushdb();
  const t: TestApp = await createTestApp({ JOBS_ENABLED: 'true', REDIS_URL });
  try {
    expect(await eventually(scheduled)).toBe(true);
    await redis.flushdb();
    // derruba as conexões do banco 15, como num reinício, sem afetar a API de desenvolvimento
    const clients = String(await redis.call('client', 'list'));
    for (const line of clients.split('\n').filter((l) => / db=15 /.test(l))) {
      const id = /^id=(\d+)/.exec(line)![1];
      await redis.call('client', 'kill', 'id', id);
    }
    expect(await eventually(scheduled)).toBe(true);
  } finally {
    await t.app.close();
    await queue.close();
    redis.disconnect();
  }
});

it('a API sobe e responde mesmo com o Redis fora do ar', async () => {
  const t = await createTestApp({ JOBS_ENABLED: 'true', REDIS_URL: 'redis://localhost:1' });
  expect((await t.http.get('/health')).status).toBe(200);
  await t.app.close();
}, 10000);

it('erro numa conexão ociosa do banco não derruba o processo', async () => {
  const t = await createTestApp();
  expect(() => t.db.$client.emit('error', new Error('conexão encerrada'))).not.toThrow();
  await t.app.close();
});
