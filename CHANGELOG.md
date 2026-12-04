# Changelog

Todos los cambios importantes del proyecto se documentan en este archivo.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el versionado es [SemVer](https://semver.org/lang/es/).

## [0.1.0] - 2026-01-12

### Añadido
- Backend NestJS con `/health`, `/version` y `/metrics`, con pruebas unitarias y e2e.
- Migración inicial de PostgreSQL con 3 tipos de habitación y 15 habitaciones.
- Frontend Angular que muestra la versión y el commit del backend.
- ESLint en backend y frontend, y umbral de cobertura de ramas del 70 % en el backend.
- Workflow de CI con 7 trabajos en paralelo.
- Conexión del backend a PostgreSQL con TypeORM y entidades `RoomType` y `Room`.
- RF-04: CRUD de tipos de habitación (`/room-types`) y de habitaciones (`/rooms`) con estado operativo. Una habitación en mantenimiento no se puede reservar.
- RF-01: catálogo (`/catalog`) con filtros por huéspedes, tipo y precio, y su pantalla en Angular.
- Validación global de los datos de entrada.

### Notas
- El filtro por fechas del catálogo valida el rango, pero todavía no descuenta reservas porque depende de RF-03.