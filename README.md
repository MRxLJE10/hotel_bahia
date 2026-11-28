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

Abre `backend/.env` y escribe en `DB_PASSWORD` la misma contraseña del paso anterior. Este archivo no se sube a Git.

### 3. Backend

```bash
cd backend
npm ci
npm run migration:run
npm run start:dev
```

`migration:run` crea las tablas y carga los datos semilla: 3 tipos de habitación y 15 habitaciones.

### 4. Frontend

En otra terminal:

```bash
cd frontend
npm ci
npm start
```

### 5. Verificar

- Frontend: http://localhost:4200 (muestra la versión y el commit del backend)
- Backend: http://localhost:3000/health
- Backend: http://localhost:3000/version
- Backend: http://localhost:3000/metrics

## Pruebas

```bash
# Backend
cd backend
npm test              # unitarias
npm run test:cov      # unitarias con cobertura (umbral de ramas 70 %)
npm run test:e2e      # e2e

# Frontend
cd frontend
npm run test:ci
```

## Uso de inteligencia artificial

Se usó Claude (Anthropic) como apoyo para configurar el proyecto base, redactar algunas pruebas y estructurar la documentación. 