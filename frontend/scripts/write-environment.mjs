// Antes de compilar para producción, escribe la URL del backend desde API_URL.
// Sin API_URL usa localhost:3000, igual que en desarrollo.
import { writeFileSync } from 'node:fs';

const apiUrl = process.env.API_URL ?? 'http://localhost:3000';
if (!/^https?:\/\/[^\s'"]+$/.test(apiUrl)) {
  console.error(`API_URL no es una URL válida: ${apiUrl}`);
  process.exit(1);
}

writeFileSync(
  new URL('../src/environments/environment.production.ts', import.meta.url),
  `// Generado por scripts/write-environment.mjs. No editar a mano.\nexport const environment = {\n  apiUrl: '${apiUrl}',\n};\n`,
);
console.log(`URL de la API para producción: ${apiUrl}`);
