# Hotel Bahía

Sistema de gestión hotelera para la asignatura Desarrollo de Software II (Universidad del Valle, Sede Tuluá).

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

## Uso de inteligencia artificial

Se usó Claude (Anthropic) como apoyo para configurar el proyecto base, redactar algunas pruebas y estructurar la documentación. 