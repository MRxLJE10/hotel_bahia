import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { JsonLogger } from './logging/json-logger';
import { setupSwagger } from './swagger';
import { VersionService } from './version/version.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: new JsonLogger() });
  configureApp(app);
  setupSwagger(app, app.get(VersionService).getVersion().version);
  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
