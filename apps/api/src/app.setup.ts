import { NestExpressApplication } from '@nestjs/platform-express';
import { Env } from './common/env';
import { ErrorFilter } from './common/errors';

export function configureApp(app: NestExpressApplication, env: Env) {
  app.useGlobalFilters(new ErrorFilter());
  app.enableCors({ origin: env.CORS_ORIGINS });
  app.set('trust proxy', env.TRUST_PROXY);
  app.enableShutdownHooks();
}
