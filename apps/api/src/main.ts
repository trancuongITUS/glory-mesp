import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { type Environment, environmentConfig } from './config/environment.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const { PORT: port, CORS_ORIGIN: origin } = app.get<Environment>(environmentConfig.KEY);

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  if (origin) {
    app.enableCors({ origin });
  }

  await app.listen(port);
}

await bootstrap();
