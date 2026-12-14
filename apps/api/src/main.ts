import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { type Environment, environmentConfig, localWritesEnabled } from './config/environment.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const environment = app.get<Environment>(environmentConfig.KEY);
  const { PORT: port, CORS_ORIGIN: origin } = environment;

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  if (origin) {
    app.enableCors({ origin });
  }

  if (
    localWritesEnabled(environment, 'MESP_CUSTOMER_LOCAL_WRITES') ||
    localWritesEnabled(environment, 'MESP_UOM_LOCAL_WRITES')
  ) {
    await app.listen(port, '127.0.0.1');
  } else {
    await app.listen(port);
  }
}

await bootstrap();
