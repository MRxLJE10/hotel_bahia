import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const DOCS_PATH = 'docs';

// Documentación interactiva de la API en /docs (JSON en /docs-json).
// Las rutas se agrupan por controlador; el botón "Authorize" recibe el
// token que devuelve POST /auth/login.
export function setupSwagger(app: INestApplication, version: string): void {
  const config = new DocumentBuilder()
    .setTitle('Hotel Bahía API')
    .setDescription(
      'API del sistema de gestión hotelera. Las rutas protegidas exigen ' +
        'un token JWT: inicia sesión en POST /auth/login y pégalo en Authorize.',
    )
    .setVersion(version)
    .addBearerAuth()
    .addSecurityRequirements('bearer')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(DOCS_PATH, app, document, {
    swaggerOptions: { persistAuthorization: true },
  });
}
