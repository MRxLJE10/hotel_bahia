# Hotel Bahía

Sistema de gestión hotelera para la asignatura Desarrollo de Software II (Universidad del Valle, Sede Tuluá).

## Aplicación en producción

- Frontend: https://hotel-bahia-frontend-0-2-0.onrender.com
- API: https://hotel-bahia-backend-0-2-0.onrender.com (`/health`, `/version` y documentación en `/docs`)

El plan gratuito de Render pone el servicio en pausa cuando no hay tráfico, así que la primera carga puede tardar más de lo normal.

## Requisitos

- Node.js 24.15 o superior
- Git
- Docker Desktop (con la virtualización activada en la BIOS)

## Puesta en marcha en local

### 1. Levantar PostgreSQL

Usamos el puerto 5433 para no chocar con una instalación de PostgreSQL en Windows que use el 5432:

```bash
docker run --name hotel-pg -e POSTGRES_USER=hotel -e POSTGRES_PASSWORD=<tu_contraseña_local> -e POSTGRES_DB=hotel_bahia -p 5433:5432 -d postgres:16
```

Elige tu propia contraseña local y no la compartas ni la subas al repositorio.

### 2. Configurar las variables de entorno

Dentro de `backend/`, copia la plantilla y completa la contraseña:

```bash
copy .env.example .env
```

Abre `backend/.env` y completa:

- `DB_PASSWORD`: la misma contraseña del paso anterior.
- `JWT_SECRET`: una clave de al menos 32 caracteres para firmar los tokens. Sin ella el backend no arranca. Puedes generarla con:

  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `RECEPTION_EMAIL` y `RECEPTION_PASSWORD`: las cuentas del personal que crea el paso 3. Son opcionales; si dejas un par vacío, esa cuenta no se crea.

Este archivo no se sube a Git.

### 3. Backend

```bash
cd backend
npm ci
npm run migration:run
npm run seed:staff
npm run start:dev
```

`migration:run` crea las tablas y carga los datos semilla: 3 tipos de habitación, 15 habitaciones y las temporadas altas. `seed:staff` crea o actualiza las cuentas del Administrador y del Recepcionista con los datos del `.env`. Los huéspedes se registran desde el frontend.

### 4. Frontend

En otra terminal:

```bash
cd frontend
npm ci
npm start
```

### 5. Verificar

- Frontend: http://localhost:4200 (muestra en el pie la versión y el commit del backend)
- Backend: http://localhost:3000/health
- Backend: http://localhost:3000/version
- Backend: http://localhost:3000/metrics
- Documentación de la API (Swagger): http://localhost:3000/docs. Para probar rutas protegidas, inicia sesión en `POST /auth/login`, copia el `accessToken` y pégalo en **Authorize**.

## Puesta en marcha con Docker Compose

Levanta PostgreSQL, la API y el frontend con un solo comando. Solo necesitas Docker Desktop encendido.

```bash
cp .env.example .env
```

Abre `.env` (en la raíz del repositorio) y completa `DB_PASSWORD` y `JWT_SECRET` (mínimo 32 caracteres). Las cuentas del personal son opcionales. Luego:

```bash
GIT_COMMIT=$(git rev-parse --short HEAD) docker compose up --build
```

- Frontend: http://localhost:4200
- Backend: http://localhost:3000/health y http://localhost:3000/version

La API aplica las migraciones al arrancar. Para crear las cuentas del personal:

```bash
docker compose exec api node dist/database/seed-staff.js
```

Para apagar todo: `docker compose down` (agrega `-v` para borrar también los datos de PostgreSQL).

Compose publica PostgreSQL en el puerto 5433, el mismo del contenedor `hotel-pg` de la sección anterior: no los tengas encendidos a la vez.

## Pantallas del frontend

| Ruta | Qué hace | Quién entra |
| --- | --- | --- |
| `/` | Catálogo de habitaciones con filtros (RF-01) | Todos |
| `/reservar` | Habitaciones libres por fechas y creación de la reserva (RF-02, RF-03) | Todos; para reservar hay que ingresar |
| `/ingresar` | Inicio de sesión y registro de huéspedes (RF-08) | Todos |
| `/reservas` | El huésped ve y cancela sus reservas; el personal ve todas y las confirma (RF-03) | Con sesión |
| `/calendario` | Calendario mensual de ocupación (RF-02) | Recepcionista y Administrador |
| `/inventario` | Tipos de habitación y habitaciones con su estado (RF-04); solo el Administrador hace cambios | Recepcionista y Administrador |
| `/dotacion` | Existencias por habitación, alertas de existencias bajas, reposición y consumos del minibar que se cargan a la cuenta (RF-05); solo el Administrador crea ítems | Recepcionista y Administrador |
| `/panel` | Panel administrativo: ocupación diaria, ingresos por mes y reservas por estado (RF-07) | Solo Administrador |
| `/temporadas` | Temporadas altas: alta, edición y eliminación con su recargo (funcionalidad extra) | Solo Administrador |
| `/recepcion` | Check-in de las llegadas, check-out de los huéspedes alojados, cambio de habitación y cuenta en PDF (hospedaje + consumos) (RF-06) | Recepcionista y Administrador |

