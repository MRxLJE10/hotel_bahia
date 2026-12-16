import { INestApplication, ValidationPipe } from '@nestjs/common';
import { corsOrigins } from './cors-origins';

export function configureApp(app: INestApplication): void {
  app.enableCors({ origin: corsOrigins(process.env.CORS_ORIGIN) });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