## Pruebas

```bash
# Backend
cd backend
npm test              # unitarias
npm run test:cov      # unitarias con cobertura (umbral de ramas 70 %)
npm run test:e2e      # e2e (necesitan PostgreSQL encendido y las migraciones aplicadas)

# Frontend
cd frontend
npm run test:ci
```

## Guía por rol

- **Huésped:** ve el catálogo y filtra por tipo, precio, huéspedes y fechas en `/`. Para reservar se registra o ingresa en `/ingresar`, reserva en `/reservar` y revisa o cancela sus reservas en `/reservas`.
- **Recepcionista:** además de lo anterior, ve todas las reservas en `/reservas` y las confirma. Usa `/calendario` para la ocupación, `/inventario` y `/dotacion` para consultar y reponer, y `/recepcion` para check-in, check-out, cambio de habitación y la cuenta en PDF.
- **Administrador:** tiene todo lo del recepcionista. Además, cambia el inventario de tipos y habitaciones, crea ítems de dotación, revisa el panel en `/panel` y administra las temporadas altas en `/temporadas`.

## Despliegue en producción

Cada cambio que se mezcla a `main` pasa por `.github/workflows/deploy.yml`:

1. Publica las imágenes del backend y del frontend en GitHub Container Registry, con la versión y el SHA del commit como etiquetas. Nunca usa `latest`.
2. Pide a Render que despliegue esas imágenes mediante un deploy hook.
3. Verifica con un smoke test que `/health` responda `ok` y que `/version` muestre la versión y el commit esperados.

Para revertir a una versión anterior, ve a **Actions → Rollback → Run workflow** y escribe la versión (por ejemplo `0.2.0`). El workflow comprueba que las imágenes existan antes de desplegar. Las migraciones son aditivas (expand/contract), así que la versión anterior sigue funcionando con la base de datos actual.

Secretos y variables del repositorio (sus valores no se publican):

- Secretos: `RENDER_DEPLOY_HOOK_BACKEND` y `RENDER_DEPLOY_HOOK_FRONTEND`.
- Variables: `API_URL` (URL pública de la API) y `FRONTEND_URL` (URL pública del frontend).

En Render, `DATABASE_URL`, `DB_SSL`, `JWT_SECRET` y `CORS_ORIGIN` se configuran en cada servicio, no en el repositorio.

## Monitoreo

El workflow `.github/workflows/monitor.yml` revisa cada 15 minutos, desde GitHub Actions y fuera de Render, `/health` y `/version` de la API y la respuesta del frontend. Si algo falla, el workflow termina en error. El historial está en **Actions → Monitor de disponibilidad**.

## Cómo se publica una versión

El proyecto usa [SemVer](https://semver.org/lang/es/). Para publicar, por ejemplo, la versión 0.2.0:

1. En una rama, sube la versión en `backend/package.json` y `frontend/package.json` (`npm version 0.2.0 --no-git-tag-version` dentro de cada carpeta).
2. En `CHANGELOG.md`, pasa lo de «Sin publicar» a una sección `## [0.2.0] - AAAA-MM-DD`.
3. Abre la PR, que otro integrante la revise y haz el merge a `main`. Al mezclarse, se despliega automáticamente (ver «Despliegue en producción»).
4. Desde `main` actualizado, crea y sube la etiqueta:

   ```bash
   git checkout main && git pull
   git tag -a v0.2.0 -m "v0.2.0"
   git push origin v0.2.0
   ```

El workflow `release.yml` valida que la etiqueta coincida con los `package.json`, compila y publica la release en GitHub con `hotel-bahia-v0.2.0.zip`, el código fuente, `SHA256SUMS.txt` y las notas de esa versión del CHANGELOG. Para verificar una descarga: `shasum -a 256 -c SHA256SUMS.txt`.

## Uso de inteligencia artificial

Se usó Claude (Anthropic) como apoyo para configurar el proyecto base, redactar algunas pruebas y estructurar la documentación.

En la parte de despliegue y cierre, Claude ayudó a:

- Escribir los workflows de CI/CD (`deploy.yml`, `rollback.yml` y `monitor.yml`) y el logger en JSON del backend.
- Implementar el panel administrativo (RF-07), las temporadas altas, la configuración de la base de datos y CORS por variables de entorno, y la URL de la API configurable al compilar el frontend.
- Escribir esta documentación.

Cada cambio se ejecutó localmente con sus pruebas antes de abrir el PR, y el autor de cada parte puede explicar sus archivos.